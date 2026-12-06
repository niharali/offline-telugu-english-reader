const scope = self.registration.scope;
const prefix = 'te-en-reader:'+scope+':';
const cacheName = prefix+'1.0.2';
const assets = ['index.html','reader.css','reader.js','speech-worker.js','manifest.webmanifest',
  'assets/icon-192.png','assets/icon-512.png','samples/notice.png',
  'vendor/tesseract.min.js','vendor/worker.min.js','vendor/tesseract-core-lstm.js','vendor/tesseract-core-lstm.wasm',
  'models/tel.traineddata.gz','models/eng.traineddata.gz','vendor/espeak-ng.js',...Array.from({length:7},(_,i)=>`vendor/espeak-voices-${i+1}.bin`)];
const urls = new Set(assets.map(path=>new URL(path,scope).href));
const home = new URL('index.html',scope).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll([...urls]);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix) && k!==cacheName).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  let url=event.request.url;
  if(event.request.mode==='navigate' && (url===scope || url===home))url=home;
  if(!urls.has(url))return;
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(url)) || fetch(event.request)));
});
