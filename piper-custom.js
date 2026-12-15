/* Piper local voice adapter for MercadoLinks Studio. */
(function(){
'use strict';
const BASE='https://huggingface.co/rhasspy/piper-voices/resolve/main/';
const VOICES={
'es_AR-daniela-high':{name:'Daniela',model:BASE+'es/es_AR/daniela/high/es_AR-daniela-high.onnx',config:BASE+'es/es_AR/daniela/high/es_AR-daniela-high.onnx.json',cacheKey:'daniela-es-ar-high-v2',size:'114 MB'},
'es_MX-claude-high':{name:'Claude',model:BASE+'es/es_MX/claude/high/es_MX-claude-high.onnx',config:BASE+'es/es_MX/claude/high/es_MX-claude-high.onnx.json',cacheKey:'claude-es-mx-high-v1',size:'63 MB'},
'es_ES-mateo-medium':{name:'Mateo',model:'https://huggingface.co/Dancenteno/voz-mateo-piper/resolve/main/es_ES-mateo-mejor_mos-medium.onnx',config:'https://huggingface.co/Dancenteno/voz-mateo-piper/resolve/main/es_ES-mateo-mejor_mos-medium.onnx.json',cacheKey:'mateo-es-es-medium-v1',size:'63.5 MB'},
'es_ES-creador-medium':{name:'Creador',model:'https://huggingface.co/Dancenteno/voz-creador-piper/resolve/main/es_ES-creador-mejor_mos-medium.onnx',config:'https://huggingface.co/Dancenteno/voz-creador-piper/resolve/main/es_ES-creador-mejor_mos-medium.onnx.json',cacheKey:'creador-es-es-medium-v1',size:'63.5 MB'},
'es_ES-lider-medium':{name:'Líder',model:'https://huggingface.co/Dancenteno/voz-lider-piper/resolve/main/es_ES-lider-mejor_mos-medium.onnx',config:'https://huggingface.co/Dancenteno/voz-lider-piper/resolve/main/es_ES-lider-mejor_mos-medium.onnx.json',cacheKey:'lider-es-es-medium-v1',size:'63.5 MB'}
};
const WASM_BASE='https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/',PH={pad:'_',bos:'^',eos:'$',interspersePad:true,addBos:true,addEos:true};
let phonemizerPromise=null;const engines=new Map(),CACHE_DB='mercadolinks-voice-cache',CACHE_STORE='models';let cacheDbPromise=null;
function openCache(){if(!('indexedDB'in window))return Promise.reject(Error('IndexedDB no está disponible.'));if(!cacheDbPromise)cacheDbPromise=new Promise((resolve,reject)=>{const req=indexedDB.open(CACHE_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(CACHE_STORE))req.result.createObjectStore(CACHE_STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('No se pudo abrir el almacenamiento local.'))});return cacheDbPromise}
function voiceDef(id){const v=VOICES[id];if(!v)throw Error('La voz seleccionada no está disponible en el motor local.');return v}
function status(message){window.dispatchEvent(new CustomEvent('ml-piper-status',{detail:message}))}
async function readCachedModel(id){try{const db=await openCache();return await new Promise((resolve,reject)=>{const req=db.transaction(CACHE_STORE,'readonly').objectStore(CACHE_STORE).get(voiceDef(id).cacheKey);req.onsuccess=()=>{const b=req.result;resolve(b instanceof ArrayBuffer&&b.byteLength>10*1024*1024?b:null)};req.onerror=()=>reject(req.error)})}catch(e){console.warn('[MercadoLinks] Cache read:',e);return null}}
async function saveCachedModel(id,bytes){const v=voiceDef(id);try{const db=await openCache();await new Promise((resolve,reject)=>{const tx=db.transaction(CACHE_STORE,'readwrite');tx.objectStore(CACHE_STORE).put(bytes.slice(0),v.cacheKey);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error('No se pudo guardar el modelo.'));tx.onabort=()=>reject(tx.error||Error('Guardado cancelado.'))});status(v.name+' quedó instalada en este dispositivo.');return true}catch(e){console.warn('[MercadoLinks] Cache write:',e);status('Voz descargada, pero el navegador no pudo guardarla.');return false}}
async function getCacheStatus(id='es_AR-daniela-high'){const b=await readCachedModel(id);return{installed:!!b,size:b?.byteLength||0}}
async function clearCache(id='es_AR-daniela-high'){try{const db=await openCache();await new Promise((resolve,reject)=>{const tx=db.transaction(CACHE_STORE,'readwrite');tx.objectStore(CACHE_STORE).delete(voiceDef(id).cacheKey);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});engines.delete(id);return true}catch(e){console.warn('[MercadoLinks] Cache delete:',e);return false}}
async function fetchModel(url,label){status('Descargando '+label+'…');const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),360000);try{const r=await fetch(url,{mode:'cors',cache:'force-cache',signal:controller.signal});if(!r.ok)throw Error('No se pudo descargar '+label+' (HTTP '+r.status+').');const total=Number(r.headers.get('content-length'))||0;if(!r.body?.getReader)return await r.arrayBuffer();const reader=r.body.getReader(),parts=[];let loaded=0;while(true){const part=await reader.read();if(part.done)break;parts.push(part.value);loaded+=part.value.length;status('Descargando '+label+'… '+(total?Math.round(loaded/total*100)+'%':(loaded/1048576).toFixed(1)+' MB'))}const bytes=new Uint8Array(loaded);let at=0;for(const part of parts){bytes.set(part,at);at+=part.length}return bytes.buffer}catch(e){if(e?.name==='AbortError')throw Error('La descarga superó los 6 minutos. Revisá la conexión e intentá nuevamente.');throw e}finally{clearTimeout(timeout)}}
async function loadModel(id){const v=voiceDef(id),cached=await readCachedModel(id);if(cached){status(v.name+' ya está instalada. Cargando el modelo guardado…');return cached}status('Primera instalación de '+v.name+': descargando '+v.size+'…');const bytes=await fetchModel(v.model,'voz '+v.name+' ('+v.size+')');status('Descarga completa. Guardando '+v.name+' para próximos usos…');await saveCachedModel(id,bytes);return bytes}
function getPhonemizer(){if(!phonemizerPromise)phonemizerPromise=(async()=>{if(typeof window.createPiperPhonemize!=='function')throw Error('No se pudo cargar el módulo de pronunciación Piper.');let output=[];const mod=await window.createPiperPhonemize({print:line=>{try{output.push(JSON.parse(line))}catch{}},printErr:line=>console.warn('[Piper phonemizer]',line),locateFile:file=>WASM_BASE+file});return{phonemize(texts,lang){output=[];const code=mod.callMain(['--espeak_data','/espeak-ng-data','--language',lang,'--input',JSON.stringify(texts.map(text=>({text})))]);if(code!==0)throw Error('No se pudo convertir el texto a fonemas (Piper '+code+').');if(!output.length)throw Error('Piper no devolvió fonemas.');return output}}})().catch(e=>{phonemizerPromise=null;throw e});return phonemizerPromise}
async function createEngine(id){const v=voiceDef(id);if(!window.ort?.InferenceSession)throw Error('ONNX Runtime Web no está disponible.');window.ort.env.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.3/dist/';window.ort.env.wasm.numThreads=1;status('Preparando pronunciación para '+v.name+'…');const cp=fetch(v.config,{mode:'cors',cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('No se pudo descargar la configuración de '+v.name+'.');return r.json()}),mp=loadModel(id),[cfg,modelBytes]=await Promise.all([cp,mp]);status('Inicializando modelo neuronal '+v.name+'…');const session=await window.ort.InferenceSession.create(modelBytes,{executionProviders:['wasm']}),ph=await getPhonemizer(),sampleRate=cfg.audio?.sample_rate||22050,lang=cfg.espeak?.voice||'es-419',inf=cfg.inference||{},eos=cfg.phoneme_id_map?.[PH.eos]?.[0];if(eos===undefined)throw Error('La configuración de '+v.name+' no contiene el token EOS.');return{sampleRate,async speak(text){
const records=ph.phonemize([text],lang);
if(!Array.isArray(records)||!records.length)throw Error('Piper no devolvió resultados de pronunciación.');
const ids=[];
for(let r=0;r<records.length;r++){
 const part=records[r]?.phoneme_ids;
 if(!Array.isArray(part)||!part.length)throw Error('Piper devolvió una frase sin fonemas (fragmento '+(r+1)+' de '+records.length+').');
 ids.push(...part);
 if(ids[ids.length-1]!==eos)ids.push(eos);
}
if(!ids.length)throw Error('No se pudieron generar fonemas.');
const sentences=[];let current=[];
for(const token of ids){current.push(token);if(token===eos){if(current.length>1)sentences.push(current);current=[]}}
if(current.length)sentences.push(current);
if(!sentences.length)throw Error('Piper no encontró frases completas para sintetizar.');
status('Sintetizando '+sentences.length+' fragmentos de voz…');
const outputs=[],durations=[];
for(let i=0;i<sentences.length;i++){
 const sentence=sentences[i],feeds={input:new window.ort.Tensor('int64',BigInt64Array.from(sentence.map(BigInt)),[1,sentence.length]),input_lengths:new window.ort.Tensor('int64',BigInt64Array.from([BigInt(sentence.length)]),[1]),scales:new window.ort.Tensor('float32',Float32Array.from([inf.noise_scale??.667,inf.length_scale??1,inf.noise_w??.8]),[3])};
 if(cfg.num_speakers>1)feeds.sid=new window.ort.Tensor('int64',BigInt64Array.from([0n]),[1]);
 const result=await session.run(feeds),audio=result?.output?.data;
 if(!audio||!audio.length)throw Error('Piper no generó audio para el fragmento '+(i+1)+' de '+sentences.length+'.');
 outputs.push(audio);durations.push(audio.length/sampleRate);
 if(i<sentences.length-1)outputs.push(new Float32Array(Math.round(sampleRate*.16)));
 status('Generando voz… fragmento '+(i+1)+'/'+sentences.length);
}
const length=outputs.reduce((n,x)=>n+x.length,0),pcm=new Float32Array(length);let at=0;
for(const chunk of outputs){pcm.set(chunk,at);at+=chunk.length}
const totalSeconds=pcm.length/sampleRate;
console.info('[MercadoLinks Piper] Síntesis completa', {voice:v.name,phonemeRecords:records.length,sentences:sentences.length,phonemeCount:ids.length,fragmentSeconds:durations.map(x=>Number(x.toFixed(2))),totalSeconds:Number(totalSeconds.toFixed(2)),sampleRate});
if(totalSeconds<1)throw Error('El audio generado es demasiado corto. Revisá el texto y la voz seleccionada.');
return pcm
}}}
function toWav(pcm,sr){const b=new ArrayBuffer(44+pcm.length*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+pcm.length*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,pcm.length*2,true);for(let i=0;i<pcm.length;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,pcm[i]))*32767,true);return new Blob([b],{type:'audio/wav'})}
async function predict(text,id='es_AR-daniela-high'){const v=voiceDef(id);if(!engines.has(id))engines.set(id,createEngine(id).catch(e=>{engines.delete(id);throw e}));const engine=await engines.get(id);status('Generando voz '+v.name+' en este dispositivo…');const pcm=await engine.speak(text);if(!pcm.length)throw Error(v.name+' no generó audio.');status('Voz '+v.name+' lista.');return toWav(pcm,engine.sampleRate)}
window.MercadoLinksPiper={predict,getCacheStatus,clearCache,voices:VOICES,reset(){engines.clear();phonemizerPromise=null}};
})();