'use strict';
const $ = id => document.getElementById(id);
let pageUrl = '', audioUrl = '', lineIndex = 0, revision = 0, busy = false;
let speech = null, speechId = 0, ocr = null, imageReady = false;
const sourceUrl = path => new URL(path, document.baseURI).href;
const lines = () => $('transcript').value.split(/\r?\n/).map(v => v.trim()).filter(Boolean);

function updateLines() {
  const list = lines();
  $('clear').disabled = !imageReady && !$('transcript').value.length;
  lineIndex = Math.max(0,Math.min(lineIndex,list.length-1));
  $('lineCount').textContent = list.length ? 'Line '+(lineIndex+1)+' of '+list.length : 'No lines';
  $('activeLine').textContent = list[lineIndex] || '';
  $('prev').disabled = !list.length || lineIndex === 0;
  $('next').disabled = lineIndex >= list.length-1;
  $('speak').disabled = $('speakAll').disabled = !list.length;
}

function resetAudio() {
  speechId++;
  if (speech) { speech.terminate(); speech = null; }
  $('audio').pause(); $('audio').removeAttribute('src'); $('audio').load(); $('audio').hidden = true;
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = ''; $('voiceStatus').textContent = '';
}

function discardResult() {
  resetAudio(); $('transcript').value = ''; lineIndex = 0; updateLines();
  $('review').hidden = true; $('uncertain').textContent = '';
}
function clearPage() {
  revision++; imageReady = false;
  if (ocr) { ocr.terminate(); ocr = null; }
  busy = false; $('recognize').disabled = true; $('clear').disabled = true;
  $('preview').hidden = true; $('image').removeAttribute('src'); $('filename').textContent = '';
  if (pageUrl) URL.revokeObjectURL(pageUrl);
  pageUrl = ''; $('file').value = ''; discardResult(); $('status').textContent = 'Choose an image to begin.';
}

async function choose(blob,name) {
  clearPage();
  const turn = revision;
  if (!blob || !blob.size || blob.size > 24*1024*1024) {
    $('status').textContent = 'Choose an image smaller than 24 MB.'; return;
  }
  // Use the file signature; some camera/file pickers do not specify a MIME type.
  const head = new Uint8Array(await blob.slice(0,12).arrayBuffer());
  if (turn!==revision) return;
  const has = (offset,bytes) => bytes.every((b,i)=>head[offset+i]===b);
  const supported = has(0,[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]) || has(0,[0xff,0xd8,0xff]) ||
    has(0,[0x42,0x4d]) || (has(0,[0x52,0x49,0x46,0x46]) && has(8,[0x57,0x45,0x42,0x50]));
  if (!supported) { $('status').textContent='Unsupported image format. Choose a JPEG, PNG, WebP or BMP.'; return; }
  const url = URL.createObjectURL(blob); pageUrl = url;
  const preview = $('image'); preview.src = url;
  try {
    await preview.decode();
    if (turn !== revision) return;
    if (preview.naturalWidth*preview.naturalHeight > 48000000) throw new Error('Image too large');
    imageReady = true; $('clear').disabled=false; $('recognize').disabled=false;
    $('filename').textContent=name; $('preview').hidden=false;
    $('status').textContent='Page loaded. Select Read image to recognize the text.';
  } catch {
    if (turn !== revision) return;
    clearPage(); $('status').textContent='Unable to open this image. Choose a JPEG, PNG, WebP or BMP image under 48 megapixels.';
  }
}
$('file').addEventListener('change',() => { const f=$('file').files[0]; if(f) choose(f,f.name); });
$('sample').addEventListener('click',async () => {
  const turn=revision;
  try {
    const response=await fetch(sourceUrl('samples/notice.png'));
    if (!response.ok) throw new Error('Sample unavailable');
    const blob=await response.blob();
    if (turn===revision) await choose(blob,'Sample library notice');
  } catch { if (revision===turn) $('status').textContent='Could not open the local sample. Try a page image.'; }
});
$('clear').addEventListener('click',clearPage);
// Some browsers restore form values even when a page has never saved them.
window.addEventListener('pagehide', clearPage);
window.addEventListener('pageshow', () => {
  if ($('transcript').value || $('file').files.length || imageReady) clearPage();
});

