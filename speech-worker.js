import makeEngine from './vendor/espeak-ng.js';

let enginePromise;
async function engine() {
  if (!enginePromise) enginePromise = (async () => {
    // Smaller cache entries work on devices with per-entry storage limits.
    const parts = await Promise.all(Array.from({length:7}, async (_, i) => {
      const response = await fetch(new URL(`./vendor/espeak-voices-${i+1}.bin`, import.meta.url));
      if (!response.ok) throw new Error('Offline voice file unavailable.');
      return response.arrayBuffer();
    }));
    const voices = await new Blob(parts).arrayBuffer();
    const module = await makeEngine({getPreloadedPackage: () => voices});
    return new module.eSpeakNGWorker();
  })();
  return enginePromise;
}

// Attach punctuation and digits to the nearest preceding script. Default to English
// for lines containing only numbers. The input is plain text, never speech markup.
function segments(line) {
  const pieces = [];
  let current = null;
  let lead = '';
  for (const ch of line) {
    const language = /[\u0c00-\u0c7f]/u.test(ch) ? 'te' : /[A-Za-z]/u.test(ch) ? 'en' : null;
    if (language && (!current || current.language !== language)) {
      current = {language, text: lead};
      lead = '';
      pieces.push(current);
    }
    if (current) current.text += ch;
    else lead += ch;
  }
  return pieces.length ? pieces : [{language:'en',text:lead}];
}

function wave(samples, rate) {
  const dataLength = samples.reduce((count, part) => count + part.length * 2, 0);
  const result = new ArrayBuffer(44 + dataLength);
  const view = new DataView(result);
  function name(offset, text) {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  }
  name(0,'RIFF'); view.setUint32(4,36+dataLength,true); name(8,'WAVE');
  name(12,'fmt '); view.setUint32(16,16,true); view.setUint16(20,1,true);
  view.setUint16(22,1,true); view.setUint32(24,rate,true); view.setUint32(28,rate*2,true);
  view.setUint16(32,2,true); view.setUint16(34,16,true); name(36,'data'); view.setUint32(40,dataLength,true);
  let offset = 44;
  for (const part of samples) for (const value of part) { view.setInt16(offset,value,true); offset+=2; }
  return result;
}

self.onmessage = async ({data}) => {
  try {
    const speaker = await engine();
    speaker.set_rate(data.speed);
    const parts = [];
    for (const line of data.text.split(/\n+/)) {
      for (const piece of segments(line)) {
        const text = piece.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').trim();
        if (!text) continue;
        speaker.set_voice(piece.language);
        speaker.synthesize(text, samples => { if (samples?.length) parts.push(samples); return false; });
      }
    }
    if (!parts.length) throw new Error('Nothing to speak.');
    const buffer = wave(parts, speaker.get_samplerate());
    self.postMessage({id:data.id,buffer},[buffer]);
  } catch (error) { self.postMessage({id:data.id,error:String(error.message || error)}); }
};
