(function(){
window.renderVideoEditor=function(){
const main=document.querySelector('#main'),root=document.createElement('section');root.className='ml-video-studio';
const draft=window.__mlVideoDraft||null;
const s={photos:[],audioBlob:null,audioBuffer:null,url:null,audioUrl:null,previewUrl:null,scenes:[],visualShots:[],subtitleCues:[],videoBlob:null};let captionOffset=0;const projectKey=draft?.id||'standalone';let restoringProject=false,projectSaveTimer=null;
const add=(tag,parent,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;parent.append(n);return n};
const button=(parent,label,fn,cls)=>{const b=add('button',parent,cls||'ml-video-secondary',label);b.type='button';b.onclick=fn;return b};
add('h2',root,'','Editor de video');
add('p',root,'ml-video-intro','Prepará un video corto desde las fotos del producto. El plan semanal puede enviarte el guion y la dirección creativa ya listos.');
if(draft){
 const imported=add('div',root,'ml-video-imported');
 add('strong',imported,'','Contenido importado del plan semanal');
 add('p',imported,'',draft.title+' · '+(draft.channel||'Publicación'));
 add('small',imported,'','Se importaron el prompt y el guion. Podés editarlos antes de generar la voz.');
}
main.append(root);
const grid=add('div',root,'ml-video-grid'),left=add('section',grid,'ml-video-panel'),right=add('aside',grid,'ml-video-panel');
const status=add('p',left,'ml-video-status','Cargá fotos para comenzar.');
add('h3',left,'','1. Fotos del producto');
const file=add('input',left,'');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.multiple=true;
const thumbs=add('div',left,'ml-video-thumbs');
const upload=add('label',left,'ml-video-upload','＋ Agregar fotos del producto');upload.append(file);
add('small',left,'','Hasta 12 fotos JPG, PNG o WebP. Ordenalas antes de crear el video.');
add('h3',left,'','2. Dirección creativa');
const prompt=add('textarea',left,'ml-video-field',draft?.prompt||'Describí cómo querés presentar el producto…');prompt.rows=4;
const imagePrompt=add('details',left,'ml-video-source-prompt');
if(draft?.imagePrompt){add('summary',imagePrompt,'','Prompt de imagen del plan semanal');add('p',imagePrompt,'',draft.imagePrompt);button(imagePrompt,'Copiar prompt de imagen',()=>navigator.clipboard.writeText(draft.imagePrompt).catch(()=>msg('No se pudo copiar el prompt.',true)),'ml-video-secondary')}
const gen=button(left,'✦ Crear guion en 3 partes',null,'ml-video-secondary');
add('h3',left,'','3. Guion de voz en off');
const script=add('textarea',left,'ml-video-field',draft?.script||'');script.rows=6;script.placeholder='La narración del video aparecerá acá. Podés editarla.';
const sceneList=add('div',left,'ml-video-scenes');if(Array.isArray(draft?.scenes)){s.scenes=draft.scenes.map(x=>({...x,subtitle:String(x.narration||'')}));script.value=s.scenes.map(x=>x.narration).join(' ');paintScenes()}
const saveDraft=button(left,'Guardar guion y prompt en la publicación',()=>{if(!draft?.id)return msg('Este video no viene de una publicación del plan semanal.',true);const ok=window.__mlStudio?.saveVideoDraft?.({id:draft.id,prompt:prompt.value,script:script.value,scenes:s.scenes});msg(ok?'Guion y prompt guardados en la publicación.':'No se encontró la publicación original.',!ok)},'ml-video-secondary');
add('h3',right,'','4. Elegí la voz en español');
const voiceHelp=add('p',right,'ml-video-help','Piper genera la voz en este dispositivo, sin enviar el guion a Gemini. Cada modelo se descarga una sola vez y queda guardado localmente.'); 
const cacheInfo=add('div',right,'ml-video-cache-info','Comprobando si Daniela está instalada en este dispositivo…');
const cacheActions=add('div',right,'ml-video-cache-actions');
const reinstall=button(cacheActions,'Borrar voz guardada y volver a instalar',async()=>{
 const id=voice.value,name=voice.options[voice.selectedIndex]?.text||'la voz';
 if(!window.MercadoLinksPiper?.clearCache)return msg('El motor local de voces todavía no está disponible.',true);
 reinstall.disabled=true;cacheInfo.textContent='Eliminando la copia local de '+name+'…';
 const ok=await window.MercadoLinksPiper.clearCache(id);reinstall.disabled=false;
 cacheInfo.textContent=ok?name+' se quitó del almacenamiento local. Se descargará nuevamente cuando la uses.':'No se pudo borrar la copia local.';
 msg(cacheInfo.textContent,!ok);
},'ml-video-secondary');
reinstall.hidden=true;
async function refreshVoiceCache(){
 if(!window.MercadoLinksPiper?.voices?.[voice.value]){cacheInfo.textContent='La voz seleccionada usa el catálogo estándar de Piper.';reinstall.hidden=true;return}
 if(!window.MercadoLinksPiper?.getCacheStatus){cacheInfo.textContent='El almacenamiento local se comprobará al cargar el motor.';return}
 const def=window.MercadoLinksPiper.voices[voice.value],name=def.name,size=def.size;
 try{const info=await window.MercadoLinksPiper.getCacheStatus(voice.value);cacheInfo.textContent=info.installed?'✓ '+name+' está instalada en este dispositivo. No necesitás descargarla otra vez.':name+' todavía no está instalada. La primera generación descargará aproximadamente '+size+'.';reinstall.hidden=!info.installed}
 catch{cacheInfo.textContent='No se pudo comprobar el almacenamiento local. La voz se descargará si hace falta.'}
}
const prefsKey='ml-video-voice-settings';
let prefs={voice:'es_MX-ald-medium',speed:1};
try{prefs={...prefs,...JSON.parse(localStorage.getItem(prefsKey)||'{}')}}catch{}
const voice=add('select',right,'ml-video-control');
[['es_MX-ald-medium','Ald · español latino (México)'],['es_ES-sharvard-medium','Sharvard · español de España'],['es_MX-claude-high','Claude · español latino (México) · alta calidad · 63 MB'],['es_AR-daniela-high','Daniela · español argentino · alta calidad · 114 MB'],['es_ES-mateo-medium','Mateo · español de España · calidad media · 63.5 MB'],['es_ES-creador-medium','Creador · español de España · calidad media · 63.5 MB'],['es_ES-lider-medium','Líder · español de España · calidad media · 63.5 MB']].forEach(([v,t])=>{const o=add('option',voice,'',t);o.value=v});
voice.value=[...voice.options].some(o=>o.value===prefs.voice)?prefs.voice:'es_MX-ald-medium';
refreshVoiceCache();
const speedLabel=add('label',right,'ml-video-speed-label','Velocidad de previsualización (el video final usa velocidad natural)');
const speed=add('input',speedLabel,'');speed.type='range';speed.min='.75';speed.max='1.25';speed.step='.05';speed.value=String(prefs.speed||1);
const speedValue=add('span',speedLabel,'ml-video-speed-value',Number(speed.value).toFixed(2)+'×');
function savePrefs(){prefs={voice:voice.value,speed:Number(speed.value)};try{localStorage.setItem(prefsKey,JSON.stringify(prefs))}catch{}}
voice.onchange=()=>{savePrefs();invalidateAudio();refreshVoiceCache();msg('Cambiaste la voz. Generá nuevamente la narración para aplicar esta selección.')};speed.oninput=()=>{speedValue.textContent=Number(speed.value).toFixed(2)+'×';if(!audio.hidden)audio.playbackRate=Number(speed.value);savePrefs()};
const test=button(right,'▶ Probar esta voz',()=>testVoice(),'ml-video-secondary');
const stop=button(right,'■ Detener prueba',()=>{audio.pause();audio.currentTime=0;msg('Prueba de voz detenida.')},'ml-video-secondary');
add('h3',right,'','5. Generar narración');
const tts=button(right,'Generar voz para el video',()=>generateVoice(),'ml-video-primary');
const audio=add('audio',right,'ml-video-audio');audio.controls=true;audio.hidden=true;audio.preservesPitch=true;audio.onloadedmetadata=()=>{audio.preservesPitch=true;audio.playbackRate=Number(speed.value)};
const createImagePrompts=button(right,'Crear prompts de todas las imágenes',()=>generateImagePrompts(),'ml-video-primary');createImagePrompts.disabled=true;
const imagePromptStatus=add('p',right,'ml-video-help','Primero generá y escuchá la narración. Después crearemos los prompts visuales con sus tiempos reales.');
const asrPanel=add('section',right,'ml-video-asr-panel');
add('strong',asrPanel,'','Verificación de narración · Whisper');
add('p',asrPanel,'ml-video-help','Transcribe el audio generado y lo compara con el guion. La primera vez descarga un modelo de reconocimiento local.');
const verifyVoice=button(asrPanel,'Verificar que se diga todo el guion',()=>verifyNarration(),'ml-video-secondary');
const asrStatus=add('p',asrPanel,'ml-video-asr-status','Todavía no se verificó el audio.');
const asrResult=add('div',asrPanel,'ml-video-asr-result');asrResult.hidden=true;
let asrPipelinePromise=null;
function normalizeSpeech(text){return String(text||'').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean)}
function compareTranscript(expectedText,actualText){
 const expected=normalizeSpeech(expectedText),actual=normalizeSpeech(actualText);
 const rows=expected.length+1,cols=actual.length+1;
 let prev=Array.from({length:cols},(_,j)=>j),curr=new Array(cols);
 const back=new Array(rows);
 for(let i=1;i<rows;i++){curr[0]=i;back[i]=new Uint8Array(cols);for(let j=1;j<cols;j++){const cost=expected[i-1]===actual[j-1]?0:1;const del=prev[j]+1,ins=curr[j-1]+1,sub=prev[j-1]+cost;const best=Math.min(del,ins,sub);curr[j]=best;back[i][j]=best===sub?0:best===del?1:2}const tmp=prev;prev=curr;curr=tmp}
 let i=expected.length,j=actual.length,missing=[],extra=[],changed=[];
 while(i>0||j>0){if(i>0&&j>0&&back[i][j]===0){if(expected[i-1]!==actual[j-1])changed.unshift({expected:expected[i-1],actual:actual[j-1]});i--;j--}else if(i>0&&(j===0||back[i][j]===1)){missing.unshift(expected[i-1]);i--}else{extra.unshift(actual[j-1]);j--}}
 const distance=prev[actual.length],rate=expected.length?Math.max(0,1-distance/expected.length):1;
 return {expectedWords:expected.length,recognizedWords:actual.length,missing,extra,changed,similarity:Math.round(rate*100),transcript:actualText};
}
async function loadAsr(){
 if(asrPipelinePromise)return asrPipelinePromise;
 asrStatus.textContent='Cargando el motor de reconocimiento y el modelo Whisper…';
 asrPipelinePromise=(async()=>{
  const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2');
  env.allowLocalModels=false;env.useBrowserCache=true;
  return pipeline('automatic-speech-recognition','onnx-community/whisper-tiny',{dtype:'q8'});
 })();
 try{return await asrPipelinePromise}catch(error){asrPipelinePromise=null;throw error}
}
function resampleMono(buffer,targetRate){
 const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
 const mono=new Float32Array(buffer.length);
 for(const channel of channels)for(let i=0;i<buffer.length;i++)mono[i]+=channel[i]/channels.length;
 if(buffer.sampleRate===targetRate)return mono;
 const length=Math.ceil(mono.length*targetRate/buffer.sampleRate),out=new Float32Array(length),ratio=buffer.sampleRate/targetRate;
 for(let i=0;i<length;i++){const pos=i*ratio,left=Math.floor(pos),right=Math.min(left+1,mono.length-1),fraction=pos-left;out[i]=mono[left]*(1-fraction)+mono[right]*fraction}
 return out;
}
async function verifyNarration(){
 if(!s.audioBuffer)return msg('Primero generá la narración.',true);
 verifyVoice.disabled=true;tts.disabled=true;const old=verifyVoice.textContent;verifyVoice.textContent='Transcribiendo audio…';asrResult.hidden=true;
 try{
  const transcriber=await loadAsr();
  asrStatus.textContent='Preparando audio mono a 16 kHz…';
  const samples=resampleMono(s.audioBuffer,16000);
  asrStatus.textContent='Whisper está escuchando la narración completa. Esto puede tardar…';
  const output=await transcriber(samples,{sampling_rate:16000,language:'spanish',task:'transcribe',chunk_length_s:30,stride_length_s:5});
  const transcript=String(output?.text||'').trim();if(!transcript)throw Error('Whisper no pudo reconocer palabras en el audio.');
  const comparison=compareTranscript(script.value,transcript);
  asrResult.replaceChildren();
  const verdict=add('strong',asrResult,comparison.similarity>=94?'ml-asr-pass':'ml-asr-warn',comparison.similarity>=94?'Coincidencia alta: '+comparison.similarity+'%':'Revisar narración: '+comparison.similarity+'% de coincidencia');
  add('p',asrResult,'','Guion: '+comparison.expectedWords+' palabras · Reconocidas: '+comparison.recognizedWords+' · Diferencias estimadas: '+(comparison.missing.length+comparison.extra.length+comparison.changed.length));
  if(comparison.missing.length)add('p',asrResult,'','Posibles omisiones: '+comparison.missing.join(', '));
  if(comparison.changed.length)add('p',asrResult,'','Palabras diferentes: '+comparison.changed.slice(0,20).map(x=>x.expected+' → '+x.actual).join(' · '));
  if(comparison.extra.length)add('p',asrResult,'','Palabras adicionales reconocidas: '+comparison.extra.slice(0,20).join(', '));
  add('details',asrResult,'').appendChild(Object.assign(document.createElement('summary'),{textContent:'Ver transcripción reconocida'}));
  const details=asrResult.lastChild;add('p',details,'',transcript);
  if(comparison.similarity<94)add('p',asrResult,'ml-video-help','El resultado es una estimación automática. Los nombres propios, marcas, números y pronunciaciones pueden producir diferencias; escuchá el audio antes de corregir el guion.');
  asrResult.hidden=false;asrStatus.textContent='Verificación terminada. El audio no se modificó.';
  console.info('[MercadoLinks ASR]',{similarity:comparison.similarity,expectedWords:comparison.expectedWords,recognizedWords:comparison.recognizedWords,missing:comparison.missing,changed:comparison.changed,transcript});
 }catch(error){console.error('[MercadoLinks ASR]',error);asrStatus.textContent='No se pudo verificar: '+(error?.message||'error desconocido')+'. Comprobá la conexión para descargar el modelo e intentá nuevamente.';asrStatus.classList.add('error')}
 finally{verifyVoice.disabled=false;tts.disabled=false;verifyVoice.textContent=old}
}
add('h3',right,'','6. Formato del video');
const ratio=add('select',right,'ml-video-control');
[['9:16','Vertical · Reels / Stories'],['1:1','Cuadrado'],['16:9','Horizontal']].forEach(([v,t])=>{const o=add('option',ratio,'',t);o.value=v});
const watermarkOption=add('label',right,'ml-video-watermark-option');
const watermark=add('input',watermarkOption,'');watermark.type='checkbox';watermark.checked=localStorage.getItem('ml-video-watermark')!=='false';
add('span',watermarkOption,'','Mostrar marca de agua MercadoLinks');
watermark.onchange=()=>{try{localStorage.setItem('ml-video-watermark',String(watermark.checked))}catch{};queueProjectSave();msg(watermark.checked?'La marca de agua se incluirá en el video.':'La marca de agua se omitirá del video exportado.')};
add('small',right,'','Podés cambiar esta opción antes de cada exportación.');
const render=button(right,'Crear video',()=>createVideo(),'ml-video-primary');render.disabled=true;
add('h3',right,'','7. Posición de los subtítulos');
const captionPosition=add('select',right,'ml-video-control');
[['bottom','Abajo'],['middle','Centro'],['top','Arriba']].forEach(([val,label])=>{const o=add('option',captionPosition,'',label);o.value=val});
captionPosition.value='bottom';
let captionX=.5,captionY=.82;
const captionPreview=add('canvas',right,'ml-caption-preview');captionPreview.width=360;captionPreview.height=640;captionPreview.style.cssText='display:block;width:100%;max-width:260px;aspect-ratio:9/16;margin:8px auto;border-radius:12px;background:#171717;touch-action:none;cursor:move';
add('small',right,'','Arrastrá el subtítulo directamente sobre la vista previa para ubicarlo.');
const captionAlign=add('select',right,'ml-video-control');
[['center','Centrado'],['left','A la izquierda'],['right','A la derecha']].forEach(([val,label])=>{const o=add('option',captionAlign,'',label);o.value=val});
captionAlign.value='center';captionPosition.onchange=()=>{captionY=captionPosition.value==='top'?.18:captionPosition.value==='middle'?.5:.82;drawCaptionPreview()};captionAlign.onchange=drawCaptionPreview;
const offsetLabel=add('label',right,'ml-video-speed-label','Ajuste fino de subtítulos (segundos)');const offsetInput=add('input',offsetLabel,'');offsetInput.type='range';offsetInput.min='-.8';offsetInput.max='.8';offsetInput.step='.05';offsetInput.value=String(captionOffset);const offsetValue=add('span',offsetLabel,'ml-video-speed-value',captionOffset.toFixed(2)+' s');offsetInput.oninput=()=>{captionOffset=Number(offsetInput.value);offsetValue.textContent=captionOffset.toFixed(2)+' s';queueProjectSave();drawTransitionPreview(Number(transitionSeek.value)/1000*(s.audioBuffer?.duration||30))};
function drawCaptionPreview(){const c=captionPreview.getContext('2d'),w=captionPreview.width,h=captionPreview.height;c.clearRect(0,0,w,h);c.fillStyle='#171717';c.fillRect(0,0,w,h);if(s.photos[0]?.img){const im=s.photos[0].img,scale=Math.max(w/im.naturalWidth,h/im.naturalHeight),sw=w/scale,sh=h/scale;c.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,0,0,w,h)}const sample=script.value.trim().split(/\s+/).slice(0,7).join(' ')||'Tu subtítulo aparecerá acá';c.font='800 19px Arial';const words=sample.split(' '),lines=[];let line='';for(const word of words){const test=line?line+' '+word:word;if(c.measureText(test).width>w*.82&&line){lines.push(line);line=word}else line=test}if(line)lines.push(line);const lh=24,pad=10,bw=Math.min(w*.86,Math.max(...lines.map(x=>c.measureText(x).width))+pad*2),bh=lines.length*lh+pad*2,x=Math.max(4,Math.min(w-bw-4,captionX*w-bw/2)),y=Math.max(4,Math.min(h-bh-4,captionY*h-bh/2));c.fillStyle='rgba(0,0,0,.82)';c.beginPath();c.roundRect(x,y,bw,bh,9);c.fill();c.fillStyle='#fff';c.textAlign='center';lines.forEach((line,i)=>c.fillText(line,x+bw/2,y+pad+lh*(i+.5)));c.textAlign='left'}
function moveCaption(e){const r=captionPreview.getBoundingClientRect();captionX=Math.max(.05,Math.min(.95,(e.clientX-r.left)/r.width));captionY=Math.max(.05,Math.min(.95,(e.clientY-r.top)/r.height));drawCaptionPreview()}
let draggingCaption=false;captionPreview.addEventListener('pointerdown',e=>{draggingCaption=true;captionPreview.setPointerCapture(e.pointerId);moveCaption(e)});captionPreview.addEventListener('pointermove',e=>{if(draggingCaption)moveCaption(e)});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>captionPreview.addEventListener(ev,()=>{draggingCaption=false}));

