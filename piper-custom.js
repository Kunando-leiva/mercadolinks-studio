/* Piper custom voice adapter for MercadoLinks Studio. */
(function(){
'use strict';
const MODEL='https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_AR/daniela/high/es_AR-daniela-high.onnx';
const CONFIG='https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_AR/daniela/high/es_AR-daniela-high.onnx.json';
const WASM_BASE='https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/';
const PH={pad:'_',bos:'^',eos:'$',interspersePad:true,addBos:true,addEos:true};
let phonemizerPromise=null,enginePromise=null;
const CACHE_DB='mercadolinks-voice-cache',CACHE_STORE='models',CACHE_KEY='daniela-es-ar-high-v2';
let cacheDbPromise=null;
function openCache(){
 if(!('indexedDB' in window))return Promise.reject(Error('IndexedDB no está disponible en este navegador.'));
 if(!cacheDbPromise)cacheDbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open(CACHE_DB,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(CACHE_STORE))req.result.createObjectStore(CACHE_STORE)};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('No se pudo abrir el almacenamiento local.'));
 });
 return cacheDbPromise;
}
async function readCachedModel(){
 try{
  const db=await openCache();
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(CACHE_STORE,'readonly'),req=tx.objectStore(CACHE_STORE).get(CACHE_KEY);
   req.onsuccess=()=>{const value=req.result;resolve(value instanceof ArrayBuffer&&value.byteLength>10*1024*1024?value:null)};
   req.onerror=()=>reject(req.error);
  });
 }catch(error){console.warn('[MercadoLinks] No se pudo leer la voz guardada:',error);return null}
}
async function saveCachedModel(bytes){
 try{
  const db=await openCache(),copy=bytes.slice(0);
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(CACHE_STORE,'readwrite');tx.objectStore(CACHE_STORE).put(copy,CACHE_KEY);
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error('No se pudo guardar el modelo.'));
   tx.onabort=()=>reject(tx.error||Error('Se canceló el guardado del modelo.'));
  });
  status('Daniela quedó instalada en este dispositivo. La próxima vez no hará falta descargarla.');
  return true;
 }catch(error){console.warn('[MercadoLinks] No se pudo guardar la voz:',error);status('Voz descargada, pero el navegador no pudo guardarla. Puede volver a descargarse en otro uso.');return false}
}
async function getCacheStatus(){
 const bytes=await readCachedModel();return {installed:!!bytes,size:bytes?.byteLength||0};
}
async function clearCache(){
 try{const db=await openCache();await new Promise((resolve,reject)=>{
  const tx=db.transaction(CACHE_STORE,'readwrite');tx.objectStore(CACHE_STORE).delete(CACHE_KEY);
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
 });enginePromise=null;return true}catch(error){console.warn('[MercadoLinks] No se pudo borrar la voz guardada:',error);return false}
}
async function loadModel(){
 const cached=await readCachedModel();
 if(cached){status('Daniela ya está instalada. Cargando el modelo guardado en este dispositivo…');return cached}
 status('Primera instalación de Daniela: descargando el modelo de voz (114 MB)…');
 const bytes=await fetchModel(MODEL,'modelo de voz Daniela (114 MB)');
 status('Descarga completa. Guardando Daniela para próximos usos…');
 await saveCachedModel(bytes);
 return bytes;
}

