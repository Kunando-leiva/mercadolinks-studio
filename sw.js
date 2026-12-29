/* MercadoLinks Studio · offline-first service worker */
const SHELL_CACHE='ml-studio-shell-v94';
const RUNTIME_CACHE='ml-studio-runtime-v94';
const EXTERNAL_PRECACHE=[
 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.3/dist/ort.min.js',
 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.3/dist/ort-wasm-simd-threaded.wasm',
 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.3/dist/ort-wasm.wasm',
 'https://cdn.jsdelivr.net/gh/diffusionstudio/piper-wasm@main/build/piper_phonemize.js',
 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm',
 'https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_AR/daniela/high/es_AR-daniela-high.onnx.json'
];
const SHELL=[
 './','./index.html','./app.js?v=editorial-variety-image-only-v3',
 './video-editor.js?v=dynamic-audio-images-v2','./piper-custom.js?v=multi-voice-v4',
 './manifest.webmanifest','./icon.svg'
];
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(SHELL_CACHE);
  await cache.addAll(SHELL);
  const runtime=await caches.open(RUNTIME_CACHE);
  await Promise.allSettled(EXTERNAL_PRECACHE.map(async url=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);try{const response=await fetch(url,{mode:'cors',signal:controller.signal});if(response.ok)await runtime.put(url,response)}finally{clearTimeout(timer)}}));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('ml-studio-')&&key!==SHELL_CACHE&&key!==RUNTIME_CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});
function cacheableExternal(request){
 const url=new URL(request.url);
 return ['script','style','font','worker'].includes(request.destination)
  || /\.(?:wasm|json)(?:$|\?)/i.test(url.pathname)
  || /fonts\.(?:googleapis|gstatic)\.com$/.test(url.hostname);
}
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin===self.location.origin){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request);
    if(response&&response.ok){
     const cache=await caches.open(SHELL_CACHE);
     await cache.put(request,response.clone());
    }
    return response;
   }catch(error){
    const cached=await caches.match(request);
    if(cached)return cached;
    if(request.mode==='navigate')return (await caches.match('./index.html'))||Response.error();
    return Response.error();
   }
  })());
  return;
 }
 if(!cacheableExternal(request))return;
 event.respondWith((async()=>{
  const cache=await caches.open(RUNTIME_CACHE);
  const cached=await cache.match(request);
  if(cached)return cached;
  try{
   const response=await fetch(request);
   if(response&&(response.ok||response.type==='opaque'))await cache.put(request,response.clone());
   return response;
  }catch(error){
   return cached||Response.error();
  }
 })());
});