drawCaptionPreview();
const result=add('div',left,'ml-video-result');result.hidden=true;const player=add('video',result,'');player.controls=true;player.playsInline=true;const download=add('a',result,'ml-video-download','Descargar video');
const back=button(root,'← Volver al calendario',()=>window.__mlStudio?.goToCalendar?.(),'ml-video-back');
const taskMenu=add('div',root,'ml-video-task-menu');
const taskScreens=add('div',root,'ml-video-task-screens');
status.classList.add('ml-video-global-status');
root.insertBefore(status,grid);
function makeTask(id,title,description,number){
 const screen=add('section',taskScreens,'ml-video-task-screen');screen.dataset.task=id;screen.hidden=true;
 const heading=add('div',screen,'ml-video-task-heading');
 add('span',heading,'ml-video-task-number',number);
 const titleWrap=add('div',heading,'');add('h3',titleWrap,'',title);add('p',titleWrap,'',description);
 const content=add('div',screen,'ml-video-panel ml-video-task-content');
 return {screen,content};
}
const taskContent=makeTask('content','Contenido y escenas','Cargá las fotos y prepará el guion en tres partes.','01');
const taskVoice=makeTask('voice','Voz y narración','Generá el audio, escuchalo y después creá los prompts visuales.','02');
const taskCaptions=makeTask('captions','Subtítulos','Ajustá la posición y alineación de los subtítulos.','03');
const taskExport=makeTask('export','Formato y exportación','Elegí el formato, configurá la marca de agua y creá el video.','04');
const taskTransitions=makeTask('transitions','Transiciones y movimiento','Dividí los planos, elegí la imagen y ajustá el movimiento sin modificar la voz.','05');
for(const node of [...left.children]){if(node===status||node===result)continue;taskContent.content.append(node)}
let destination=taskVoice.content;
for(const node of [...right.children]){
 if(node.tagName==='H3'&&node.textContent.startsWith('6.'))destination=taskExport.content;
 if(node.tagName==='H3'&&node.textContent.startsWith('7.'))destination=taskCaptions.content;
 destination.append(node);
}
taskExport.content.append(result);
const transitionIntro=add('p',taskTransitions.content,'ml-video-help','La voz no se corta ni se regenera. Dividí un plano para cambiar el encuadre de la misma imagen o asignale otra foto.');
const transitionPreview=add('canvas',taskTransitions.content,'ml-transition-preview');transitionPreview.width=360;transitionPreview.height=640;transitionPreview.style.cssText='display:block;width:100%;max-width:300px;aspect-ratio:9/16;margin:12px auto;border-radius:12px;background:#111';
const transitionSeek=add('input',taskTransitions.content,'ml-video-control');transitionSeek.type='range';transitionSeek.min='0';transitionSeek.max='1000';transitionSeek.step='1';transitionSeek.value='0';
const transitionTime=add('small',taskTransitions.content,'','00:00 / 00:00');
const visualShotList=add('div',taskTransitions.content,'ml-video-visual-shots');
const transitionPreviewCtx=transitionPreview.getContext('2d');let previewRaf=0,previewStartedAt=0,previewBaseTime=0;
function paintVisualShots(){if(!visualShotList)return;visualShotList.replaceChildren();if(!s.visualShots.length){add('p',visualShotList,'ml-video-help','Generá primero la voz para crear la línea de tiempo visual.');return}add('strong',visualShotList,'','IMÁGENES Y PLANOS · '+s.visualShots.length);add('p',visualShotList,'ml-video-help','La cantidad se adapta a la duración del audio: normalmente una imagen cada 5–6 segundos. Podés dividir un plano sin cortar ni regenerar la narración.');s.visualShots.forEach((shot,i)=>{const card=add('article',visualShotList,'ml-video-scene');add('strong',card,'','IMAGEN / PLANO '+(i+1)+' · '+shot.start.toFixed(1)+'–'+shot.end.toFixed(1)+' s · '+(shot.end-shot.start).toFixed(1)+' s');if(shot.narration)add('p',card,'ml-video-help','NARRACIÓN: '+shot.narration);const promptLabel=add('label',card,'','PROMPT DE ESTA IMAGEN');const promptField=add('textarea',promptLabel,'ml-video-field',shot.imagePrompt||'Todavía no generado');promptField.rows=4;promptField.onchange=()=>{shot.imagePrompt=promptField.value;queueProjectSave()};button(card,'Copiar prompt',()=>navigator.clipboard.writeText(shot.imagePrompt||'').then(()=>msg('Prompt copiado.')).catch(()=>msg('No se pudo copiar.',true)),'ml-video-secondary');const photo=add('select',card,'ml-video-control');s.photos.forEach((p,j)=>{const o=add('option',photo,'','Imagen cargada '+(j+1));o.value=String(j)});photo.value=String(shot.photoIndex);photo.onchange=()=>{shot.photoIndex=Number(photo.value);queueProjectSave();drawTransitionPreview(shot.start)};const motion=add('select',card,'ml-video-control');[['zoom-in','Zoom suave de acercamiento'],['zoom-out','Zoom suave de alejamiento'],['pan-left','Paneo izquierda'],['pan-right','Paneo derecha'],['static','Imagen fija']].forEach(([value,label])=>{const o=add('option',motion,label);o.value=value});motion.value=shot.motion||'zoom-in';motion.onchange=()=>{shot.motion=motion.value;queueProjectSave();drawTransitionPreview(shot.start)};button(card,'Dividir este plano en dos',()=>{const duration=shot.end-shot.start;if(duration<4||s.visualShots.length>=24)return msg('Este plano es demasiado corto para dividirlo o alcanzaste el máximo de 24 planos.',true);const middle=Number((shot.start+duration/2).toFixed(3)),second={...shot,start:middle,end:shot.end,transition:'fade',transitionDuration:.45,motion:shot.motion==='zoom-in'?'zoom-out':shot.motion==='zoom-out'?'pan-left':'zoom-in',imagePrompt:shot.imagePrompt};shot.end=middle;s.visualShots.splice(i+1,0,second);paintVisualShots();queueProjectSave();drawTransitionPreview(middle);msg('Plano dividido. La misma imagen continúa con otro encuadre, sin tocar el audio.');},'ml-video-secondary')})}