$('recognize').addEventListener('click',async () => {
  if (busy || !imageReady) return;
  const turn=revision, image=$('image');
  busy=true; $('recognize').disabled=true; discardResult(); $('status').textContent='Preparing the local reader…';
  let worker;
  try {
    worker=await Tesseract.createWorker(['tel','eng'],1,{
      workerPath:sourceUrl('vendor/worker.min.js'), workerBlobURL:false,
      corePath:sourceUrl('vendor/tesseract-core-lstm.js'), langPath:sourceUrl('models'),
      cacheMethod:'none', logger:m=>{
        if (revision!==turn) return;
        if(m.status==='recognizing text') $('status').textContent='Recognizing text · '+Math.round(m.progress*100)+'%';
      }, errorHandler:err=>console.error('Local OCR worker:',err?.message || err)
    });
    if(turn!==revision){await worker.terminate();return;}
    ocr=worker;
    const ratio=Math.min(1,2800/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio)); canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    await worker.setParameters({tessedit_pageseg_mode:'3',preserve_interword_spaces:'0'});
    const {data}=await worker.recognize(canvas,{}, {text:true,tsv:true});
    if (turn!==revision) return;
    $('transcript').value=(data.text || '').trim();
    const uncertain=(data.tsv || '').split('\n').map(s=>s.split('\t')).filter(a=>a[0]==='5' && a[11]?.trim() && Number(a[10])>=0 && Number(a[10])<65);
    if(uncertain.length) {
      $('review').hidden=false;
      $('uncertain').textContent=uncertain.map(a=>a.slice(11).join(' ')).join(' · ');
    }
    lineIndex=0; updateLines();
    $('status').textContent=lines().length ? 'Reading complete. Check the recognized text against the image.' : 'No readable text found. Try a sharper, upright photo.';
  } catch (error) {
    if(turn===revision) {
      $('status').textContent='Reading failed. Try a clearer photo or reload the local reader.';
      console.error('Recognition:',error);
    }
  } finally {
    if(worker && worker===ocr){ocr=null;await worker.terminate().catch(()=>{});}
    if(turn===revision){ocr=null;busy=false;$('recognize').disabled=!imageReady;}
  }
});

$('transcript').addEventListener('input',()=>{resetAudio();$('review').hidden=true;lineIndex=0;updateLines();});
$('prev').onclick=()=>{resetAudio();lineIndex--;updateLines();};
$('next').onclick=()=>{resetAudio();lineIndex++;updateLines();};

function readSpeech(text) {
  resetAudio();
  if(!text.trim())return;
  if(text.length>6000){$('voiceStatus').textContent='This selection is longer than 6,000 characters. Use Read this line or shorten it.';return;}
  $('voiceStatus').textContent='Preparing offline speech…';
  const id=speechId;
  try {
    speech=new Worker(sourceUrl('speech-worker.js'),{type:'module'});
    speech.onerror=()=>{if(id===speechId)$('voiceStatus').textContent='Speech could not start. Try reloading the reader from its local address.';};
    speech.onmessage=async ({data})=>{
      if(data.id!==speechId)return;
      if(data.error){$('voiceStatus').textContent='Unable to create speech. Try a shorter line.';console.error(data.error);return;}
      audioUrl=URL.createObjectURL(new Blob([data.buffer],{type:'audio/wav'}));
      const audio=$('audio');audio.src=audioUrl;audio.hidden=false;
      $('voiceStatus').textContent='Speech ready. Use the audio controls to replay or pause.';
      try {await audio.play();} catch { /* Browsers may require a second tap on Play. */ }
    };
    speech.postMessage({id,text,speed:Number($('speed').value)});
  } catch { $('voiceStatus').textContent='Offline speech is unavailable in this browser.'; }
}
$('speak').onclick=()=>readSpeech(lines()[lineIndex] || '');
$('speakAll').onclick=()=>readSpeech(lines().join('\n'));
$('size').onchange=()=>{document.documentElement.dataset.size=$('size').value;};

async function configureOffline() {
  if(!('serviceWorker' in navigator)){
    $('offline').textContent='Offline installation requires localhost or HTTPS.';return;
  }
  try {
    const reg=await navigator.serviceWorker.register('./sw.js');
    function watch(worker) {
      if(!worker)return;
      const report=()=>{
        if(worker.state==='activated') $('offline').textContent='Offline files ready on this device.';
        else if(worker.state==='redundant' && !reg.active) $('offline').textContent='Offline installation did not finish. Reload with all local files available.';
      };
      worker.addEventListener('statechange',report);report();
    }
    watch(reg.installing || reg.waiting || reg.active);
    reg.addEventListener('updatefound',()=>watch(reg.installing));
    if (reg.active) $('offline').textContent='Offline files ready on this device.';
  }catch{ $('offline').textContent='Offline installation unavailable. Keep the local launcher running.'; }
}
configureOffline();