function status(message){window.dispatchEvent(new CustomEvent('ml-piper-status',{detail:message}));}
function getPhonemizer(){
 if(!phonemizerPromise)phonemizerPromise=(async()=>{
  if(typeof window.createPiperPhonemize!=='function')throw Error('No se pudo cargar el módulo de pronunciación Piper.');
  let output=[];
  const mod=await window.createPiperPhonemize({print:line=>{try{output.push(JSON.parse(line))}catch{}},printErr:line=>console.warn('[Piper phonemizer]',line),locateFile:file=>WASM_BASE+file});
  return {phonemize(texts,lang){
   output=[];
   const code=mod.callMain(['--espeak_data','/espeak-ng-data','--language',lang,'--input',JSON.stringify(texts.map(text=>({text})))]);
   if(code!==0)throw Error('No se pudo convertir el texto a fonemas (Piper '+code+').');
   if(!output.length)throw Error('Piper no devolvió fonemas para el texto.');
   return output;
  }};
 })().catch(error=>{phonemizerPromise=null;throw error});
 return phonemizerPromise;
}
async function fetchModel(url,label){
 status('Descargando '+label+'…');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),360000);
 try{
  const response=await fetch(url,{mode:'cors',cache:'force-cache',signal:controller.signal});
  if(!response.ok)throw Error('No se pudo descargar '+label+' (HTTP '+response.status+').');
  const total=Number(response.headers.get('content-length'))||0;
  if(!response.body?.getReader)return await response.arrayBuffer();
  const reader=response.body.getReader(),parts=[];let loaded=0;
  while(true){const part=await reader.read();if(part.done)break;parts.push(part.value);loaded+=part.value.length;status(total?'Descargando '+label+'… '+Math.round(loaded/total*100)+'%':'Descargando '+label+'… '+(loaded/1048576).toFixed(1)+' MB')}
  const bytes=new Uint8Array(loaded);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length}return bytes.buffer;
 }catch(error){
  if(error?.name==='AbortError')throw Error('La descarga del modelo de voz superó los 6 minutos. Revisá la conexión e intentá nuevamente.');
  throw error;
 }finally{clearTimeout(timeout)}
}
async function createEngine(){
 if(!window.ort?.InferenceSession)throw Error('ONNX Runtime Web no está disponible.');
 window.ort.env.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.3/dist/';
 window.ort.env.wasm.numThreads=1;
 status('Preparando pronunciación en español argentino…');
 const cfgPromise=fetch(CONFIG,{mode:'cors',cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('No se pudo descargar la configuración de Daniela.');return r.json()});
 const modelPromise=loadModel();
 const [cfg,modelBytes]=await Promise.all([cfgPromise,modelPromise]);
 status('Inicializando modelo neuronal Daniela…');
 const session=await window.ort.InferenceSession.create(modelBytes,{executionProviders:['wasm']});
 const ph=await getPhonemizer(),sampleRate=cfg.audio?.sample_rate||22050,lang=cfg.espeak?.voice||'es-419',inf=cfg.inference||{},eos=cfg.phoneme_id_map?.[PH.eos]?.[0];
 if(eos===undefined)throw Error('La configuración de Daniela no contiene el token EOS esperado.');
 return {cfg,sampleRate,async speak(text,options={}){
  const ids=ph.phonemize([text],lang)[0].phoneme_ids||[];
  if(!ids.length)throw Error('No se pudieron generar fonemas para la narración.');
  const sentences=[];let current=[];for(const id of ids){current.push(id);if(id===eos){sentences.push(current);current=[]}}if(current.length)sentences.push(current);
  const outputs=[];
  for(let i=0;i<sentences.length;i++){
   const sentence=sentences[i],feeds={
    input:new window.ort.Tensor('int64',BigInt64Array.from(sentence.map(BigInt)),[1,sentence.length]),
    input_lengths:new window.ort.Tensor('int64',BigInt64Array.from([BigInt(sentence.length)]),[1]),
    scales:new window.ort.Tensor('float32',Float32Array.from([inf.noise_scale??0.667,options.lengthScale??inf.length_scale??1,inf.noise_w??0.8]),[3])
   };
   if(cfg.num_speakers>1)feeds.sid=new window.ort.Tensor('int64',BigInt64Array.from([0n]),[1]);
   const result=await session.run(feeds);outputs.push(result.output.data);
   if(i<sentences.length-1)outputs.push(new Float32Array(Math.round(sampleRate*0.16)));
  }
  const length=outputs.reduce((sum,x)=>sum+x.length,0),pcm=new Float32Array(length);let at=0;for(const chunk of outputs){pcm.set(chunk,at);at+=chunk.length}return pcm;
 }};
}
function toWav(pcm,sampleRate){
 const buffer=new ArrayBuffer(44+pcm.length*2),view=new DataView(buffer),write=(offset,value)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i))};
 write(0,'RIFF');view.setUint32(4,36+pcm.length*2,true);write(8,'WAVE');write(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);write(36,'data');view.setUint32(40,pcm.length*2,true);
 for(let i=0;i<pcm.length;i++)view.setInt16(44+i*2,Math.max(-1,Math.min(1,pcm[i]))*32767,true);return new Blob([buffer],{type:'audio/wav'});
}
async function predict(text){
 if(!enginePromise)enginePromise=createEngine().catch(error=>{enginePromise=null;throw error});
 const engine=await enginePromise;status('Generando voz argentina en este dispositivo…');
 const pcm=await engine.speak(text);if(!pcm.length)throw Error('Daniela no generó audio.');status('Voz Daniela lista.');return toWav(pcm,engine.sampleRate);
}
window.MercadoLinksPiper={predict,getCacheStatus,clearCache,reset(){enginePromise=null;phonemizerPromise=null}};
})();