const transitionPlay=button(taskTransitions.content,'▶ Reproducir vista previa',()=>playTransitionPreview(),'ml-video-primary');
const applyTransition=add('div',taskTransitions.content,'ml-transition-global-controls');
add('strong',applyTransition,'','Aplicar un estilo a todas las escenas');
const globalTransition=add('select',applyTransition,'ml-video-control');[['fade','Fundido'],['dissolve','Disolver'],['slide','Deslizar'],['wipe','Barrido'],['cut','Corte directo']].forEach(([v,t])=>{const o=add('option',globalTransition,t);o.value=v});
const globalMotion=add('select',applyTransition,'ml-video-control');[['zoom-in','Zoom suave de acercamiento'],['zoom-out','Zoom suave de alejamiento'],['pan-left','Paneo hacia la izquierda'],['pan-right','Paneo hacia la derecha'],['static','Imagen fija']].forEach(([v,t])=>{const o=add('option',globalMotion,t);o.value=v});
const globalDuration=add('input',applyTransition,'ml-video-control');globalDuration.type='number';globalDuration.min='.2';globalDuration.max='2.5';globalDuration.step='.1';globalDuration.value='.6';
button(applyTransition,'Aplicar a todos los planos',()=>{s.visualShots.forEach((shot,i)=>{shot.transition=i===0?'cut':globalTransition.value;shot.transitionDuration=Number(globalDuration.value)||.6;shot.motion=globalMotion.value});s.scenes.forEach((sc,i)=>{sc.transition=i===0?'cut':globalTransition.value;sc.transitionDuration=Number(globalDuration.value)||.6;sc.motion=globalMotion.value});paintScenes();paintVisualShots();queueProjectSave();drawTransitionPreview(Number(transitionSeek.value)/1000*(s.audioBuffer?.duration||30));msg('Estilo aplicado a todos los planos visuales.');},'ml-video-secondary');
grid.remove();
function showTask(id){
 taskMenu.hidden=true;taskScreens.hidden=false;
 for(const screen of taskScreens.children)screen.hidden=screen.dataset.task!==id;
 taskBack.hidden=false;window.scrollTo({top:0,behavior:'smooth'});
}
function showTaskMenu(){
 taskScreens.hidden=true;for(const screen of taskScreens.children)screen.hidden=true;
 taskMenu.hidden=false;taskBack.hidden=true;window.scrollTo({top:0,behavior:'smooth'});
}
[
 ['content','01','Contenido y escenas','Fotos del producto, dirección creativa y línea de tiempo.'],
 ['voice','02','Voz y narración','Seleccionar voz, escuchar una prueba y generar audio.'],
 ['captions','03','Subtítulos','Ubicación y alineación del texto en pantalla.'],
 ['export','04','Formato y exportación','Formato vertical, cuadrado u horizontal y descarga final.'],
 ['transitions','05','Transiciones y movimiento','Vista previa, movimiento de imágenes y cambios entre escenas.']
].forEach(([id,num,title,description])=>{
 const card=button(taskMenu,'',()=>showTask(id),'ml-video-task-card');
 add('span',card,'ml-video-task-card-number',num);
 const copy=add('span',card,'ml-video-task-card-copy');add('strong',copy,'',title);add('small',copy,'',description);
 add('span',card,'ml-video-task-card-arrow','›');
});
taskMenu.hidden=false;taskScreens.hidden=true;
const taskBack=button(root,'← Volver a las tareas',showTaskMenu,'ml-video-back ml-video-task-back');taskBack.hidden=true;
root.insertBefore(taskMenu,back);root.insertBefore(taskScreens,back);root.insertBefore(taskBack,back);

function msg(t,err=false){status.textContent=t;status.classList.toggle('error',err)}
function openVideoProjectDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open('mercadolinks-video-projects',1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('projects'))req.result.createObjectStore('projects')};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('No se pudo abrir el almacenamiento de proyectos de video'))})}
async function persistProject(showMessage=false){if(restoringProject)return false;try{const local=await openVideoProjectDb();const data={photos:s.photos.map((p,i)=>({blob:p.file,name:p.file?.name||('foto-'+(i+1)),type:p.file?.type||'image/jpeg'})),audioBlob:s.audioBlob,visualShots:s.visualShots,videoBlob:s.videoBlob&&s.videoBlob.size<50*1024*1024?s.videoBlob:null,prompt:prompt.value,script:script.value,scenes:s.scenes,voice:voice.value,speed:Number(speed.value),ratio:ratio.value,watermark:watermark.checked,captionPosition:captionPosition.value,captionAlign:captionAlign.value,captionX,captionY,captionOffset,subtitleCues:s.subtitleCues,updatedAt:new Date().toISOString()};await new Promise((resolve,reject)=>{const tx=local.transaction('projects','readwrite');tx.objectStore('projects').put(data,projectKey);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error('No se pudo guardar el proyecto'));tx.onabort=()=>reject(tx.error||Error('Se canceló el guardado'))});local.close();if(showMessage)msg('Proyecto guardado en este dispositivo.');return true}catch(error){console.error('[MercadoLinks] No se pudo guardar el proyecto de video:',error);if(showMessage)msg('No se pudo guardar el proyecto local: '+error.message,true);return false}}
function queueProjectSave(){if(restoringProject)return;clearTimeout(projectSaveTimer);projectSaveTimer=setTimeout(()=>persistProject(false),450)}
async function restoreProject(){let local;try{local=await openVideoProjectDb();const data=await new Promise((resolve,reject)=>{const tx=local.transaction('projects','readonly'),req=tx.objectStore('projects').get(projectKey);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)});local.close();if(!data)return;restoringProject=true;prompt.value=data.prompt||prompt.value;script.value=data.script||script.value;if(Array.isArray(data.scenes)&&data.scenes.length){s.scenes=data.scenes.map(x=>({...x}));paintScenes()}if(Array.isArray(data.visualShots))s.visualShots=data.visualShots.map(x=>({...x}));if(Array.isArray(data.subtitleCues))s.subtitleCues=data.subtitleCues;if(data.voice&&[...voice.options].some(o=>o.value===data.voice))voice.value=data.voice;if(Number.isFinite(data.speed))speed.value=String(data.speed);speedValue.textContent=Number(speed.value).toFixed(2)+'×';refreshVoiceCache();if(data.ratio)ratio.value=data.ratio;if(typeof data.watermark==='boolean')watermark.checked=data.watermark;if(data.captionPosition)captionPosition.value=data.captionPosition;if(data.captionAlign)captionAlign.value=data.captionAlign;if(Number.isFinite(data.captionX))captionX=data.captionX;if(Number.isFinite(data.captionY))captionY=data.captionY;if(Number.isFinite(data.captionOffset)){captionOffset=data.captionOffset;offsetInput.value=String(captionOffset);offsetValue.textContent=captionOffset.toFixed(2)+' s';}
 for(const item of data.photos||[]){if(!(item.blob instanceof Blob))continue;const url=URL.createObjectURL(item.blob),img=new Image();await new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;img.src=url});if(img.naturalWidth)s.photos.push({file:item.blob,url,img});else URL.revokeObjectURL(url)}
 if(s.photos.length>1&&s.visualShots.length>s.scenes.length){const uniquePhotos=new Set(s.visualShots.map(x=>x.photoIndex).filter(Number.isInteger));if(uniquePhotos.size<=s.scenes.length)s.visualShots.forEach((shot,i)=>{shot.photoIndex=distributedPhotoIndex(i,s.visualShots.length,s.photos.length)})}
 if(data.audioBlob instanceof Blob&&data.audioBlob.size){const AudioContextClass=window.AudioContext||window.webkitAudioContext;if(AudioContextClass){const ctx=new AudioContextClass();try{s.audioBuffer=await ctx.decodeAudioData(await data.audioBlob.arrayBuffer());s.audioBlob=data.audioBlob;s.audioUrl=URL.createObjectURL(data.audioBlob);audio.src=s.audioUrl;audio.hidden=false;audio.playbackRate=Number(speed.value);createImagePrompts.disabled=false;imagePromptStatus.textContent=s.scenes.every(x=>x.imagePrompt)?'Los prompts visuales de este proyecto ya están creados.':'La narración está guardada. Podés crear los prompts visuales usando su duración real.';if(!s.visualShots.length)buildVisualShots();else paintVisualShots()}finally{try{await ctx.close()}catch{}}}}
 if(data.videoBlob instanceof Blob&&data.videoBlob.size){s.videoBlob=data.videoBlob;s.url=URL.createObjectURL(data.videoBlob);player.src=s.url;result.hidden=false;const ext=data.videoBlob.type.includes('mp4')?'mp4':'webm';download.href=s.url;download.download='mercadolinks-video.'+ext;download.textContent='Descargar video ('+ext.toUpperCase()+')'}
 paintPhotos();drawCaptionPreview();drawTransitionPreview(Number(transitionSeek.value)/1000*(s.audioBuffer?.duration||30));render.disabled=!s.photos.length||!s.audioBuffer;createImagePrompts.disabled=!s.audioBuffer;paintVisualShots();msg('Proyecto anterior restaurado desde este dispositivo.');}catch(error){console.warn('[MercadoLinks] No se pudo restaurar el proyecto de video:',error);msg('No se pudo restaurar el proyecto guardado: '+error.message,true)}finally{restoringProject=false}}

window.addEventListener('ml-piper-status',event=>{if(tts.disabled||test.disabled)msg(String(event.detail||'Procesando audio en este dispositivo…'))});
function revoke(){if(s.url)URL.revokeObjectURL(s.url);s.url=null;result.hidden=true}
function invalidateAudio(){s.audioBlob=null;s.audioBuffer=null;s.visualShots=[];createImagePrompts.disabled=true;imagePromptStatus.textContent='El guion cambió. Generá una nueva voz antes de crear los prompts visuales.';asrResult.replaceChildren();asrResult.hidden=true;asrStatus.textContent='El guion cambió. Generá una nueva voz para verificarla.';asrStatus.classList.remove('error');render.disabled=true;audio.hidden=true;audio.removeAttribute('src');if(s.audioUrl)URL.revokeObjectURL(s.audioUrl);s.audioUrl=null;revoke()}
function paintPhotos(){thumbs.replaceChildren();if(s.visualShots.length){s.visualShots.forEach((shot,i)=>{if(!Number.isInteger(shot.photoIndex)||shot.photoIndex<0||shot.photoIndex>=s.photos.length)shot.photoIndex=distributedPhotoIndex(i,s.visualShots.length,s.photos.length)});paintVisualShots()}s.photos.forEach((p,i)=>{const wrap=add('div',thumbs,'ml-video-thumb'),im=add('img',wrap,'');im.src=p.url;im.alt='Foto '+(i+1);const del=add('button',wrap,'','×');del.type='button';del.setAttribute('aria-label','Eliminar foto '+(i+1));del.onclick=()=>{URL.revokeObjectURL(p.url);s.photos.splice(i,1);paintPhotos();revoke();queueProjectSave();msg(s.photos.length+' fotos en el proyecto.')};wrap.append(im,del)});render.disabled=!s.photos.length||!s.audioBuffer}
file.onchange=()=>{const remaining=Math.max(0,12-s.photos.length),chosen=[...file.files].filter(f=>/^image\/(jpeg|png|webp)$/.test(f.type)).slice(0,remaining);chosen.forEach(f=>{const url=URL.createObjectURL(f),img=new Image();img.onload=()=>{paintPhotos();drawCaptionPreview()};img.onerror=()=>{URL.revokeObjectURL(url);s.photos=s.photos.filter(p=>p.url!==url);paintPhotos();msg('No se pudo leer una de las imágenes. Probá con JPG o PNG.',true)};img.src=url;s.photos.push({file:f,url,img})});paintPhotos();drawCaptionPreview();revoke();queueProjectSave();msg(s.photos.length+' fotos cargadas. Máximo 12.');file.value=''};
script.oninput=()=>{drawCaptionPreview();if(s.audioBuffer){invalidateAudio();msg('El guion cambió. Generá nuevamente la voz para mantenerla sincronizada.')}queueProjectSave()};
prompt.oninput=()=>{if(draft)saveDraft.textContent='Guardar cambios en la publicación';queueProjectSave()};
gen.onclick=async()=>{if(!prompt.value.trim())return msg('Escribí una idea para el video.',true);if(!(window.__mlStudio?.isReady?.()??!!window.__mlStudio?.getKey?.()))return msg('Configurá y probá el motor de IA seleccionado en Ajustes.',true);gen.disabled=true;msg('Preparando un guion en tres partes…');try{const out=await window.__mlStudio.generate('Sos guionista publicitario de MercadoLinks Argentina. Escribí un guion natural, cercano y vendedor en español argentino dividido en EXACTAMENTE 3 bloques narrativos: gancho, desarrollo y cierre. Hablá como una persona que recomienda una oportunidad interesante, no como un manual técnico ni una lista de consejos de compra. Empezá con una situación cotidiana, un deseo, un problema reconocible o una pregunta que conecte con la categoría. Después presentá la selección y contá por qué podría interesarle a alguien. Cerrá invitando a descubrirla en MercadoLinks. Adaptá el relato al producto real y a su categoría; no reutilices frases de ejemplo ni estructuras idénticas. PROHIBIDO convertir la narración en una revisión de características, especificaciones, compatibilidad, medidas, materiales, prioridades o criterios de compra. No uses frases como “revisá las características”, “compará las opciones”, “pensá qué necesitás”, “verificá los detalles” ni variantes. Si no hay una promoción confirmada, no menciones cuotas, descuentos ni ofertas. Si existen datos promocionales confirmados en la dirección creativa, podés mencionarlos sin exagerar. No inventes precios, descuentos, stock ni prestaciones. No generes prompts de imágenes todavía. La narración debe ser completa, fluida y no telegráfica. Cada bloque debe incluir narration, subtitle breve, headline, supportingText y ctaText. Devolvé JSON estricto: {"scenes":[{"narration":"","subtitle":"","headline":"","supportingText":"","ctaText":""},{"narration":"","subtitle":"","headline":"","supportingText":"","ctaText":""},{"narration":"","subtitle":"","headline":"","supportingText":"","ctaText":""}]}. Producto: '+(draft?.title||'Producto MercadoLinks')+'. Dirección creativa: '+prompt.value+(script.value?' Guion previo: '+script.value:''));if(!Array.isArray(out.scenes)||out.scenes.length!==3||out.scenes.some(x=>!['narration','subtitle','headline','supportingText','ctaText'].every(k=>typeof x[k]==='string'&&x[k].trim())))throw Error('La IA no devolvió las tres partes completas del guion.');s.scenes=out.scenes.map((x,i)=>({...x,start:0,end:0,imagePrompt:'',transition:i===0?'cut':'fade',transitionDuration:.6,motion:i===0?'zoom-in':i===1?'zoom-out':'pan-left',subtitle:String(x.subtitle||x.narration||'')}));s.visualShots=[];script.value=s.scenes.map(x=>x.narration).join(' ');paintScenes();invalidateAudio();createImagePrompts.disabled=true;imagePromptStatus.textContent='Guion listo. Generá la voz; después calcularemos automáticamente cuántas imágenes necesita el audio.';queueProjectSave();msg('Guion en tres partes listo. El siguiente paso es generar y escuchar la voz.')}catch(e){msg(e.message,true)}finally{gen.disabled=false}};
function paintScenes(){
 sceneList.replaceChildren();
 if(!s.scenes.length){sceneList.hidden=true;return}
 sceneList.hidden=false;
 const timelineTotal=s.audioBuffer?.duration||(Math.max(0,...s.scenes.map(x=>Number(x.end)||0))||30);
 add('h3',sceneList,'','Línea de tiempo · '+timelineTotal.toFixed(1)+' segundos');
 add('p',sceneList,'ml-video-help','El guion tiene tres partes narrativas. Los prompts de imagen se crean después de generar y escuchar la voz, usando su duración real.');
 const bar=add('div',sceneList,'ml-video-timeline');
 s.scenes.forEach((sc,i)=>{const seg=add('div',bar,'ml-video-timeline-segment');seg.style.flex=String(Math.max(1,Number(sc.end)-Number(sc.start)));seg.textContent=(i+1)+' · '+sc.start+'–'+sc.end+'s'});
 s.scenes.forEach((sc,i)=>{
  const card=add('article',sceneList,'ml-video-scene');
  const head=add('div',card,'ml-video-scene-head');
  add('strong',head,'','ESCENA '+(i+1)+' · '+sc.start+'–'+sc.end+' s');
  const order=add('div',head,'ml-video-scene-order');
  button(order,'↑',()=>moveScene(i,-1),'ml-video-mini');button(order,'↓',()=>moveScene(i,1),'ml-video-mini');
  const transitionLabel=add('label',card,'','TRANSICIÓN DE ENTRADA');const transitionSelect=add('select',transitionLabel,'ml-video-control');[['fade','Fundido'],['dissolve','Disolver'],['slide','Deslizar'],['wipe','Barrido'],['cut','Corte directo']].forEach(([v,t])=>{const o=add('option',transitionSelect,t);o.value=v});transitionSelect.value=sc.transition||(i===0?'cut':'fade');transitionSelect.onchange=()=>{sc.transition=transitionSelect.value;s.visualShots.filter(x=>x.sceneIndex===i).forEach(x=>x.transition=transitionSelect.value);queueProjectSave();drawTransitionPreview(Number(transitionSeek.value)/1000*(s.audioBuffer?.duration||30))};
  const transitionDurationLabel=add('label',card,'','Duración de transición (segundos)');const transitionDuration=add('input',transitionDurationLabel,'ml-video-control');transitionDuration.type='number';transitionDuration.min='.2';transitionDuration.max='2.5';transitionDuration.step='.1';transitionDuration.value=String(sc.transitionDuration??.6);transitionDuration.onchange=()=>{sc.transitionDuration=Math.max(.2,Math.min(2.5,Number(transitionDuration.value)||.6));s.visualShots.filter(x=>x.sceneIndex===i).forEach(x=>x.transitionDuration=sc.transitionDuration);queueProjectSave()};
  const motionLabel=add('label',card,'','MOVIMIENTO DE ESTA IMAGEN');const motionSelect=add('select',motionLabel,'ml-video-control');[['zoom-in','Zoom suave de acercamiento'],['zoom-out','Zoom suave de alejamiento'],['pan-left','Paneo hacia la izquierda'],['pan-right','Paneo hacia la derecha'],['static','Imagen fija']].forEach(([v,t])=>{const o=add('option',motionSelect,t);o.value=v});motionSelect.value=sc.motion||'zoom-in';motionSelect.onchange=()=>{sc.motion=motionSelect.value;s.visualShots.filter(x=>x.sceneIndex===i).forEach(x=>x.motion=motionSelect.value);queueProjectSave();drawTransitionPreview(Number(transitionSeek.value)/1000*(s.audioBuffer?.duration||30))};
  const durationLabel=add('label',card,'','Duración (segundos)');
  const duration=add('input',durationLabel,'ml-video-control');duration.type='number';duration.min='1';duration.max='26';duration.step='.5';duration.value=String(Number(sc.end)-Number(sc.start));
  duration.onchange=()=>{const total=sceneTimelineTotal(),next=Math.max(.5,Math.min(total-(s.scenes.length-1)*.5,Number(duration.value)||total/s.scenes.length));const others=s.scenes.reduce((n,x,j)=>n+(j===i?0:Math.max(.01,Number(x.end)-Number(x.start))),0);s.scenes.forEach((x,j)=>{x._duration=j===i?next:Math.max(.01,(total-next)*(Math.max(.01,Number(x.end)-Number(x.start))/others))});const scale=total/s.scenes.reduce((n,x)=>n+x._duration,0);let cursor=0;s.scenes.forEach(x=>{const d=x._duration*scale;x.start=Number(cursor.toFixed(2));cursor+=d;x.end=jFix(cursor);delete x._duration});s.scenes[s.scenes.length-1].end=Number(total.toFixed(2));paintScenes();invalidateAudio()};
  
  const narrationLabel=add('label',card,'','NARRACIÓN · Lo que se escucha');
  const narrationInput=add('textarea',narrationLabel,'ml-video-field',sc.narration);narrationInput.rows=3;narrationInput.onchange=()=>{sc.narration=narrationInput.value;sc.subtitle=sc.narration;subtitleInput.value=sc.subtitle;script.value=s.scenes.map(x=>x.narration).join(' ');invalidateAudio()};
  const subtitleLabel=add('label',card,'','SUBTÍTULO · Texto sincronizado');
  const subtitleInput=add('textarea',subtitleLabel,'ml-video-field',sc.subtitle);subtitleInput.rows=2;subtitleInput.onchange=()=>{sc.subtitle=subtitleInput.value;sc.narration=subtitleInput.value;narrationInput.value=sc.narration;script.value=s.scenes.map(x=>x.narration).join(' ');invalidateAudio()};
  const textBox=add('div',card,'ml-video-scene-copy');
  add('strong',textBox,'','TEXTOS PARA AGREGAR A ESTA IMAGEN');
  const fields=[['TITULAR','headline'],['BAJADA','supportingText'],['CTA','ctaText']];
  fields.forEach(([label,key])=>{
   const lab=add('label',textBox,'',''+label+' · ESCENA '+(i+1));
   const input=add('input',lab,'ml-video-control');input.value=sc[key]||'';input.placeholder='Texto específico para esta escena';
   input.onchange=()=>{sc[key]=input.value};
   button(textBox,'Copiar '+label.toLowerCase(),()=>navigator.clipboard.writeText(input.value).then(()=>msg(label+' de escena '+(i+1)+' copiado.')).catch(()=>msg('No se pudo copiar.',true)),'ml-video-secondary');
  });
  button(card,'Copiar prompt de esta imagen',()=>navigator.clipboard.writeText(sc.imagePrompt).then(()=>msg('Prompt de escena copiado.')).catch(()=>msg('No se pudo copiar.',true)),'ml-video-secondary');
 });
}function jFix(n){return Number(n.toFixed(2))}
function sceneTimelineTotal(){return s.audioBuffer?.duration||(Math.max(0,...s.scenes.map(x=>Number(x.end)||0))||30)}
function fitScenesToDuration(total){if(!s.scenes.length||!Number.isFinite(total)||total<=0)return;const weights=s.scenes.map(x=>Math.max(1,String(x.narration||'').trim().split(/\s+/).filter(Boolean).length));const sum=weights.reduce((a,b)=>a+b,0),channel=s.audioBuffer?.getChannelData?.(0),rate=s.audioBuffer?.sampleRate||0;let cursor=0,used=0;s.scenes.forEach((x,i)=>{x.start=Number(cursor.toFixed(3));used+=weights[i];if(i===s.scenes.length-1){x.end=Number(total.toFixed(3));return}const target=total*used/sum;let boundary=target;if(channel&&rate){const min=Math.max(cursor+1.25,target-1.4),max=Math.min(total-(s.scenes.length-i-1)*1.25,target+1.4),windowSize=Math.max(1,Math.floor(rate*.09)),step=Math.max(1,Math.floor(rate*.04));let bestScore=Infinity;for(let sample=Math.floor(min*rate);sample<=Math.floor(max*rate);sample+=step){let energy=0,end=Math.min(channel.length,sample+windowSize);for(let k=sample;k<end;k++){const value=channel[k];energy+=value*value}const rms=Math.sqrt(energy/Math.max(1,end-sample)),distance=Math.abs(sample/rate-target);const score=rms+distance*.008;if(score<bestScore){bestScore=score;boundary=sample/rate}}}cursor=Math.max(cursor+1.25,Math.min(total-(s.scenes.length-i-1)*1.25,boundary));x.end=Number(cursor.toFixed(3))});s.scenes[s.scenes.length-1].end=Number(total.toFixed(3));}
function moveScene(i,delta){const j=i+delta;if(j<0||j>=s.scenes.length)return;const total=sceneTimelineTotal();[s.scenes[i],s.scenes[j]]=[s.scenes[j],s.scenes[i]];let t=0;s.scenes.forEach(x=>{const d=Number(x.end)-Number(x.start);x.start=t;t+=d;x.end=Number(t.toFixed(2))});const current=t||total;const scale=total/current;s.scenes.forEach(x=>{x.start=Number((x.start*scale).toFixed(2));x.end=Number((x.end*scale).toFixed(2))});s.scenes[s.scenes.length-1].end=Number(total.toFixed(2));paintScenes();invalidateAudio()}
let piperPromise=null;
async function getPiper(){
 if(!piperPromise){
  piperPromise=(async()=>{
   msg('Cargando el motor Piper para la voz seleccionada…');
   const mod=await import('https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/+esm');
   if(typeof mod.predict!=='function'||typeof mod.voices!=='function')throw Error('No se pudo inicializar el motor Piper para navegador.');
   msg('Motor Piper cargado. Verificando el catálogo de voces…');
   const catalog=await mod.voices();
   const ids=Array.isArray(catalog)?catalog.map(x=>typeof x==='string'?x:x?.key||x?.id).filter(Boolean):Object.keys(catalog||{});
   const required=['es_MX-ald-medium','es_ES-sharvard-medium'];
   if(!required.every(id=>ids.includes(id)))throw Error('El catálogo Piper no confirmó las voces españolas necesarias. No se generó audio y no se llamó a Gemini.');
   return mod;
  })().catch(e=>{piperPromise=null;throw e});
 }
 return piperPromise;
}
async function requestVoice(textValue){
 let blob;
 if(['es_AR-daniela-high','es_MX-claude-high','es_ES-mateo-medium','es_ES-creador-medium','es_ES-lider-medium'].includes(voice.value)){
  if(typeof window.MercadoLinksPiper?.predict!=='function')throw Error('El adaptador local de voces no está disponible. Recargá la aplicación.');
  blob=await window.MercadoLinksPiper.predict(textValue,voice.value);
 }else{
  msg('Preparando la voz '+voice.options[voice.selectedIndex]?.text+'…');
  const engine=await getPiper();
  msg('Generando audio con el modelo local…');
  blob=await engine.predict({text:textValue,voiceId:voice.value},progress=>{
   const pct=Number(progress?.loaded)/Number(progress?.total)*100;
   if(Number.isFinite(pct)&&pct>0)msg('Descargando modelo de voz… '+Math.round(pct)+'%');
  });
 }
 if(!(blob instanceof Blob)||!blob.size)throw Error('Piper no devolvió un archivo de audio válido.');
 return blob;
}
async function testVoice(){test.disabled=true;tts.disabled=true;voice.disabled=true;const originalLabel=test.textContent;test.textContent='Preparando muestra…';msg('Preparando el motor de voz y generando una muestra local…');try{const blob=await requestVoice('Hola, esto es una prueba de voz de MercadoLinks. Estamos preparando una selección para ayudarte a comparar opciones y elegir mejor.');const url=URL.createObjectURL(blob);if(s.previewUrl)URL.revokeObjectURL(s.previewUrl);s.previewUrl=url;audio.src=url;audio.hidden=false;audio.playbackRate=Number(speed.value);await audio.play();msg('Reproduciendo muestra. Esta voz se utilizará en el video.')}catch(e){msg(e?.message||'No se pudo generar la muestra de voz.',true)}finally{test.disabled=false;tts.disabled=false;voice.disabled=false;test.textContent=originalLabel}}
function speechParts(){
 const clean=script.value.trim();
 const normalize=x=>String(x||'').toLocaleLowerCase('es').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim().replace(/\\s+/g,' ');
 const splitSentences=text=>{
  const source=String(text||'').trim();
  if(!source)return [];
  if(typeof Intl!=='undefined'&&Intl.Segmenter){
   const segmenter=new Intl.Segmenter('es',{granularity:'sentence'});
   return [...segmenter.segment(source)].map(x=>x.segment.trim()).filter(Boolean);
  }
  return (source.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[source]).map(x=>x.trim()).filter(Boolean);
 };
 const splitSafe=(text,scene,index)=>{
  const out=[];
  for(const sentence of splitSentences(text)){
   const words=sentence.split(/\\s+/).filter(Boolean);
   for(let at=0;at<words.length;at+=10){
    const chunk=words.slice(at,at+10).join(' ').trim();
    if(chunk)out.push({text:chunk,subtitle:chunk,scene,index:out.length});
   }
  }
  return out;
 };
 const sceneText=s.scenes.map(x=>x.narration||'').join(' ').trim();
 const useScenes=s.scenes.length&&normalize(sceneText)===normalize(clean);
 let parts=useScenes?s.scenes.flatMap((scene,index)=>splitSafe(scene.narration,scene,index)):splitSafe(clean,null,0);
 if(!parts.length)throw Error('No se pudo dividir el guion en fragmentos de voz.');
 const expected=normalize(clean),actual=normalize(parts.map(x=>x.text).join(' '));
 if(expected!==actual)throw Error('La división del guion no coincide con el texto original. No se generó audio para evitar omisiones.');
 return parts;
}
 function encodeMonoWav(samples,sampleRate){const buffer=new ArrayBuffer(44+samples.length*2),view=new DataView(buffer),write=(offset,value)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i))};write(0,'RIFF');view.setUint32(4,36+samples.length*2,true);write(8,'WAVE');write(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);write(36,'data');view.setUint32(40,samples.length*2,true);for(let i=0;i<samples.length;i++)view.setInt16(44+i*2,Math.max(-1,Math.min(1,samples[i]))*32767,true);return new Blob([buffer],{type:'audio/wav'})}
 async function generateImagePrompts(){
 if(!s.audioBuffer||!s.visualShots.length)return msg('Primero generá la narración completa y su audio para calcular la cantidad y duración de las imágenes.',true);
 if(!(window.__mlStudio?.isReady?.()??!!window.__mlStudio?.getKey?.()))return msg('Configurá y probá el motor de IA seleccionado en Ajustes.',true);
 createImagePrompts.disabled=true;const old=createImagePrompts.textContent;createImagePrompts.textContent='Creando prompts visuales…';
 const brandGuide=window.__mlStudio?.getVideoBrandGuide?.()||'';
 try{for(let i=0;i<s.visualShots.length;i++){
  const shot=s.visualShots[i],duration=Number((shot.end-shot.start).toFixed(2)),narration=String(shot.narration||'').trim();
  imagePromptStatus.textContent='Creando imagen '+(i+1)+' de '+s.visualShots.length+' · '+duration+' segundos…';
  const request='Sos director audiovisual de MercadoLinks Argentina. Escribí UN SOLO prompt visual detallado para una ilustración fija publicitaria que represente este fragmento exacto: "'+narration+'". Duración en pantalla: '+duration+' segundos. Composición clara, producto protagonista y acción visual concreta, distinta de las otras imágenes. Conservá continuidad del mismo personaje masculino oficial y del producto. Estilo cómic publicitario, paleta amarilla y negra, vertical 9:16, imagen completa de borde a borde. Sin texto, letras, números, precios, logotipos ni marcas de agua. Imagen fija, no describas movimiento de cámara. Guía de identidad: '+brandGuide+'. Respondé únicamente JSON válido: {"imagePrompt":"prompt completo en español"}. No termines a mitad de frase.';
  let out;try{out=await window.__mlStudio.generate(request,{maxOutputTokens:650,temperature:.25,format:'json'})}catch(firstError){imagePromptStatus.textContent='Reintentando imagen '+(i+1)+'…';out=await window.__mlStudio.generate('Devolvé un único prompt de imagen fija en JSON {"imagePrompt":"..."}. Representá: '+narration+'. Producto protagonista, personaje oficial MercadoLinks, cómic amarillo y negro, vertical 9:16, sin texto ni marcas. Completá el prompt.',{maxOutputTokens:500,temperature:.2,format:'json'})}
  const imageText=typeof out?.imagePrompt==='string'?out.imagePrompt.trim():'';
  if(imageText.length<35)throw Error('La IA no completó el prompt de la imagen '+(i+1)+'. Los anteriores se conservaron.');
  shot.imagePrompt=brandGuide+' IMAGEN '+(i+1)+' · '+shot.start.toFixed(1)+'–'+shot.end.toFixed(1)+' s · REPRESENTAR: “'+narration+'”. '+imageText+' Mantener continuidad del personaje y del producto. Estilo cómic publicitario MercadoLinks, paleta amarilla y negra, vertical 9:16. Imagen fija, sin texto, letras, números, marcas de agua ni precios.';
  shot.promptReady=true;paintVisualShots();queueProjectSave();
 }
 imagePromptStatus.textContent=s.visualShots.length+' prompts listos, uno por cada tramo del audio. La cantidad se ajustó automáticamente a la duración real.';
 msg(s.visualShots.length+' prompts visuales creados y sincronizados con la narración.');
 }catch(e){imagePromptStatus.textContent='No se pudieron completar los prompts: '+(e?.message||'error desconocido');msg(e?.message||'No se pudieron completar los prompts.',true)}
 finally{createImagePrompts.disabled=!s.audioBuffer;createImagePrompts.textContent=old}
}
function buildVisualShots(){const total=s.audioBuffer?.duration||0;if(!total){s.visualShots=[];paintVisualShots();return}const targetSeconds=5.5,count=Math.max(1,Math.ceil(total/targetSeconds)),shots=[];for(let i=0;i<count;i++){const start=Number((total*i/count).toFixed(3)),end=Number((total*(i+1)/count).toFixed(3)),mid=(start+end)/2;let sceneIndex=s.scenes.findIndex((sc,j)=>mid>=Number(sc.start||0)&&(j===s.scenes.length-1||mid<Number(s.scenes[j+1].start||total)));if(sceneIndex<0)sceneIndex=Math.min(s.scenes.length-1,Math.floor(i*s.scenes.length/count));const narration=(s.subtitleCues||[]).filter(c=>Number(c.end)>start&&Number(c.start)<end).map(c=>String(c.text||'').trim()).filter(Boolean).join(' ');shots.push({sceneIndex,start,end,narration:narration||String(s.scenes[sceneIndex]?.narration||''),imagePrompt:'',photoIndex:distributedPhotoIndex(i,count,s.photos.length),transition:i===0?'cut':'fade',transitionDuration:.6,motion:['zoom-in','zoom-out','pan-left','pan-right','static'][i%5]})}s.visualShots=shots;paintVisualShots()}
async function generateVoice(){if(!script.value.trim())return msg('Escribí o generá primero el guion.',true);const cleanScript=script.value.trim(),wordCount=cleanScript.split(/\s+/).filter(Boolean).length,charCount=cleanScript.length,parts=speechParts(),estimate=Math.max(1,Math.round(wordCount/2.7));const accepted=window.confirm('El guion actual tiene '+wordCount+' palabras y '+charCount+' caracteres.\nDuración estimada: '+estimate+' segundos (aproximada).\n\nLa voz se generará por fragmentos para sincronizar cada subtítulo con su audio real.\n\n¿Continuamos?');if(!accepted){msg('Generación cancelada. Podés editar el guion y volver a intentarlo.');return}tts.disabled=true;test.disabled=true;voice.disabled=true;script.disabled=true;const originalLabel=tts.textContent;tts.textContent='Generando voz por fragmentos…';msg('Preparando el motor de voz en este dispositivo…');let decodeContext;try{const AudioContextClass=window.AudioContext||window.webkitAudioContext;if(!AudioContextClass)throw Error('Este navegador no admite la decodificación de audio necesaria.');decodeContext=new AudioContextClass();const decoded=[],cues=[],gapSeconds=.08;let sampleRate=decodeContext.sampleRate,totalSamples=0,cursor=0;for(let i=0;i<parts.length;i++){const part=parts[i];msg('Generando fragmento '+(i+1)+' de '+parts.length+'…');const blob=await requestVoice(part.text);if(!(blob instanceof Blob)||!blob.size)throw Error('Piper no devolvió audio para el fragmento '+(i+1)+'.');const buffer=await decodeContext.decodeAudioData(await blob.arrayBuffer()),pcm=buffer.getChannelData(0).slice();sampleRate=buffer.sampleRate;decoded.push(pcm);const duration=pcm.length/sampleRate;cues.push({start:Number(cursor.toFixed(4)),end:Number((cursor+duration).toFixed(4)),text:part.subtitle});cursor+=duration;totalSamples+=pcm.length;if(i<parts.length-1){const silence=Math.round(sampleRate*gapSeconds);decoded.push(new Float32Array(silence));totalSamples+=silence;cursor+=gapSeconds}if(part.scene){if(!Number.isFinite(part.scene._audioStart))part.scene._audioStart=cues[i].start;part.scene.start=part.scene._audioStart;part.scene.end=cues[i].end}}const combined=new Float32Array(totalSamples);let offset=0;for(const chunk of decoded){combined.set(chunk,offset);offset+=chunk.length}s.scenes.forEach(scene=>{if(Number.isFinite(scene._audioStart)){scene.start=Number(scene._audioStart.toFixed(4));delete scene._audioStart}});s.subtitleCues=cues;s.audioBlob=encodeMonoWav(combined,sampleRate);s.audioBuffer=decodeContext.createBuffer(1,combined.length,sampleRate);s.audioBuffer.copyToChannel(combined,0);if(s.audioUrl)URL.revokeObjectURL(s.audioUrl);s.audioUrl=URL.createObjectURL(s.audioBlob);audio.src=s.audioUrl;audio.hidden=false;audio.preservesPitch=true;audio.playbackRate=Number(speed.value);if(!parts.some(x=>x.scene))fitScenesToDuration(s.audioBuffer.duration);buildVisualShots();paintScenes();createImagePrompts.disabled=false;imagePromptStatus.textContent='La voz está lista ('+s.audioBuffer.duration.toFixed(1)+' s). Se calcularon '+s.visualShots.length+' imágenes iniciales según su duración.';render.disabled=!s.photos.length;drawTransitionPreview(0);await persistProject(false);console.info('[MercadoLinks TTS] Guion completo procesado',{voice:voice.value,sourceWords:wordCount,sourceCharacters:charCount,fragments:parts.length,generatedCues:cues.length,audioSeconds:Number(s.audioBuffer.duration.toFixed(2)),lastCueEnd:cues.length?cues[cues.length-1].end:0});msg('Narración lista · '+s.audioBuffer.duration.toFixed(1)+' segundos. '+cues.length+' fragmentos procesados; texto completo enviado a la voz.')}catch(e){s.audioBlob=null;s.audioBuffer=null;s.subtitleCues=[];render.disabled=true;msg(e?.message||'No se pudo crear la narración fragmentada.',true)}finally{try{await decodeContext?.close()}catch{}tts.disabled=false;test.disabled=false;voice.disabled=false;script.disabled=false;tts.textContent=originalLabel}}function captions(total){if(Array.isArray(s.subtitleCues)&&s.subtitleCues.length)return s.subtitleCues.map(c=>({start:Math.max(0,Math.min(total,(Number(c.start)||0)+captionOffset)),end:Math.max(0,Math.min(total,(Number(c.end)||total)+captionOffset)),text:String(c.text||'').trim()})).filter(c=>c.text&&c.end>c.start);if(s.scenes.length){return s.scenes.map(sc=>({start:Math.max(0,Number(sc.start)||0),end:Math.min(total,Number(sc.end)||total),text:String(sc.subtitle||sc.narration||'').trim()})).filter(c=>c.text&&c.end>c.start)}const words=script.value.trim().split(/\s+/).filter(Boolean),chunks=[];let part=[];for(const word of words){part.push(word);if(part.length>=6||part.join(' ').length>40){chunks.push(part.join(' '));part=[]}}if(part.length)chunks.push(part.join(' '));const count=chunks.reduce((n,x)=>n+x.split(/\s+/).length,0)||1;let cursor=0;return chunks.map(text=>{const start=cursor;cursor+=total*text.split(/\s+/).length/count;return{start,end:cursor,text}})}
function wrap(ctx,text,max){const lines=[];let line='';for(const w of text.split(' ')){const test=line?line+' '+w:w;if(ctx.measureText(test).width>max&&line){lines.push(line);line=w}else line=test}if(line)lines.push(line);return lines}
function distributedPhotoIndex(shotIndex,shotCount,photoCount){if(photoCount<=0)return -1;if(shotCount<=1)return 0;return Math.round(shotIndex*(photoCount-1)/(shotCount-1))}
function scenePhotoIndex(index){return Math.min(s.photos.length-1,Math.max(0,Math.round(index*(s.photos.length-1)/Math.max(1,s.scenes.length-1))))}
function drawSceneImage(ctx,w,h,index,progress,alpha=1,offsetX=0,photoOverride=null,motionOverride=null){
 const photoIndex=Number.isInteger(photoOverride)?photoOverride:scenePhotoIndex(index),p=s.photos[photoIndex];if(!p?.img?.naturalWidth)return;
 const im=p.img,scale=Math.max(w/im.naturalWidth,h/im.naturalHeight),sw=w/scale,sh=h/scale;
 const scene=s.scenes[index]||{},motion=motionOverride||scene.motion||'zoom-in',q=Math.max(0,Math.min(1,progress));
 let zoom=1.035,cx=.5,cy=.5;
 if(motion==='zoom-in')zoom=1+q*.085;
 else if(motion==='zoom-out')zoom=1.085-q*.085;
 else if(motion==='pan-left'){zoom=1.09;cx=.44+q*.12}
 else if(motion==='pan-right'){zoom=1.09;cx=.56-q*.12}
 else if(motion==='static')zoom=1.015;
 const cw=sw/zoom,ch=sh/zoom,sx=Math.max(0,Math.min(im.naturalWidth-cw,(im.naturalWidth-cw)*cx)),sy=Math.max(0,Math.min(im.naturalHeight-ch,(im.naturalHeight-ch)*cy));
 ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(im,sx,sy,cw,ch,offsetX,0,w,h);ctx.restore();
}
function drawTransitionFrame(ctx,w,h,t,total){
 const shots=s.visualShots.length?s.visualShots:s.scenes;
 if(!shots.length){drawSceneImage(ctx,w,h,0,total?Math.min(1,t/total):0);return}
 let index=shots.findIndex((x,i)=>t>=Number(x.start||0)&&(i===shots.length-1||t<Number(shots[i+1].start||total)));
 if(index<0)index=t<Number(shots[0].start||0)?0:shots.length-1;
 const current=shots[index],sceneIndex=Number.isInteger(current.sceneIndex)?current.sceneIndex:index,photoIndex=Number.isInteger(current.photoIndex)?current.photoIndex:null,start=Number(current.start)||0,end=Math.max(start+.01,Number(current.end)||total),progress=Math.max(0,Math.min(1,(t-start)/(end-start)));
 const sourceScene=s.scenes[sceneIndex]||{},transition=current.transition||sourceScene.transition||'fade',duration=Math.min(Math.max(0,Number(current.transitionDuration??sourceScene.transitionDuration)||.6),(end-start)*.48),elapsed=t-start,motion=current.motion||sourceScene.motion||'zoom-in';
 if(index>0&&transition!=='cut'&&duration>0&&elapsed<duration){
  const p=Math.max(0,Math.min(1,elapsed/duration)),previous=shots[index-1],previousScene=Number.isInteger(previous.sceneIndex)?previous.sceneIndex:index-1,previousPhoto=Number.isInteger(previous.photoIndex)?previous.photoIndex:null,prevStart=Number(previous.start)||0,prevEnd=Math.max(prevStart+.01,Number(previous.end)||start),prevProgress=Math.max(0,Math.min(1,(prevEnd-prevStart-duration*.15)/(prevEnd-prevStart)));
  drawSceneImage(ctx,w,h,previousScene,prevProgress,1,0,previousPhoto,previous.motion);
  if(transition==='slide'){ctx.save();ctx.beginPath();ctx.rect(w*(1-p),0,w*p,h);ctx.clip();drawSceneImage(ctx,w,h,sceneIndex,progress,1,0,photoIndex,motion);ctx.restore();ctx.save();ctx.beginPath();ctx.rect(0,0,w*(1-p),h);ctx.clip();drawSceneImage(ctx,w,h,previousScene,prevProgress,1,0,previousPhoto,previous.motion);ctx.restore()}
  else if(transition==='wipe'){ctx.save();ctx.beginPath();ctx.rect(0,0,w*p,h);ctx.clip();drawSceneImage(ctx,w,h,sceneIndex,progress,1,0,photoIndex,motion);ctx.restore()}
  else drawSceneImage(ctx,w,h,sceneIndex,progress,p,0,photoIndex,motion);
 }else drawSceneImage(ctx,w,h,sceneIndex,progress,1,0,photoIndex,motion);
}
function frame(ctx,w,h,t,dur,caps,showWatermark){
 drawTransitionFrame(ctx,w,h,t,dur);
 const g=ctx.createLinearGradient(0,h*.6,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(0,0,0,.8)');ctx.fillStyle=g;ctx.fillRect(0,h*.6,w,h*.4);
 if(showWatermark){ctx.save();ctx.fillStyle='#ffe34b';ctx.font='900 '+Math.round(w*.035)+'px Archivo,Arial';ctx.fillText('MERCADOLINKS',w*.06,h*.07);ctx.restore()}
 const c=caps.find(x=>t>=x.start&&t<x.end);if(c?.text){const size=w*.045;ctx.font='800 '+size+'px Archivo,Arial';const maxText=w*.86,lines=wrap(ctx,c.text,maxText),lh=size*1.22,pad=size*.42,bw=Math.min(maxText,Math.max(...lines.map(x=>ctx.measureText(x).width))+pad*2),bh=lines.length*lh+pad*2;const align=captionAlign.value;let x=captionX*w-bw/2;let y=captionY*h-bh/2;x=Math.max(8,Math.min(w-bw-8,x));y=Math.max(8,Math.min(h-bh-8,y));ctx.fillStyle='rgba(0,0,0,.82)';ctx.beginPath();ctx.roundRect(x,y,bw,bh,12);ctx.fill();ctx.fillStyle='#fff';ctx.textAlign=align==='left'?'left':align==='right'?'right':'center';lines.forEach((line,i)=>ctx.fillText(line,align==='left'?x+pad:align==='right'?x+bw-pad:x+bw/2,y+pad+lh*(i+.5)));ctx.textAlign='left'}
}
function drawTransitionPreview(time){
 const total=s.audioBuffer?.duration||Math.max(1,...s.scenes.map(x=>Number(x.end)||0),30),t=Math.max(0,Math.min(total,time||0));
 if(transitionPreviewCtx){transitionPreviewCtx.clearRect(0,0,360,640);frame(transitionPreviewCtx,360,640,t,total,captions(total),watermark.checked)}
 transitionSeek.value=String(Math.round(t/total*1000));transitionTime.textContent=t.toFixed(1)+' s / '+total.toFixed(1)+' s';
}
function playTransitionPreview(){
 if(!s.photos.length||!s.scenes.length)return msg('Cargá imágenes y generá el guion antes de previsualizar.',true);
 cancelAnimationFrame(previewRaf);previewBaseTime=Number(transitionSeek.value)/1000*(s.audioBuffer?.duration||Math.max(1,...s.scenes.map(x=>Number(x.end)||0),30));previewStartedAt=performance.now();
 const tick=now=>{const total=s.audioBuffer?.duration||Math.max(1,...s.scenes.map(x=>Number(x.end)||0),30),t=Math.min(total,previewBaseTime+(now-previewStartedAt)/1000);drawTransitionPreview(t);if(t<total)previewRaf=requestAnimationFrame(tick);else{previewRaf=0;transitionPlay.textContent='▶ Reproducir vista previa'}};
 transitionPlay.textContent='Ⅱ Pausar vista previa';previewRaf=requestAnimationFrame(tick);
 transitionPlay.onclick=()=>{if(previewRaf){cancelAnimationFrame(previewRaf);previewRaf=0;transitionPlay.textContent='▶ Reproducir vista previa'}else playTransitionPreview()};
}
transitionSeek.oninput=()=>{cancelAnimationFrame(previewRaf);previewRaf=0;transitionPlay.textContent='▶ Reproducir vista previa';drawTransitionPreview(Number(transitionSeek.value)/1000*(s.audioBuffer?.duration||Math.max(1,...s.scenes.map(x=>Number(x.end)||0),30)))};
async function createVideo(){if(!s.photos.length||!s.audioBuffer)return msg('Necesitás fotos y una narración generada.',true);if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return msg('Tu navegador no admite grabación de video desde el lienzo.',true);render.disabled=true;render.textContent='Renderizando…';msg('Renderizando con el audio como reloj maestro. Mantené esta pantalla abierta.');let ac,raf,stream,rec;try{await Promise.all(s.photos.map(p=>p.img.decode?p.img.decode():new Promise((resolve,reject)=>{if(p.img.complete&&p.img.naturalWidth)return resolve();p.img.onload=resolve;p.img.onerror=reject})));const dims=ratio.value==='1:1'?[1080,1080]:ratio.value==='16:9'?[1280,720]:[720,1280],c=document.createElement('canvas');c.width=dims[0];c.height=dims[1];const cx=c.getContext('2d');stream=c.captureStream(30);ac=new(window.AudioContext||window.webkitAudioContext)();await ac.resume();const buf=await ac.decodeAudioData(await s.audioBlob.arrayBuffer()),src=ac.createBufferSource(),dest=ac.createMediaStreamDestination();src.buffer=buf;src.playbackRate.value=1;src.connect(ac.destination);src.connect(dest);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));const mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:4500000}:undefined);const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};const total=buf.duration,caps=captions(total);const done=new Promise((resolve,reject)=>{rec.onstop=()=>resolve(new Blob(chunks,{type:rec.mimeType||'video/mp4'}));rec.onerror=e=>reject(e.error||Error('Falló la grabación del video.'))});rec.start(250);const synchronizedStart=ac.currentTime;const drawSync=()=>{const t=Math.max(0,Math.min(total,ac.currentTime-synchronizedStart));frame(cx,dims[0],dims[1],t,total,caps,watermark.checked);if(t<total)raf=requestAnimationFrame(drawSync);else frame(cx,dims[0],dims[1],total,total,caps,watermark.checked)};drawSync();await new Promise(resolve=>{src.onended=resolve;src.start(synchronizedStart)});if(raf)cancelAnimationFrame(raf);frame(cx,dims[0],dims[1],total,total,caps,watermark.checked);await new Promise(resolve=>setTimeout(resolve,180));if(rec.state!=='inactive')rec.stop();const blob=await done;stream.getTracks().forEach(t=>t.stop());stream=null;await ac.close();ac=null;s.videoBlob=blob;s.url=URL.createObjectURL(blob);player.src=s.url;result.hidden=false;await persistProject(false);const ext=blob.type.includes('mp4')?'mp4':'webm';download.href=s.url;download.download='mercadolinks-video.'+ext;download.textContent='Descargar video ('+ext.toUpperCase()+')';msg('Video generado. Audio, cambios de imagen y subtítulos comparten la misma línea de tiempo. Revisá la reproducción antes de publicarlo.')}catch(e){if(raf)cancelAnimationFrame(raf);if(rec&&rec.state!=='inactive')try{rec.stop()}catch{};stream?.getTracks().forEach(t=>t.stop());try{await ac?.close()}catch{}msg(e.message||'No se pudo crear el video.',true)}finally{render.disabled=!s.photos.length||!s.audioBuffer;render.textContent='Crear video'}}
 root.addEventListener('input',queueProjectSave);root.addEventListener('change',queueProjectSave);root.addEventListener('pointerup',queueProjectSave);root.addEventListener('click',event=>{if(event.target.closest('.ml-video-scene'))queueProjectSave()});
restoreProject();
};
})();