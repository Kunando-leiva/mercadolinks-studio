'use strict';
const key='mercadolinks-v1', categories=['Tecnología','Electrodomésticos','Gaming','Herramientas y jardín','Zapatillas y moda','Hogar y decoración','Belleza y bienestar','Mascotas','Fiestas','Ofertas'];
let db={products:[],lists:categories.map(name=>({id:crypto.randomUUID(),name,url:''})),posts:[],radar:[]};let hasLocalData=false;try{const saved=localStorage.getItem(key);if(saved){db=JSON.parse(saved);hasLocalData=true}}catch(e){console.warn('[MercadoLinks] No se pudo leer localStorage; se intentará recuperar el respaldo IndexedDB.',e)}
db.brand=db.brand||{fontFamily:'Archivo',headlineFont:'Archivo Black'};db.brand.fontFamily='Archivo';db.brand.headlineFont='Archivo Black';
const main=document.querySelector('#main'),nav=document.querySelector('#nav');let page='Inicio';let geminiKey='';let geminiModel='gemini-2.5-flash';let aiProvider='gemini';let ollamaModel='llama3.2:3b';try{aiProvider=localStorage.getItem('ml-ai-provider')||'gemini';ollamaModel=localStorage.getItem('ml-ollama-model')||'llama3.2:3b'}catch{}function aiReady(){return aiProvider==='ollama'||!!geminiKey}async function ollama(parts,config={}){let res;try{res=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:ollamaModel,prompt:String(parts)+'\n\nRespondé exclusivamente con un objeto JSON válido, sin bloques de código ni explicaciones.',stream:false,format:config.format||'json',options:{temperature:config.temperature??0.8,num_predict:config.maxOutputTokens||1600}}),signal:AbortSignal.timeout(180000)})}catch(error){throw Error('No se pudo conectar con Ollama en esta PC. Revisá que Ollama esté abierto y que OLLAMA_ORIGINS permita https://mercadolinks-studio.vercel.app. Detalle: '+error.message)}if(!res.ok){let detail='';try{detail=(await res.json()).error||''}catch{}throw Error('Ollama HTTP '+res.status+(detail?' · '+detail:''))}const j=await res.json();window.__mlOllamaUsage={model:j.model,total_duration:j.total_duration,load_duration:j.load_duration,prompt_eval_count:j.prompt_eval_count,eval_count:j.eval_count};try{return JSON.parse(j.response||'')}catch{throw Error('Ollama respondió, pero no devolvió JSON válido. Probá nuevamente o revisá el prompt.')}}async function gemini(parts,config={}){if(aiProvider==='ollama')return ollama(parts,config);if(!geminiKey)throw Error('Configurá la clave de acceso de Studio en Ajustes');const res=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+geminiKey},body:JSON.stringify({contents:[{parts:[{text:parts}]}],generationConfig:{maxOutputTokens:config.maxOutputTokens||1600,temperature:config.temperature??0.8}}),signal:AbortSignal.timeout(90000)});if(!res.ok){let detail='';try{detail=(await res.json()).error||''}catch{}throw Error('IA HTTP '+res.status+(detail?' · '+detail:''))}const j=await res.json();window.__mlGeminiUsage=j.usageMetadata||null;return JSON.parse(j.candidates[0].content.parts.map(p=>p.text||'').join(''))}
window.__mlStudio={getKey:()=>geminiKey,isReady:()=>aiReady(),getProvider:()=>aiProvider,generate:(prompt,config={})=>gemini(prompt,config),getVideoBrandGuide:()=>videoBrandGuide,saveVideoDraft:(draft)=>{const p=db.posts.find(x=>x.id===draft.id);if(!p)return false;p.videoPrompt=draft.prompt;p.videoScript=draft.script;if(Array.isArray(draft.scenes))p.videoScenes=draft.scenes;save();return true},goToCalendar:()=>{page='Calendario';render();window.scrollTo(0,0)}};
function el(tag,text,parent){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(parent)parent.append(n);return n}
const STUDIO_DB='mercadolinks-studio-local',STUDIO_STORE='snapshots';let snapshotWarningShown=false;
function openStudioDb(){return new Promise((resolve,reject)=>{if(!('indexedDB'in window)){reject(Error('IndexedDB no está disponible'));return}const req=indexedDB.open(STUDIO_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STUDIO_STORE))req.result.createObjectStore(STUDIO_STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('No se pudo abrir la base local'))})}
async function writeSnapshot(value){const local=await openStudioDb();return new Promise((resolve,reject)=>{const tx=local.transaction(STUDIO_STORE,'readwrite');tx.objectStore(STUDIO_STORE).put(value,'current');tx.oncomplete=()=>{local.close();resolve(true)};tx.onerror=()=>{local.close();reject(tx.error||Error('No se pudo guardar el respaldo local'))};tx.onabort=()=>{local.close();reject(tx.error||Error('Se canceló el respaldo local'))}})}
async function readSnapshot(){try{const local=await openStudioDb();const value=await new Promise((resolve,reject)=>{const tx=local.transaction(STUDIO_STORE,'readonly'),req=tx.objectStore(STUDIO_STORE).get('current');req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)});local.close();if(!value)return null;const restored=JSON.parse(value);if(!restored||!Array.isArray(restored.products)||!Array.isArray(restored.lists)||!Array.isArray(restored.posts)||!Array.isArray(restored.radar))return null;return restored}catch(error){console.warn('[MercadoLinks] No se pudo recuperar IndexedDB:',error);return null}}
function save(){const snapshot=JSON.stringify(db);let localSaved=true;try{localStorage.setItem(key,snapshot)}catch(error){localSaved=false;console.warn('[MercadoLinks] localStorage no disponible; se usará IndexedDB:',error)}writeSnapshot(snapshot).catch(error=>{console.error('[MercadoLinks] Falló el respaldo IndexedDB:',error);if(!localSaved&&!snapshotWarningShown){snapshotWarningShown=true;alert('No se pudo guardar en el almacenamiento local. Exportá un respaldo antes de continuar.')}});return true}
function btn(parent,label,fn,cls=''){const b=el('button',label,parent);b.type='button';b.className=cls;b.onclick=fn;return b}
function link(parent,url,label){try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol))return;const a=el('a',label,parent);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer'}catch{}}
function remove(collection,id){if(confirm('¿Eliminar este registro?')){db[collection]=db[collection].filter(x=>x.id!==id);save();render()}}
function form(fields,submit){const f=el('form',null,main);for(const [name,label,type,opts] of fields){const l=el('label',label,f);const i=el(type==='select'?'select':type==='textarea'?'textarea':'input',null,l);i.name=name;if(type==='select'){for(const v of opts){const o=el('option',v,i);o.value=v}}else if(type!=='textarea')i.type=type;if(name==='name'||name==='title'||name==='text')i.required=true;if(type==='number'){i.min='0';i.step='0.01'}}const b=el('button','Guardar',f);b.type='submit';f.onsubmit=e=>{e.preventDefault();submit(Object.fromEntries(new FormData(f)));save();render()};return f}
function add(c,x){db[c].push({...x,id:crypto.randomUUID(),created:new Date().toISOString()})}
function copy(t){navigator.clipboard.writeText(t).then(()=>alert('Copiado')).catch(()=>alert('No se pudo copiar'))}
const mlImageDB={db:null,open(){return new Promise((resolve,reject)=>{const q=indexedDB.open('mercadolinks-image-workbench',1);q.onupgradeneeded=()=>q.result.createObjectStore('assets');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})},async put(key,blob){const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction('assets','readwrite');tx.objectStore('assets').put(blob,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})},async get(key){const db=await this.open();return new Promise((resolve,reject)=>{const q=db.transaction('assets').objectStore('assets').get(key);q.onsuccess=()=>resolve(q.result||null);q.onerror=()=>reject(q.error)})}};

const videoBrandGuide='IDENTIDAD VISUAL OBLIGATORIA MERCADOLINKS: ilustración publicitaria estilo cómic, vertical 9:16. Mantener SIEMPRE el personaje masculino oficial de referencia MercadoLinks, exactamente el mismo rostro e identidad en todas las escenas: hombre con pelo oscuro peinado hacia arriba, barba corta con algunas canas concentradas principalmente en la pera y cadenita fina con una piedrita negra. No cambiar edad aparente, rostro, peinado, barba, accesorio, proporciones ni estilo. Paleta amarilla y negra, recursos gráficos de marca integrados naturalmente en la ilustración, sin marcos ni placas de texto. La dirección de arte debe conservar continuidad entre las cinco imágenes. Tipografía de marca para incorporar DESPUÉS en el editor: titulares Archivo Black y textos secundarios Archivo; NO renderizar tipografía ahora. NO INCLUIR TEXTO, LETRAS, NÚMEROS, PALABRAS, MARCAS DE AGUA NI PRECIOS DENTRO DE LA ILUSTRACIÓN. NO dejar espacios vacíos para textos. NO agregar recuadros, cajas, placas, banners, globos, cintillos, carteles, marcos ni áreas reservadas para titulares, bajadas o CTA. La ilustración debe quedar completa y natural de borde a borde. Composición y fondo variables según el producto y la acción de cada escena. Mostrar solo características visuales verificables del producto, no inventar funciones ni accesorios.';

function ensureVideoSceneBrand(post){
 if(!Array.isArray(post.videoScenes))return;
 const roles=['Apertura: presentar visualmente el tema y al personaje oficial junto a una selección representativa del producto o categoría.','Detalle: acercamiento a un producto o detalle visible y verificable, con el personaje integrado en la composición.','Contexto: mostrar una situación cotidiana plausible relacionada con el tema, sin inventar funciones ni resultados.','Selección: composición dinámica con otro encuadre o variedad visual pertinente al tema, manteniendo coherencia de campaña.','Cierre: composición protagonista y memorable con el personaje y el tema, con la ilustración completa y equilibrada de borde a borde.'];
 post.videoScenes=post.videoScenes.map((sc,i)=>{
  const narration=String(sc.narration||'').trim();
  const prompt=String(sc.imagePrompt||'');
  const texts=[['DESCUBRÍ OPCIONES','Explorá alternativas de '+String(post.title||'esta categoría'),'Conocé la selección'],['MIRÁ LOS DETALLES','Revisá qué ofrece cada producto','Conocé sus características'],['PENSÁ QUÉ NECESITÁS','Elegí según tu uso cotidiano','Encontrá lo que te sirve'],['COMPARÁ ANTES DE ELEGIR','Prestá atención a cada característica','Revisá tus opciones'],['ELEGÍ CON TRANQUILIDAD','Consultá la información actualizada','Mirá la selección']][i]||['DESCUBRÍ','Explorá las opciones','Conocé más'];
  return {...sc,imagePrompt:(prompt.includes('IDENTIDAD VISUAL OBLIGATORIA MERCADOLINKS')||prompt.includes('FORMATO:'))?prompt:videoBrandGuide+' ESCENA '+(i+1)+' · '+String(sc.start??i*6)+'–'+String(sc.end??(i+1)*6)+' segundos. TEMA / PRODUCTO: '+String(post.title||'Selección MercadoLinks')+'. CAMPAÑA: '+String(post.campaign||'Contenido MercadoLinks')+'. ETAPA: '+String(post.phase||'Contenido habitual')+'. NARRACIÓN QUE ESTA IMAGEN DEBE REPRESENTAR: “'+narration+'”. '+roles[i]+' La composición debe ilustrar literalmente la idea de esta narración; si el tema es una categoría amplia, mostrar una selección visual coherente de esa categoría sin inventar modelos, especificaciones ni prestaciones. No repetir la misma composición en todas las escenas. Formato vertical 9:16.',headline:sc.headline||texts[0],supportingText:sc.supportingText||texts[1],ctaText:sc.ctaText||texts[2],subtitle:sc.subtitle||narration.split(/\s+/).slice(0,7).join(' ')};
 });
 post.videoScript=post.videoScenes.map(sc=>String(sc.narration||'').trim()).filter(Boolean).join(' ');
}
db.posts.forEach(ensureVideoSceneBrand);

const themeKey='mercadolinks-theme';const media=matchMedia('(prefers-color-scheme: dark)');let theme='auto';try{theme=localStorage.getItem(themeKey)||'auto'}catch{}if(!['auto','light','dark'].includes(theme))theme='auto';function applyTheme(){document.documentElement.dataset.theme=theme==='auto'?(media.matches?'dark':'light'):theme}applyTheme();media.addEventListener('change',applyTheme);

function renderImageEditor(){
 const root=el('div',null,main);root.className='ml-editor-shell';
 const panel=el('section',null,root);panel.className='ml-editor-preview-panel';
 const top=el('div',null,panel);top.className='ml-editor-topbar';
 btn(top,'‹ Volver',()=>{persistSceneState();if(sceneContext)window.__mlImageScene=null;page=sceneContext?'Calendario':'Inicio';render()},'ml-back-button');
 const input=el('input',null,top);input.type='file';input.accept='image/jpeg,image/png,image/webp,image/gif';input.hidden=true;
 const upload=btn(top,'＋ Imagen',()=>input.click(),'ml-upload-button');
 const dock=el('div',null,panel);dock.className='ml-preview-dock';
 const stage=el('div',null,dock);stage.className='ml-editor-stage';
 const photo=el('img',null,stage);photo.className='ml-editor-photo';photo.alt='Imagen del diseño';photo.hidden=true;photo.style.cssText='position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important;display:block!important;z-index:0!important;background:#171717';
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;canvas.className='ml-editor-canvas';canvas.style.cssText='position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;background:transparent!important;z-index:1!important;pointer-events:auto!important';stage.append(canvas);
 stage.style.cssText='position:relative!important;display:block!important;overflow:hidden!important;flex:none!important;background:#171717!important;isolation:isolate';
 const ctx=canvas.getContext('2d');
 const hint=el('div','Cargá una imagen para comenzar',dock);hint.className='ml-editor-empty';
 const menu=btn(panel,'☰ Herramientas',()=>root.classList.toggle('menu-open'),'ml-menu-toggle');
 const tools=el('aside',null,root);tools.className='ml-editor-controls';
 const head=el('div',null,tools);head.className='ml-tools-head';el('strong','Editar diseño',head);btn(head,'✕',()=>root.classList.remove('menu-open'),'ml-close-menu');
 const sceneContext=window.__mlImageScene||null;const scenePost=sceneContext?db.posts.find(p=>p.id===sceneContext.postId):null;const sceneData=scenePost?.videoScenes?.[sceneContext.sceneIndex]||null;
 const sceneCopyBox=sceneData?el('section',null,tools):null;if(sceneCopyBox){sceneCopyBox.className='ml-scene-copy-tools';el('strong','TEXTOS DE ESTA ESCENA',sceneCopyBox);[['TITULAR',sceneData.headline],['BAJADA',sceneData.supportingText],['CTA',sceneData.ctaText]].forEach(([label,value])=>{const p=el('p',label+': '+(value||''),sceneCopyBox);p.className='ml-scene-copy-item';btn(sceneCopyBox,'Copiar '+label.toLowerCase(),()=>copy(state.layers[['TITULAR','BAJADA','CTA'].indexOf(label)]?.text||value||''),'ml-scene-copy-button')})}const layersBox=el('div',null,tools);layersBox.className='ml-layer-list';
 const editorTools=el('div',null,tools);
 const actions=el('div',null,panel);actions.className='ml-editor-actions';
 const state={img:null,url:null,layers:[],selected:0,drag:false,last:null,pointers:new Map(),pinch:null};
 const defaults=[
 {name:'Titular',text:'¿Buscás ideas de tecnología?',x:.5,y:.12,size:82,font:'Bangers',color:'#ffe34b',align:'center',bg:false,bgColor:'#171717',outline:true,outlineColor:'#171717',outlineWidth:8,shadow:true,shadowColor:'#171717',shadowX:6,shadowY:7,italic:false},
 {name:'Bajada',text:'Compará opciones antes de comprar.',x:.5,y:.25,size:44,font:'Archivo',color:'#171717',align:'center',bg:false,bgColor:'#ffe34b',outline:false,outlineColor:'#171717',outlineWidth:4,shadow:false,shadowColor:'#171717',shadowX:0,shadowY:0,italic:false},
 {name:'CTA',text:'Mirá la selección',x:.5,y:.88,size:48,font:'Bangers',color:'#ffe34b',align:'center',bg:true,bgColor:'#171717',outline:true,outlineColor:'#171717',outlineWidth:5,shadow:true,shadowColor:'#171717',shadowX:4,shadowY:5,italic:false}
 ];
 if(sceneData){state.layers=[{...defaults[0],text:sceneData.headline||'',name:'Titular'},{...defaults[1],text:sceneData.supportingText||'',name:'Bajada'},{...defaults[2],text:sceneData.ctaText||'',name:'CTA'}];if(Array.isArray(sceneData.imageLayers))state.layers=sceneData.imageLayers.map((x,i)=>({...x,name:x.name||(['Titular','Bajada','CTA'][i]||'Texto nuevo')}))}
 function fitStage(){
  const viewportW=Math.max(document.documentElement.clientWidth,window.innerWidth||0);
  const viewportH=Math.max(document.documentElement.clientHeight,window.innerHeight||0);
  const visualW=window.visualViewport?.width||viewportW;
  const visualH=window.visualViewport?.height||viewportH;
  /* Reservar únicamente las barras superior e inferior; no usar el ancho del dock,
     que en Safari iOS puede devolver una medida transitoria demasiado pequeña. */
  const maxW=Math.max(240,Math.min(visualW-36,500));
  const maxH=Math.max(400,visualH-145);
  const ratio=9/16;
  let w=Math.min(maxW,maxH*ratio),h=w/ratio;
  stage.style.setProperty('width',Math.round(w)+'px','important');
  stage.style.setProperty('height',Math.round(h)+'px','important');
 }
 let imageEditorResizeFrame=0;
 function refitImageEditor(){
  cancelAnimationFrame(imageEditorResizeFrame);
  imageEditorResizeFrame=requestAnimationFrame(()=>requestAnimationFrame(fitStage));
 }
 window.addEventListener('resize',refitImageEditor,{passive:true});
 window.addEventListener('orientationchange',refitImageEditor,{passive:true});
 if(window.visualViewport)window.visualViewport.addEventListener('resize',refitImageEditor,{passive:true});
 function draw(showSelection=true){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  /* La fotografía se muestra en el elemento IMG; el canvas queda reservado para las capas de texto. */
  state.layers.forEach((l,i)=>{
   ctx.save();
   ctx.font=(l.italic?'italic ':'')+(l.font==='Archivo Black'?'900 ':'600 ')+l.size+'px "'+l.font+'", Impact, "Arial Black", sans-serif';
   ctx.lineJoin='round';ctx.miterLimit=2;ctx.shadowColor=l.shadow?(l.shadowColor||'#171717'):'transparent';
   ctx.shadowOffsetX=Number(l.shadowX||0);ctx.shadowOffsetY=Number(l.shadowY||0);
   ctx.textAlign=l.align;ctx.textBaseline='top';
   const max=canvas.width*.86,words=(l.text||'').split(/\s+/),lines=[];let line='';
   for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>max&&line){lines.push(line);line=word}else line=test}
   if(line)lines.push(line);
   const lh=l.size*1.16,pad=l.bg?16:0;
   const width=Math.min(max,Math.max(1,...lines.map(t=>ctx.measureText(t).width)))+pad*2;
   const height=lines.length*lh+pad*2,x=l.x*canvas.width,y=l.y*canvas.height;
   const left=x-(l.align==='left'?0:l.align==='right'?width:width/2);
   if(l.bg){ctx.globalAlpha=Number(l.opacity??.86);ctx.fillStyle=l.bgColor;ctx.beginPath();ctx.roundRect(left,y,width,height,14);ctx.fill();ctx.globalAlpha=1}
   ctx.fillStyle=l.color;
   lines.forEach((t,j)=>{const tx=l.align==='left'?left+pad:l.align==='right'?left+width-pad:x,ty=y+pad+j*lh;if(l.outline){ctx.lineWidth=Number(l.outlineWidth||5);ctx.strokeStyle=l.outlineColor||'#171717';ctx.strokeText(t,tx,ty)}ctx.fillText(t,tx,ty)});
   ctx.shadowColor='transparent';ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;
   if(showSelection&&i===state.selected){ctx.strokeStyle='#1685ff';ctx.lineWidth=5;ctx.setLineDash([12,8]);ctx.strokeRect(left-8,y-8,width+16,height+16)}
   ctx.restore();
  });
 }
 function field(group,label,type,value,change,options){
  const lab=el('label',label,group);let inputEl;
  if(type==='select'){inputEl=el('select',null,lab);options.forEach(([v,t])=>{const o=el('option',t,inputEl);o.value=v})}
  else if(type==='textarea')inputEl=el('textarea',null,lab);
  else{inputEl=el('input',null,lab);inputEl.type=type}
  inputEl.value=value;inputEl.oninput=()=>{change(type==='range'?Number(inputEl.value):inputEl.value);draw();persistSceneState()};
  return inputEl;
 }
 function group(title,open=false){const d=el('details',null,editorTools);d.className='ml-control-group';d.open=open;el('summary',title,d);return d}
 function controls(){
  editorTools.replaceChildren();const l=state.layers[state.selected];
  if(!l){el('p','Seleccioná una capa o agregá una nueva.',editorTools);return}
  let g=group('Texto',true);field(g,'Contenido','textarea',l.text,v=>l.text=v);
  g=group('Tipografía');field(g,'Fuente','select',l.font,v=>{l.font=v;document.fonts.load('600 48px '+v).then(draw)},[['Bangers','MercadoLinks Cómic'],['Archivo Black','Archivo Black'],['Archivo','Archivo']]);
  const italic=el('label','Texto inclinado',g),ic=el('input',null,italic);ic.type='checkbox';ic.checked=!!l.italic;ic.onchange=()=>{l.italic=ic.checked;draw()};
  g=group('Colores y efectos');field(g,'Color del texto','color',l.color,v=>l.color=v);
  field(g,'Color del contorno','color',l.outlineColor||'#171717',v=>l.outlineColor=v);
  function check(label,key){const lab=el('label',label,g),c=el('input',null,lab);c.type='checkbox';c.checked=!!l[key];c.onchange=()=>{l[key]=c.checked;draw()}}
  check('Contorno del texto','outline');field(g,'Grosor del contorno','range',l.outlineWidth||5,v=>l.outlineWidth=v).setAttribute('max','24');
  check('Sombra','shadow');field(g,'Color de sombra','color',l.shadowColor||'#171717',v=>l.shadowColor=v);
  field(g,'Sombra horizontal','range',l.shadowX||0,v=>l.shadowX=v).setAttribute('max','24');field(g,'Sombra vertical','range',l.shadowY||0,v=>l.shadowY=v).setAttribute('max','24');
  check('Fondo detrás del texto','bg');field(g,'Color del fondo','color',l.bgColor||'#171717',v=>l.bgColor=v);
  field(g,'Opacidad del fondo','range',l.opacity??.86,v=>l.opacity=v).setAttribute('max','1');
  g=group('Tamaño y posición');const sz=field(g,'Tamaño','range',l.size,v=>l.size=v);sz.min=16;sz.max=240;sz.step=2;
  field(g,'Alineación','select',l.align,v=>l.align=v,[['left','Izquierda'],['center','Centro'],['right','Derecha']]);
  const x=field(g,'Posición horizontal','range',Math.round(l.x*100),v=>l.x=v/100);x.min=0;x.max=100;
  const y=field(g,'Posición vertical','range',Math.round(l.y*100),v=>l.y=v/100);y.min=0;y.max=100;
  btn(editorTools,'Eliminar capa',()=>{state.layers.splice(state.selected,1);state.selected=Math.max(0,state.selected-1);refresh()},'danger');
 }
 function persistSceneState(){if(!sceneData||!scenePost)return;const named=state.layers.filter(x=>['Titular','Bajada','CTA'].includes(x.name));sceneData.headline=named.find(x=>x.name==='Titular')?.text||'';sceneData.supportingText=named.find(x=>x.name==='Bajada')?.text||'';sceneData.ctaText=named.find(x=>x.name==='CTA')?.text||'';sceneData.imageLayers=state.layers.map(x=>({...x}));save()}
 function refresh(){
  layersBox.replaceChildren();
  state.layers.forEach((l,i)=>{const row=el('div',null,layersBox);row.className='ml-layer-row';btn(row,(i===state.selected?'● ':'')+(l.name||'Texto')+' · '+(l.text||'').slice(0,22),()=>{state.selected=i;refresh()},i===state.selected?'active':'muted');btn(row,'×',()=>{state.layers.splice(i,1);state.selected=state.layers.length?Math.min(i,state.layers.length-1):-1;refresh()},'ml-layer-delete')});
  controls();draw();persistSceneState();
 }
 function addActions(label,fn,cls){btn(actions,label,fn,cls)}
 addActions('Plantilla MercadoLinks',()=>{state.layers=defaults.map(x=>({...x,opacity:.86}));state.selected=0;refresh()});
 addActions('Agregar texto',()=>{state.layers.push({name:'Texto nuevo',text:'Escribí tu texto',x:.5,y:.45,size:54,font:'Bangers',color:'#ffe34b',align:'center',bg:false,bgColor:'#171717',opacity:.86,outline:true,outlineColor:'#171717',outlineWidth:5,shadow:true,shadowColor:'#171717',shadowX:4,shadowY:4,italic:false});state.selected=state.layers.length-1;refresh()});
 addActions('Limpiar textos',()=>{state.layers=[];state.selected=0;refresh()},'muted');
 addActions('Exportar PNG',()=>{
  if(!state.img){alert('Primero cargá una imagen.');return}
  const outCanvas=document.createElement('canvas');outCanvas.width=canvas.width;outCanvas.height=canvas.height;
  const out=outCanvas.getContext('2d');
  /* Componer la foto como se ve en la vista previa: fondo oscuro + imagen completa en 9:16. */
  out.fillStyle='#171717';out.fillRect(0,0,outCanvas.width,outCanvas.height);
  const iw=state.img.naturalWidth||state.img.width,ih=state.img.naturalHeight||state.img.height;
  const scale=Math.min(outCanvas.width/iw,outCanvas.height/ih);
  const dw=iw*scale,dh=ih*scale,dx=(outCanvas.width-dw)/2,dy=(outCanvas.height-dh)/2;
  out.drawImage(state.img,dx,dy,dw,dh);
  draw(false);
  out.drawImage(canvas,0,0);
  draw(true);
  outCanvas.toBlob(blob=>{if(!blob){alert('No se pudo exportar.');return}if(sceneData&&scenePost){mlImageDB.put(sceneContext.postId+'-'+sceneContext.sceneIndex+'-final',blob).then(()=>{sceneData.imageReady=true;sceneData.finalImageReady=true;save();alert('Diseño guardado en esta escena. También podés descargar el PNG.')}).catch(()=>alert('No se pudo guardar el diseño.'))}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='mercadolinks-escena-'+(sceneContext?sceneContext.sceneIndex+1:'imagen')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)},'image/png');
 });
 input.onchange=()=>{
  const file=input.files&&input.files[0];if(!file)return;
  if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)){alert('Para asegurar compatibilidad, usá una foto JPG, PNG o WebP.');input.value='';return}
  upload.textContent='Cargando…';
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
   if(state.url)URL.revokeObjectURL(state.url);
   state.url=url;state.img=img;photo.src=url;photo.hidden=false;photo.style.display='block';photo.style.visibility='visible';photo.style.opacity='1';stage.style.backgroundImage='none';hint.hidden=true;if(sceneData){mlImageDB.put(sceneContext.postId+'-'+sceneContext.sceneIndex+'-source',file).then(()=>{sceneData.imageReady=true;save()}).catch(()=>alert('No se pudo guardar la imagen de esta escena.'))}
   /* Mantener lienzo vertical 9:16; la foto se adapta dentro del IMG sin deformarse. */
   canvas.width=1080;canvas.height=1920;
   refitImageEditor();draw();upload.textContent='＋ Cambiar imagen';input.value='';
  };
  img.onerror=()=>{URL.revokeObjectURL(url);upload.textContent='＋ Imagen';input.value='';alert('Safari no pudo decodificar el archivo. Probá guardarlo como JPEG o PNG.')};
  img.src=url;
 };
 function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}}
 function distance(){const p=[...state.pointers.values()];return p.length<2?0:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)}
 function hitLayer(p){for(let i=state.layers.length-1;i>=0;i--){const l=state.layers[i],fs=Number(l.size)||48;ctx.save();ctx.font=(l.italic?'italic ':'')+(l.font==='Archivo Black'?'900 ':'600 ')+fs+'px \"'+l.font+'\", Impact, \"Arial Black\", sans-serif';const max=canvas.width*.86,words=(l.text||'').split(/\s+/),lines=[];let line='';for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>max&&line){lines.push(line);line=word}else line=test}if(line)lines.push(line);const pad=l.bg?16:0,width=Math.min(max,Math.max(1,...lines.map(t=>ctx.measureText(t).width)))+pad*2,height=lines.length*fs*1.16+pad*2,x=l.x*canvas.width,y=l.y*canvas.height,left=x-(l.align==='left'?0:l.align==='right'?width:width/2);ctx.restore();if(p.x>=left-30&&p.x<=left+width+30&&p.y>=y-30&&p.y<=y+height+30)return i}return -1}
 stage.style.pointerEvents='auto';canvas.style.pointerEvents='auto';canvas.style.touchAction='none';
 canvas.addEventListener('pointerdown',e=>{
  if(!state.layers.length||root.classList.contains('menu-open'))return;
  e.preventDefault();const p=point(e);state.pointers.set(e.pointerId,p);
  try{canvas.setPointerCapture(e.pointerId)}catch{}
  if(state.pointers.size===2){state.drag=false;if(state.selected>=0&&state.layers[state.selected])state.pinch={distance:Math.max(1,distance()),size:state.layers[state.selected].size};return}
  if(state.pointers.size>2)return;
  const hit=hitLayer(p);
  if(hit>=0){state.selected=hit;state.drag=true;state.last=p;refresh()}else{state.selected=-1;state.drag=false;state.last=null;refresh()}
 },{passive:false});
 canvas.addEventListener('pointermove',e=>{
  if(!state.pointers.has(e.pointerId))return;e.preventDefault();const p=point(e);state.pointers.set(e.pointerId,p);
  if(state.pointers.size>=2&&state.pinch){const l=state.layers[state.selected];if(!l)return;const factor=distance()/state.pinch.distance;l.size=Math.max(16,Math.min(300,Math.round(state.pinch.size*factor)));draw();return}
  if(!state.drag)return;const l=state.layers[state.selected];if(!l||!state.last)return;
  l.x=Math.max(.02,Math.min(.98,l.x+(p.x-state.last.x)/canvas.width));
  l.y=Math.max(.02,Math.min(.98,l.y+(p.y-state.last.y)/canvas.height));state.last=p;draw();
 },{passive:false});
 function release(e){state.pointers.delete(e.pointerId);if(state.pointers.size<2)state.pinch=null;if(!state.pointers.size){state.drag=false;state.last=null;persistSceneState()}}
 canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
 window.addEventListener('resize',fitStage,{passive:true});
 fitStage();refresh();document.fonts.load('600 48px Bangers').then(draw);if(sceneData){mlImageDB.get(sceneContext.postId+'-'+sceneContext.sceneIndex+'-source').then(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),img=new Image();img.onload=()=>{state.url=url;state.img=img;photo.src=url;photo.hidden=false;photo.style.display='block';photo.style.visibility='visible';photo.style.opacity='1';stage.style.backgroundImage='none';hint.hidden=true;const max=1800,ratio=img.naturalWidth/img.naturalHeight;canvas.width=ratio>=1?max:Math.max(1,Math.round(max*ratio));canvas.height=ratio>=1?Math.max(1,Math.round(max/ratio)):max;fitStage();draw();upload.textContent='＋ Cambiar imagen'};img.src=url}).catch(()=>{});if(Array.isArray(sceneData.imageLayers)){state.layers=sceneData.imageLayers.map(x=>({...x}));state.selected=Math.max(0,state.layers.length-1);refresh()}}
}

function render(){nav.replaceChildren();main.replaceChildren();nav.className=page==='Inicio'?'':'compact';const icons={'Inicio':'M3 10l9-7 9 7v11h-6v-7H9v7H3z','Productos':'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 5 9-5 M12 12v9','Listas':'M8 6h13 M8 12h13 M8 18h13 M3 6h1 M3 12h1 M3 18h1','Radar':'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0','Estudio':'M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h4a4 4 0 0 0 4-4c0-4-4-6-9-6z M7 9h.1 M11 6h.1 M16 8h.1','Plan semanal':'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18 M7 14h4 M7 17h8','Calendario':'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18','Publicaciones':'M22 2L9 15 M22 2l-7 20-6-7-7-6z','Estadísticas':'M3 3v18h18 M7 17v-5 M12 17V7 M17 17V4','Manual':'M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3z M12 6v16','Editor de imagen':'M4 4h16v16H4z M8 16l3-3 2 2 3-5','Editor de video':'M3 5h18v14H3z M10 9l5 3-5 3z','Ajustes':'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2.1 2.1 M16.3 16.3l2.1 2.1 M5.6 18.4l2.1-2.1 M16.3 7.7l2.1-2.1 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0'};for(const p of page==='Inicio'?Object.keys(icons):['Inicio',page]){const n=btn(nav,p,()=>{page=p;render();window.scrollTo(0,0)},p===page?'active':'');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',icons[p]);svg.append(path);n.prepend(svg);if(p===page)n.setAttribute('aria-current','page');}el('h2',page,main);
if(page==='Editor de imagen')renderImageEditor();
if(page==='Editor de video')window.renderVideoEditor?.();
if(page==='Inicio'||page==='Estadísticas'){const s=el('div',null,main);s.className='stats';for(const [label,n] of [['Productos',db.products.length],['Listas',db.lists.length],['Pendientes',db.posts.filter(p=>p.status==='Borrador').length],['Publicados (manual)',db.posts.filter(p=>p.status==='Publicado').length]]){const a=el('article',null,s);el('strong',n,a);el('small',label,a)}el('p','Los resultados de ventas y clics requieren datos externos. No se estiman automáticamente.',main)}
if(page==='Productos'){form([['name','Producto','text'],['category','Categoría','select',db.lists.map(x=>x.name)],['url','Enlace afiliado original','url'],['price','Precio observado (ARS, opcional)','number'],['notes','Notas','textarea']],x=>add('products',x));for(const x of db.products){const a=el('article',null,main);el('h3',x.name,a);el('p',x.category+' · '+(x.price?'ARS '+x.price:'Sin precio verificado'),a);el('small','Registrado: '+new Date(x.created).toLocaleDateString('es-AR'),a);el('p',x.notes,a);link(a,x.url,'Ver producto');btn(a,'Crear borrador',()=>{add('posts',{title:x.name,channel:'Instagram Stories',date:'',status:'Borrador',text:x.name+'\nConsultá el precio actualizado: '+x.url+'\nEnlace de afiliado.'});save();page='Publicaciones';render()});btn(a,'Eliminar',()=>remove('products',x.id),'danger')}}
if(page==='Listas'){form([['name','Nombre de lista','text'],['url','Enlace de lista','url']],x=>add('lists',x));for(const x of db.lists){const a=el('article',null,main);el('h3',x.name,a);link(a,x.url,'Abrir lista');const i=el('input',null,a);i.type='url';i.placeholder='Enlace de lista';i.value=x.url;btn(a,'Actualizar enlace',()=>{if(!i.checkValidity())return i.reportValidity();x.url=i.value;save();render()});btn(a,'Eliminar',()=>remove('lists',x.id),'danger')}}
if(page==='Radar'){el('p','Investigación manual: guardá oportunidades con fuente y fecha. No hay consulta automática de ventas.',main);link(main,'https://www.mercadolibre.com.ar/mas-vendidos','Consultar más vendidos');form([['name','Oportunidad','text'],['url','Fuente','url'],['notes','Evidencia y observaciones','textarea']],x=>add('radar',x));for(const x of db.radar){const a=el('article',null,main);el('h3',x.name,a);el('p',x.notes,a);el('small',new Date(x.created).toLocaleString('es-AR'),a);link(a,x.url,'Fuente');btn(a,'Eliminar',()=>remove('radar',x.id),'danger')}}
if(page==='Estudio'){el('p','Preparador de contenido por plantilla local. No utiliza IA generativa todavía.',main);form([['title','Título o producto','text'],['channel','Canal','select',['Instagram Stories','Instagram Reels','WhatsApp']],['date','Fecha y hora','datetime-local'],['text','Texto, guion, hashtags y enlace','textarea']],x=>add('posts',{...x,status:'Borrador'}))}
if(page==='Manual'){const sections=[['1. Ajustes','Elegí el tema e ingresá la clave de acceso de Studio (STUDIO_ACCESS_KEY). La API Key de Google se configura en las variables de entorno de Vercel.'],['2. Listas','Copiá los enlaces originales de tus listas afiliadas de Mercado Libre y guardalos por categoría.'],['3. Radar','Consultá fuentes reales, registrá oportunidades, fecha y evidencia. No es un radar automático.'],['4. Productos','Guardá nombre, categoría, enlace original y precio observado opcional. Verificá disponibilidad antes de publicar.'],['5. Plan semanal','Elegí si querés preparar contenido diario, una campaña especial o combinar ambas. El contenido diario sale a las 12:30 y 20:30; la campaña usa horarios separados a las 10:00 y 18:00. Para campaña, indicá nombre y fecha del evento. Las piezas se clasifican en previa, día del evento y seguimiento.'],['6. Calendario','Revisá cada borrador, texto, CTA, hashtags, instrucciones de placas y prompt visual. El prompt conserva la identidad del personaje MercadoLinks: pelo oscuro hacia arriba, barba corta con canas principalmente en la pera y cadenita con piedra negra.'],['7. Instagram','Creá las placas, subilas como historia, agregá el sticker de enlace original y publicá manualmente.'],['8. WhatsApp','Copiá el texto y adjuntá la imagen en tu canal. Incluí el enlace afiliado.'],['9. Publicaciones','Guardá cambios, aprobá y marcá publicado solo después de compartir.'],['10. Estadísticas y respaldo','Revisá los conteos locales y exportá JSON desde Ajustes. No son métricas de ventas.']];for(const [title,body] of sections){const a=el('article',null,main);el('h3',title,a);el('p',body,a)}}
if(page==='Plan semanal'){
el('p','Prepará '+Math.max(14,db.lists.length)+' ideas comerciales. Cada lista se incluye al menos una vez; si tenés más de 14, se agregan horarios adicionales durante la semana. Cada pieza incluye copy, prompt de imagen, dirección creativa del video y guion de voz en off. Nada se publica automáticamente.',main);
const f=el('form',null,main);const date=el('input',null,f);date.type='date';date.required=true;const d=new Date();date.value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const mode=el('select',null,f);for(const v of ['Ambos canales','Instagram Stories','WhatsApp'])el('option',v,mode);
const goal=el('input',null,f);goal.placeholder='Campaña (ej. Black Friday, Navidad, Hot Sale)';goal.setAttribute('aria-label','Nombre de campaña');const trackLabel=el('label','Qué querés preparar',f);const track=el('select',null,trackLabel);for(const [v,t] of [['daily','Solo contenido diario'],['campaign','Solo campaña especial'],['both','Combinar diario + campaña']]){const o=el('option',t,track);o.value=v}track.value='both';const eventLabel=el('label','Fecha del evento (obligatoria para campaña)',f);const eventDate=el('input',null,eventLabel);eventDate.type='date';eventDate.setAttribute('aria-label','Fecha principal del evento');eventDate.required=true;track.onchange=()=>{eventDate.required=track.value!=='daily';eventLabel.firstChild.textContent=track.value==='daily'?'Fecha del evento (opcional)':'Fecha del evento (obligatoria para campaña)'};eventDate.required=track.value!=='daily';el('small','El planificador separa expectativa, día del evento y seguimiento.',f);
const styleLabel=el('label','Estilo del contenido',f);const templateStyle=el('select',null,styleLabel);for(const [v,t] of [['auto','Variado automáticamente'],['story','Mini historia'],['question','Pregunta y respuesta'],['guide','Guía práctica'],['comparison','Comparación'],['checklist','Checklist'],['direct','Recomendación directa']]){const o=el('option',t,templateStyle);o.value=v}
const voiceLabel=el('label','Estilo de narración',f);const voiceStyle=el('select',null,voiceLabel);for(const [v,t] of [['natural','Cercana y natural'],['energetic','Enérgica y dinámica'],['didactic','Clara y didáctica'],['calm','Tranquila y reflexiva'],['expert','Experta y segura']]){const o=el('option',t,voiceStyle);o.value=v}
el('small','Las plantillas combinan estructuras diferentes y adaptan el guion al producto, el canal y el estilo elegido.',f);
const b=el('button','Generar semana con plantillas',f);b.type='submit';
const status=el('p','',main);const calendarButton=btn(main,'Ver semana y producir videos',()=>{page='Calendario';render();window.scrollTo(0,0)},'ml-plan-calendar-button');calendarButton.hidden=true;
function buildNarrative(title,angle,day,slot,kind,campaignName,daysToEvent,listIndex){
 const t=String(title||'esta categoría').trim();
 const isCampaign=kind==='campaign';
 const styles=[
  {name:'Curiosidad',hook:'Hay un detalle de '+t+' que vale la pena mirar antes de elegir.',body:'No se trata de comprar por comprar: primero descubrí qué alternativas existen y cuáles responden a lo que necesitás.'},
  {name:'Situación cotidiana',hook:'Pensá en ese momento del día en el que '+t+' podría hacerte la vida más simple.',body:'La clave está en encontrar una opción que encaje con tu rutina. Revisá qué ofrece cada publicación y compará según tu uso.'},
  {name:'Pregunta',hook:'Si hoy tuvieras que elegir '+t+', ¿qué sería lo primero que mirarías?',body:'Puede ser el diseño, el tamaño, las características o simplemente que resuelva una necesidad concreta. Cada persona prioriza algo distinto.'},
  {name:'Guía rápida',hook:'Antes de decidir sobre '+t+', hay tres cosas que conviene revisar.',body:'Definí para qué lo necesitás, leé las características disponibles y compará más de una alternativa. Así elegís con información y no solamente por impulso.'},
  {name:'Comparación',hook:'Dos opciones pueden parecer parecidas, pero no necesariamente sirven para lo mismo.',body:'Cuando explores '+t+', prestá atención a las diferencias que realmente importan para tu uso y verificá los detalles en cada publicación.'},
  {name:'Recomendación',hook:'Hoy te acercamos una selección de '+t+' para que tengas un punto de partida.',body:'No hay una opción perfecta para todo el mundo. Mirá las alternativas, pensá qué necesitás y quedate con la que mejor encaje con vos.'},
  {name:'Mito y realidad',hook:'Un error común al buscar '+t+' es quedarse solamente con la primera impresión.',body:'Una foto puede llamar la atención, pero la descripción y las características también cuentan. Revisá la información completa antes de decidir.'},
  {name:'Descubrimiento',hook:'Capaz todavía no habías considerado estas alternativas de '+t+'.',body:'Explorar distintas opciones ayuda a descubrir detalles que quizá no tenías en cuenta. Guardá las que te interesen y comparalas con tranquilidad.'},
  {name:'Decisión práctica',hook:'La pregunta no es cuál tiene más cosas, sino cuál necesitás para '+t+'.',body:'Separá lo imprescindible de lo accesorio. Esa pequeña lista de prioridades te ayuda a revisar opciones sin perderte entre detalles.'},
  {name:'Antes de comprar',hook:'Un minuto de revisión puede cambiar cómo elegís '+t+'.',body:'Leé las condiciones, comprobá las características publicadas y verificá la información vigente. Después compará con tus prioridades.'},
  {name:'Escenario',hook:'Imaginá que hoy necesitás resolver algo relacionado con '+t+'.',body:'¿Qué característica te facilitaría la búsqueda? Pensar primero en la situación concreta vuelve más útil la comparación.'},
  {name:'Selección curada',hook:'No hace falta mirar todo: podés empezar por una selección de '+t+'.',body:'Tomá estas opciones como punto de partida. Abrí las publicaciones, revisá los detalles y descartá lo que no encaje con lo que buscás.'},
  {name:'Pausa inteligente',hook:'Antes de sumar '+t+' al carrito, frená un segundo.',body:'Preguntate si responde a una necesidad real, si sus características te sirven y si la información de la publicación está clara.'},
  {name:'La pregunta clave',hook:'¿Qué tendría que ofrecer '+t+' para que realmente valga la pena para vos?',body:'La respuesta depende de tu uso y tus prioridades. Por eso conviene comparar información concreta en lugar de decidir solo por apariencia.'}
 ];
 const seed=Math.abs((Number(listIndex)||0)+(isCampaign?7:0));
 const selected=templateStyle.value==='auto'?styles[seed%styles.length]:styles[['story','question','guide','comparison','checklist','direct'].indexOf(templateStyle.value)%styles.length]||styles[seed%styles.length];
 let hook=selected.hook,body=selected.body;
 if(isCampaign){
  const countdown=daysToEvent>1?'Faltan '+daysToEvent+' días para '+campaignName+'.':daysToEvent===1?'Mañana comienza '+campaignName+'.':daysToEvent===0?'Hoy comienza '+campaignName+'.':'El inicio de '+campaignName+' fue hace '+Math.abs(daysToEvent)+' días.';
  const campaignHooks=[
   countdown+' Es buen momento para explorar '+t+' y guardar las opciones que te interesen.',
   countdown+' ¿Ya sabés qué estás buscando? Hoy ponemos el foco en '+t+'.',
   countdown+' Preparar una lista con tiempo te ayuda a comparar '+t+' sin apuro.',
   countdown+' Antes de que llegue la fecha, revisá qué características necesitás en '+t+'.'
  ];
  hook=campaignHooks[seed%campaignHooks.length];
  const campaignBodies=daysToEvent>0?[
   'Todavía hay tiempo para pensar qué necesitás de '+t+'. Armá tu propia lista de prioridades y revisá distintas alternativas antes de que llegue la fecha.',
   'La cuenta regresiva ya empezó. Si '+t+' está entre tus intereses, este es un buen momento para conocer opciones y anotar qué características querés comparar.',
   'Una campaña se disfruta más cuando sabés qué estás buscando. Explorá '+t+', identificá lo importante para vos y dejá la decisión final para cuando consultes las condiciones vigentes.',
   '¿Ya tenés algo en mente? Usá estos días para investigar '+t+' y separar las opciones que realmente se ajustan a tu necesidad.',
   'No hace falta esperar al último momento. Revisá con anticipación qué ofrece cada alternativa de '+t+' y prepará tus criterios de elección.',
   'La previa también sirve para descubrir. Mirá distintas propuestas de '+t+' y prestá atención a los detalles que pueden hacer la diferencia en tu caso.',
   'Antes de que llegue '+campaignName+', convertí la búsqueda de '+t+' en una lista concreta: qué necesitás, qué priorizás y qué querés comparar.'
  ]:daysToEvent===0?[
   'La fecha llegó. Si estás buscando '+t+', revisá las publicaciones disponibles y comprobá sus condiciones, precios y disponibilidad directamente en cada enlace.',
   'Hoy es un buen momento para revisar '+t+' con tus prioridades claras. Consultá los datos vigentes en cada publicación antes de elegir.',
   'La campaña comienza hoy. Compará las alternativas de '+t+' y verificá en el sitio de cada publicación qué condiciones están efectivamente disponibles.',
   'Ya empezó '+campaignName+'. Explorá '+t+' sin apurarte: la información actualizada y las condiciones finales están en cada publicación.'
  ]:[
   'La fecha principal ya pasó, pero la búsqueda puede continuar. Revisá '+t+' y confirmá que cada publicación mantenga sus condiciones actuales.',
   'Después de '+campaignName+', todavía podés comparar '+t+'. Comprobá precios, disponibilidad y vigencia directamente en los enlaces.',
   '¿Seguís buscando '+t+'? Volvé a revisar las alternativas y fijate cuáles continúan publicadas con información actualizada.',
   'La campaña quedó atrás; las decisiones siguen siendo tuyas. Explorá '+t+' y verificá qué opciones permanecen vigentes.'
  ];
  body=campaignBodies[seed%campaignBodies.length];
 }
 const voiceOpeners={
  natural:['Vamos a mirar esto con calma.','Te propongo algo:','Hay varias formas de verlo.','Antes de pasar de largo, mirá esto.'],
  energetic:['¡Atención a esta selección!','¡Vamos con nuevas opciones!','Hoy tenemos algo para explorar.','¡Tomá nota de estas alternativas!'],
  didactic:['Empecemos por lo importante.','Veamos qué conviene revisar.','Hay algunos criterios que ayudan a elegir.','Primero, ordenemos la búsqueda.'],
  calm:['Tomate un momento para mirar.','Elegir con calma también importa.','Sin apuro, revisemos las opciones.','A veces conviene detenerse y comparar.'],
  expert:['La decisión empieza por identificar prioridades.','Conviene evaluar cada alternativa con criterio.','La información es clave antes de elegir.','Una buena comparación parte de necesidades claras.']
 };
 const openerList=voiceOpeners[voiceStyle.value]||voiceOpeners.natural;
 const opener=openerList[(seed+2)%openerList.length];
 const middle=[
  'Mirá las características disponibles y preguntate cuáles son importantes para tu caso.',
  'No te quedes solo con la imagen: revisá la descripción y los detalles de la publicación.',
  'Comparar alternativas te permite entender qué ofrece cada una y qué necesitás realmente.',
  'Guardá las opciones que te llamen la atención y volvé a revisarlas antes de decidir.'
 ];
 const brandLines=[
  'En MercadoLinks reunimos ideas para ayudarte a explorar.',
  'Desde MercadoLinks te acercamos alternativas para que compares.',
  'La selección de hoy está pensada para que tengas más opciones a mano.',
  'MercadoLinks te acompaña con ideas para buscar y comparar mejor.'
 ];
 const closings=[
  'Entrá al enlace y consultá el precio y la disponibilidad actualizados.',
  'Revisá la información vigente en el enlace antes de tomar una decisión.',
  'Explorá la selección y elegí según lo que realmente necesitás.',
  'Seguinos en @mercadolinks91 para descubrir nuevas selecciones.'
 ];
 const lines=[hook,opener+' '+body,middle[(seed+1)%middle.length],brandLines[(seed+2)%brandLines.length],closings[(seed+3)%closings.length]];
 if(isCampaign&&daysToEvent===0)lines[4]='La campaña comienza hoy: consultá las condiciones, el precio y la disponibilidad directamente en cada publicación.';
 return {style:selected.name,hook,body,spoken:lines};
}
// Biblioteca curada de 50 hashtags observados en búsquedas y guías de Instagram para Argentina.
const HASHTAG_LIBRARY={
 general:['#MercadoLinks','#argentina','#buenosaires','#ofertas','#compras','#comprasonline','#ventasonline','#tiendaonline','#recomendaciones','#productos','#promociones','#ofertasonline','#comprasargentina','#ideaspararegalar'],
 tecnologia:['#tecnologia','#tecnologiaargentina','#gadgets','#computacion','#notebook','#auriculares','#celulares','#gaming'],
 hogar:['#hogar','#deco','#decoracion','#homedecor','#electrodomesticos','#muebles','#organizaciondelhogar','#limpieza','#decoraciondeinteriores','#electrohogar'],
 mascotas:['#mascotas','#perros','#gatos','#productosparamascotas','#accesoriosparamascotas','#juguetesparamascotas','#perrosfelices'],
 fitness:['#fitness','#entrenamiento','#gym','#entrenamientofuncional'],
 moda_belleza:['#moda','#accesorios','#belleza','#skincare'],
 cocina:['#cocina','#utensiliosdecocina','#reposteria']
}
function selectHashtags(title='',category=''){
 const text=(String(title)+' '+String(category)).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const groups=[];
 if(/celular|telefono|smartphone|notebook|pc|comput|auricular|parlante|tablet|monitor|teclado|mouse|gaming|playstation|xbox|camara|cargador|tecnolog|gadgets?/.test(text))groups.push('tecnologia');
 if(/hogar|casa|deco|decor|mueble|sillon|colchon|lampara|ilumin|limpieza|aspiradora|organizador|electro|heladera|lavarropa|ventilador/.test(text))groups.push('hogar');
 if(/mascota|perro|gato|canino|felino|comedero|correa|rascador/.test(text))groups.push('mascotas');
 if(/fitness|gym|entren|deport|muscul|yoga|mancuerna|bicicleta fija/.test(text))groups.push('fitness');
 if(/ropa|moda|zapatilla|calzado|reloj|cartera|mochila|belleza|skincare|cosmet/.test(text))groups.push('moda_belleza');
 if(/cocina|sarten|olla|vajilla|utensilio|freidora|cafetera|licuadora|reposteria/.test(text))groups.push('cocina');
 const shuffle=items=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const specific=[...new Set(groups.flatMap(key=>HASHTAG_LIBRARY[key]||[]))];
 const general=HASHTAG_LIBRARY.general.filter(tag=>!['#buenosaires','#ideaspararegalar'].includes(tag));
 if(!specific.length)return shuffle(HASHTAG_LIBRARY.general).slice(0,5).join(' ');
 const selected=shuffle(specific).slice(0,3);
 const identity=shuffle(['#MercadoLinks','#argentina']);
 const broad=shuffle(general.filter(tag=>!identity.includes(tag)&&!selected.includes(tag)));
 const result=[...selected,...identity.slice(0,1),...broad.slice(0,1)];
 return shuffle(result).slice(0,5).join(' ');
}


const VOICE_MIN_WORDS=55,VOICE_TARGET_WORDS=65,VOICE_MAX_WORDS=75;
function countVoiceWords(value){return String(value||'').trim().split(/\s+/).filter(Boolean).length};
function voiceTextSimilarity(a,b){
 const normalize=value=>String(value||'').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
 const grams=value=>{const tokens=normalize(value),set=new Set();for(let i=0;i<tokens.length-1;i++)set.add(tokens[i]+' '+tokens[i+1]);return set};
 const A=grams(a),B=grams(b);if(!A.size||!B.size)return 0;let common=0;for(const gram of A)if(B.has(gram))common++;return common/(A.size+B.size-common);
}
function buildVoiceNarrative(title,seed,context={}){
 const product=String(title||'esta selección').trim(),category=String(context.category||'').trim();
 const campaign=!!context.isCampaign,campaignName=String(context.campaignName||'la campaña');
 const categoryKey=(category+' '+product).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const scenes={
  mascotas:'la rutina con tu compañero de cuatro patas',
  hogar:'ese rincón de la casa que pide una solución práctica',
  electrodomesticos:'una tarea doméstica que aparece justo cuando menos tiempo tenés',
  tecnologia:'ese momento en que necesitás que tus dispositivos acompañen lo que estás haciendo',
  gaming:'una partida con amigos en la que cada detalle del equipo cuenta',
  fitness:'el momento de entrenar y sostener el ritmo que te propusiste',
  cocina:'la preparación de una comida en un día bastante ocupado',
  moda:'armar un conjunto que se sienta propio y funcione en tu día',
  default:'una situación concreta de tu día en la que esta categoría puede tener sentido'
 };
 const scene=/mascot|perro|gato|canino|felino/.test(categoryKey)?scenes.mascotas:
  /electro|aspiradora|heladera|lavarropa|ventilador/.test(categoryKey)?scenes.electrodomesticos:
  /hogar|deco|mueble|lampara|organizador/.test(categoryKey)?scenes.hogar:
  /tecnolog|celular|notebook|auricular|tablet|comput/.test(categoryKey)?scenes.tecnologia:
  /gaming|videojuego|consola/.test(categoryKey)?scenes.gaming:
  /fitness|gym|entren|deport|yoga/.test(categoryKey)?scenes.fitness:
  /cocina|sarten|olla|freidora|cafetera|licuadora/.test(categoryKey)?scenes.cocina:
  /moda|ropa|zapatilla|calzado|cartera/.test(categoryKey)?scenes.moda:scenes.default;
 const candidates=[
  {name:'Escena cotidiana',lines:[
   'Son las seis de la tarde y aparece otra vez '+scene+'.',
   'En esa situación, '+product+' entra en la conversación como una opción para investigar.',
   'No hace falta imaginar resultados: primero pensá qué tarea querés resolver y cómo la encarás hoy.',
   'Después mirá qué información concreta ofrece esta publicación y anotá lo que todavía necesitás confirmar.',
   'Si coincide con tus prioridades, guardala; si no, seguí buscando sin comprar por impulso.'
  ]},
  {name:'Problema y decisión',lines:[
   'Hay una pregunta bastante más útil que “¿cuál está de moda?” cuando buscás '+product+'.',
   'La pregunta es qué problema concreto querés resolver y qué presupuesto tenés disponible.',
   'Con eso claro, podés descartar opciones que no encajan antes de perder tiempo comparando.',
   'Revisá las características informadas, las condiciones de compra y los datos que todavía falte verificar.',
   'La publicación tiene la información específica; usala para decidir, no para adivinar.'
  ]},
  {name:'Desafío de elección',lines:[
   'Te propongo un desafío: elegí tres cosas que sí o sí necesitás de '+product+'.',
   'Ahora separá esas prioridades de los detalles que solamente llaman la atención en una foto.',
   'Esa lista cambia la búsqueda porque te da un criterio propio para evaluar alternativas.',
   'Abrí la publicación, comprobá qué puntos están confirmados y cuáles no aparecen detallados.',
   'Si cumple lo importante, merece seguir en carrera; si no, afuera sin drama.'
  ]},
  {name:'Punto de vista',lines:[
   'POV: empezaste buscando '+product+' y terminaste con veinte pestañas abiertas.',
   'Una muestra diseños, otra promete de todo y ninguna debería decidir por vos.',
   'Volvé a lo básico: para qué lo querés, cuánto pensás gastar y qué dato no puede faltar.',
   'Compará esas respuestas con la descripción real de cada alternativa, no con suposiciones.',
   'La mejor pestaña es la que te ayuda a elegir con información y cerrar las demás.'
  ]},
  {name:'Mito bajo la lupa',lines:[
   'Mito de compra: más funciones siempre significan una mejor elección de '+product+'.',
   'En realidad, una característica sirve solamente cuando responde a algo que vos necesitás.',
   'Por eso conviene dejar de contar extras y empezar por pensar en el uso concreto.',
   'Leé la ficha, verificá qué incluye y no des por hecho lo que la foto no muestra.',
   'Elegí por compatibilidad con tu vida, no por una lista interminable de características.'
  ]},
  {name:'Conversación directa',lines:[
   'Una pregunta rápida: ¿dónde usarías '+product+' y qué esperás que haga por vos?',
   'Parece simple, pero esa respuesta evita comprar algo pensado para una necesidad distinta.',
   'Imaginá el lugar, la frecuencia de uso y quién más podría necesitarlo.',
   'Después contrastá esa idea con los datos publicados y preguntá si falta información importante.',
   'En MercadoLinks acercamos opciones; la decisión buena empieza con tus propias condiciones.'
  ]},
  {name:'La búsqueda detrás del objeto',lines:[
   'A veces no buscás '+product+': buscás recuperar tiempo, ordenar algo o resolver una tarea.',
   'El objeto es apenas una parte de esa historia y no conoce tu rutina.',
   'Por eso, antes de entusiasmarte, describí qué querés cambiar y qué sería suficiente.',
   'Revisá la publicación para comprobar si los datos disponibles responden a esa necesidad.',
   'Si la respuesta no está clara, todavía no es momento de dar por hecha la elección.'
  ]},
  {name:'Selección con criterio',lines:[
   'Hoy ponemos '+product+' en el centro, pero no para elegir a ciegas.',
   'Pensá en una situación real en la que lo usarías y en lo que te importa.',
   'Con ese escenario, revisá primero los datos esenciales y después los detalles secundarios.',
   'Compará únicamente información que esté publicada y confirmá precio y disponibilidad al entrar.',
   'Así una selección deja de ser una vidriera y se convierte en una búsqueda útil.'
  ]}
 ];
 if(campaign){
  candidates.push({name:'Campaña con planificación',lines:[
   'La fecha de '+campaignName+' se acerca y todavía podés ordenar la búsqueda de '+product+'.',
   'En vez de correr detrás de cualquier anuncio, definí qué necesitás y cuánto querés destinar.',
   'Guardá alternativas que cumplan esos criterios y anotá qué condiciones tenés que comprobar.',
   'Cuando llegue el momento, revisá precio, disponibilidad y vigencia directamente en cada publicación.',
   'Prepararte no garantiza una oferta: te ayuda a reconocer si una condición realmente te conviene.'
  ]});
 }
 const normalize=x=>String(x||'').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
 const similarity=(a,b)=>{
  const aa=normalize(a),bb=normalize(b);
  const grams=x=>new Set(x.slice(0,-1).map((v,i)=>v+' '+x[i+1]));
  const A=grams(aa),B=grams(bb);if(!A.size||!B.size)return 0;
  let common=0;for(const x of A)if(B.has(x))common++;
  return common/(A.size+B.size-common);
 };
 const history=Array.isArray(context.previousScripts)?context.previousScripts:[];
 const ordered=candidates.map((candidate,i)=>({candidate:candidates[(Math.abs(Number(seed)||0)+i)%candidates.length],index:i}));
 ordered.sort((a,b)=>{
  const score=x=>history.length?Math.max(...history.map(h=>similarity(x.candidate.lines.join(' '),h))):0;
  return score(a)-score(b);
 });
 let chosen=ordered[0].candidate;
 const lines=chosen.lines.map(line=>{const parts=String(line).trim().split(/\s+/);return parts.length>14?parts.slice(0,14).join(' ').replace(/[,:;]$/,'')+'.':line});
 chosen={...chosen,lines};
 const text=chosen.lines.join(' ');
 const wordCount=countVoiceWords(text);
 const opening=chosen.lines[0].split(/\s+/).slice(0,5).join(' ');
 return {style:chosen.name,lines:chosen.lines,text,wordCount,angle:chosen.name,opening,similarity:history.length?Math.max(...history.map(h=>similarity(text,h))):0,fingerprint:normalize(text).join(' ')};
}
function splitVoiceNarrative(value){
 const sentences=String(value||'').match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[];
 const clean=sentences.map(x=>x.trim()).filter(Boolean);
 const chunks=Array.from({length:5},()=>[]);
 clean.forEach((sentence,i)=>chunks[Math.min(4,Math.floor(i*5/Math.max(1,clean.length)))].push(sentence));
 return chunks.map(x=>x.join(' ').trim()).filter(Boolean);
}
function applyVoiceNarrative(post,value){
 const text=String(value||'').trim(),parts=splitVoiceNarrative(text);
 post.videoScript=text;
 post.voiceScriptWords=countVoiceWords(text);
 post.voiceScriptDurationEstimate=Math.round(post.voiceScriptWords/2.7);
 post.voiceNarrativeVersion=1;
 if(Array.isArray(post.videoScenes)&&post.videoScenes.length){
  post.videoScenes=post.videoScenes.map((scene,i)=>({...scene,narration:parts[i]||scene.narration||'',subtitle:parts[i]||scene.subtitle||''}));
 }
 if(post.instagram?.script)post.instagram.script={duration:'Aprox. '+post.voiceScriptDurationEstimate+' segundos',text};
 return post;
}

function buildInstagramPackage(post,overrides={}){
 const title=String(post.title||'este producto').trim(),hook=String(overrides.hook||post.hook||'').trim(),body=String(overrides.body||post.imageSubtitle||'').trim(),cta=String(overrides.cta||post.cta||'').trim(),script=String(post.videoScript||'').trim(),hashtags=String(overrides.hashtags||post.hashtags||selectHashtags(title)).trim();
 const storyOne=hook||('¿Estás buscando '+title+'? Antes de elegir, mirá qué opciones existen y qué necesitás realmente.');
 const storyTwo='Compará las características y revisá la información de cada publicación. ¿Qué valorás más al elegir '+title.toLowerCase()+'?';
 const pd='Este contenido puede incluir enlaces de afiliado. Si comprás desde ellos, MercadoLinks puede recibir una comisión, sin costo adicional para vos.';
 return {instagram:{centralStories:[{slot:'Mañana · Gancho visual',visual:'Plano protagonista de '+title+' con el personaje oficial presentándolo. Tomar como referencia la primera escena del video.',text:storyOne},{slot:'Tarde/noche · Interacción',visual:'Primer plano de un detalle visible de '+title+' o composición con alternativas. Mantener continuidad visual de MercadoLinks.',text:storyTwo}],description:{title:(hook?hook.replace(/[.!?]+$/,''):title)+' | '+title,body:body||('Explorá esta selección de '+title+'. Revisá características, compará alternativas y elegí según el uso que necesitás.'),cta:cta||'Entrá al enlace para consultar el precio y la disponibilidad actualizados.',disclaimer:pd,hashtags},script:{duration:'Aprox. '+Math.round(countVoiceWords(script)/2.7)+' segundos',text:script},community:{pinned:'Antes de decidir, ¿qué hacés primero? Escribí COMPARAR si revisás varias opciones o ELEGIR si ya encontraste lo que buscabas. 👇',replies:{COMPARAR:'Buena decisión. Comparar características y revisar la información de cada publicación ayuda a elegir con más criterio. Encontrá las opciones en el enlace de la publicación.',ELEGIR:'¡Que encuentres la opción que mejor se adapte a lo que necesitás! Revisá la descripción y consultá el precio y la disponibilidad actualizados en el enlace.',default:'Gracias por comentar. En MercadoLinks compartimos opciones para explorar y comparar. ¿Qué característica es la más importante para vos?'},keywords:['COMPARAR','ELEGIR']}}};
}
function make(){
 const out=[];
 const lists=db.lists.length?db.lists:[{name:'Recomendaciones',url:''}];
 const channels=mode.value==='Ambos canales'?['Instagram Stories','WhatsApp']:[mode.value];
 const brand='IDENTIDAD MERCADOLINKS: ilustración publicitaria estilo cómic, vertical 9:16. Mantener exactamente el mismo personaje masculino oficial: mismo rostro, pelo oscuro peinado hacia arriba, barba corta con algunas canas concentradas en la pera y cadenita fina con piedra negra. Paleta amarilla y negra. Titulares Archivo Black y textos Archivo se agregan después en el editor. No incluir texto, letras, números, precios, logotipos inventados ni marcas de agua. La ilustración debe ocupar todo el encuadre de borde a borde, con una composición visual completa, natural y equilibrada. No reservar espacios vacíos para textos ni apartar zonas para titulares, bajadas o CTA; los textos se incorporarán después en el editor y se adaptarán a la imagen terminada.';
 const angles=[
  {name:'Descubrimiento',hook:'Una buena elección empieza por descubrir qué opciones existen.',copy:'Empezá explorando alternativas de {title}. Mirá qué opciones hay, identificá qué te interesa y guardá las que quieras revisar con más detalle.',visual:'Composición de apertura tipo vidriera editorial: el personaje presenta una selección visual ordenada relacionada con {title}, con un elemento principal en primer plano y alternativas secundarias al fondo.'},
  {name:'Criterios de elección',hook:'Antes de elegir, pensá qué necesitás de verdad.',copy:'No todos buscamos lo mismo. En {title}, definí qué características son importantes para tu uso y cuáles son secundarias. Esa diferencia ayuda a comparar con criterio.',visual:'El personaje observa de cerca el producto o categoría {title}; composición de detalle que destaque únicamente formas, materiales y rasgos visibles, sin inventar especificaciones.'},
  {name:'Uso cotidiano',hook:'La mejor opción es la que encaja con tu día a día.',copy:'Pensá en el momento y la necesidad para los que buscás {title}. Imaginar el uso cotidiano ayuda a distinguir qué alternativas tienen sentido para vos.',visual:'Escena cotidiana plausible vinculada a {title}; el personaje participa de la situación y el producto aparece integrado naturalmente, sin representar funciones no confirmadas.'},
  {name:'Comparación',hook:'Comparar con calma también es parte de comprar bien.',copy:'Cuando revises {title}, compará alternativas y prestá atención a la información de cada publicación. No te quedes solamente con la primera opción que aparece.',visual:'Composición comparativa editorial con dos o tres alternativas visuales de la categoría {title}, encuadres diferenciados y el personaje guiando la mirada; no mostrar precios ni cifras.'},
  {name:'Selección',hook:'Un buen hallazgo empieza por mirar los detalles.',copy:'Reunimos una selección de {title} para que puedas explorar opciones. Revisá las características de cada publicación y elegí según tus prioridades.',visual:'El personaje presenta una selección curada de {title}; producto protagonista, composición dinámica y fondo gráfico cómic amarillo y negro, con jerarquía visual clara.'},
  {name:'Checklist',hook:'Tres segundos para mirar; un momento más para decidir.',copy:'Antes de avanzar con {title}, revisá la descripción, las características y las condiciones de la publicación. Consultá la información actualizada directamente en el enlace.',visual:'El personaje revisa una ficha de producto representada con tarjetas gráficas vacías sin letras ni números, mientras {title} ocupa el centro de la composición.'},
  {name:'Cierre semanal',hook:'Elegir mejor también es tomarse un minuto para comparar.',copy:'Cerramos la semana con más opciones de {title} para explorar. Volvé a mirar tus favoritas, compará la información y quedate con la que realmente te sirva.',visual:'Composición final de recapitulación: el personaje junto a una selección atractiva de {title}, pose segura y gesto invitando a seguir explorando.'}
 ];
 const creativeFormats=[{"name":"Mini historia","description":"El personaje descubre una complicación cotidiana, encuentra el producto y lo integra en una situación plausible.","actions":["El personaje entra y descubre una situación cotidiana relacionada con {title}.","Se acerca con curiosidad al producto que aparece en el entorno.","Interactúa naturalmente con el producto mostrando solo un uso plausible.","El ambiente se muestra desde otro ángulo con el producto integrado.","El personaje mira a cámara y el producto queda en escena."],"voice":["A veces, una situación simple te hace buscar una solución diferente.","Hoy encontramos una alternativa que vale la pena conocer.","Lo importante es entender cómo encaja en tu propia rutina.","Cada necesidad es distinta; revisar los detalles ayuda a elegir.","Explorá las opciones y consultá la información actualizada en el enlace."]},{"name":"Humor visual","description":"Una situación cómica breve con remate visual, expresiones exageradas y producto integrado sin promesas.","actions":["El personaje enfrenta una pequeña complicación cotidiana con expresión dramática.","Intenta resolverla de manera improvisada y humorística, sin dañar objetos.","El producto aparece y el personaje reacciona con sorpresa divertida.","El personaje cambia a una pose confiada junto al producto.","El personaje hace un gesto cómplice a cámara junto al producto."],"voice":["Hay días en los que una pequeña complicación se roba toda la atención.","Uno intenta arreglarlo como puede, hasta que descubre que hay otras opciones.","Y de pronto aparece algo que merece una mirada.","No prometemos magia: solo te acercamos opciones para revisar.","Entrá al enlace y fijate si esta alternativa encaja con vos."]},{"name":"POV / primera persona","description":"Secuencia inmersiva desde el punto de vista de quien descubre y explora el producto.","actions":["Cámara subjetiva: las manos del personaje abren un espacio relacionado con {title}.","Cámara subjetiva: las manos acercan el producto y muestran su aspecto visible.","Cámara subjetiva: el personaje coloca el producto en un entorno cotidiano coherente.","Cámara subjetiva: el personaje observa alternativas genéricas sin marcas.","El personaje aparece finalmente frente a cámara con gesto cercano."],"voice":["Imaginá que estás buscando algo para resolver una necesidad concreta.","Lo primero es mirar bien qué alternativa tenés delante.","Después, pensá dónde y cómo lo usarías en tu día a día.","No te quedes con la primera impresión: revisá otras opciones.","La decisión es tuya. Consultá la información completa en el enlace."]},{"name":"Cinematográfico","description":"El producto es protagonista mediante macrodetalles, profundidad de campo y luz editorial.","actions":["El producto aparece en un escenario cuidado con el personaje desenfocado al fondo.","El personaje se acerca y observa el producto con atención, sin pose de vendedor.","Macrodetalles de formas y materiales realmente visibles.","El producto y el personaje se integran en un escenario realista.","El personaje queda en segundo plano mientras el producto ocupa el foco."],"voice":["Hay objetos que llaman la atención por cómo se presentan.","Antes de elegir, vale la pena mirar más allá de la primera impresión.","Cada detalle visible puede ayudarte a entender mejor lo que estás viendo.","Pensá si esta opción tiene sentido para tu espacio y tu rutina.","Conocé más y verificá los datos actuales directamente en la publicación."]},{"name":"Unboxing / descubrimiento","description":"Apertura de paquete neutro, sorpresa y exploración visual del artículo, sin marcas inventadas.","actions":["Una caja neutra sin marcas está sobre una mesa y el personaje se acerca intrigado.","El personaje abre el embalaje genérico y descubre un producto de {title}.","El producto se muestra fuera del embalaje sin accesorios no confirmados.","El personaje observa el producto en un entorno cotidiano relacionado.","El personaje deja el producto presentado y mira a cámara."],"voice":["Toda búsqueda empieza con curiosidad.","Primero, veamos qué tenemos delante.","Una mirada cercana ayuda a reconocer sus características visibles.","Después, imaginá si encaja con lo que necesitás.","Revisá la publicación para conocer todos los detalles actualizados."]},{"name":"Transformación del espacio","description":"El personaje prepara y reorganiza un entorno, con transición visual sin atribuir resultados técnicos.","actions":["El personaje observa un rincón cotidiano poco práctico relacionado con {title}.","Prepara el entorno para incorporar una opción de la categoría.","El producto aparece integrado en el espacio respetando su forma y uso plausible.","El espacio se ve desde otro ángulo con una transición visual.","El personaje contempla el ambiente y presenta la categoría."],"voice":["A veces, el espacio pide una idea nueva.","Antes de elegir, pensá qué necesitás cambiar.","Una alternativa puede tener sentido si encaja con tu rutina.","Imaginá cómo funcionaría en tu propio ambiente.","Explorá opciones y revisá los datos en cada publicación."]},{"name":"Regalo sorpresa","description":"Historia cálida de preparación, revelación del producto y reacción del personaje.","actions":["El personaje prepara un paquete neutro en un ambiente cálido.","Elige entre objetos genéricos de la categoría {title}, sin marcas ni precios.","El producto aparece como sorpresa dentro de una presentación sencilla.","El personaje imagina una escena de entrega en contexto cotidiano.","Sostiene el paquete terminado y mira a cámara con complicidad."],"voice":["Encontrar un regalo empieza por pensar en la persona.","Lo mejor es buscar algo que tenga sentido para quien lo recibe.","Una opción interesante merece una mirada más cercana.","Revisá los detalles para saber si realmente es adecuado.","Explorá la selección y encontrá más ideas en el enlace."]},{"name":"Presentador a cámara","description":"El personaje habla directamente al público alternando presencia y planos de producto.","actions":["El personaje mira directamente a cámara y plantea una pregunta.","Gira hacia el producto y lo presenta con un gesto natural.","Se muestran detalles visuales del producto en primer plano.","El personaje vuelve a cámara y enumera prioridades con gestos.","El personaje cierra con expresión cercana y el producto al costado."],"voice":["¿Estás buscando algo de esta categoría?","Hay varias opciones y cada una puede responder a una necesidad distinta.","Revisá la información concreta de la publicación.","Pensá en tu uso, tus prioridades y el espacio disponible.","Encontrá la selección en el enlace y consultá los datos actualizados."]}];
 function dayString(offset){const dt=new Date(date.value+'T12:00');dt.setDate(dt.getDate()+offset);return [dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-')}
 function words(text){return String(text||'').trim().split(/\s+/).filter(Boolean).length}
 function buildPost({day,slot,kind,channel,listIndex,timeOverride}){
  const ds=dayString(day),list=lists[listIndex%lists.length];
  const matching=db.products.filter(p=>p.category===list.name&&p.url);
  // Solo usar productos de la lista seleccionada. Nunca reemplazar una lista nueva por un producto de otra categoría.
  const product=matching.length?matching[(day*2+slot)%matching.length]:null;
  const title=product?.name||list.name||'Productos para explorar';
  const url=product?.url||list.url||'';
  const isCampaign=kind==='campaign';
  const eventDelta=isCampaign?Math.round((Date.parse(eventDate.value+'T12:00:00Z')-Date.parse(ds+'T12:00:00Z'))/86400000):null;
  const phase=isCampaign?(eventDelta>1?'Faltan '+eventDelta+' días':eventDelta===1?'Mañana comienza':eventDelta===0?'Comienza hoy':'Seguimiento · '+Math.abs(eventDelta)+' días después'):'Contenido habitual';
  const angle=angles[(listIndex+day+slot)%angles.length];
  const campaignName=goal.value.trim()||'Campaña especial MercadoLinks';
  const narrative=buildNarrative(title,angle,day,slot,kind,campaignName,eventDelta,listIndex);
  const guidance=isCampaign?(eventDelta>0?'Crear expectativa gradual. Faltan '+eventDelta+' días para el inicio; invitar a explorar y comparar sin afirmar descuentos ni disponibilidad.':eventDelta===0?'La campaña comienza hoy. Comunicar solo información comprobada y dirigir a consultar precios y disponibilidad actualizados.':'La fecha de inicio pasó hace '+Math.abs(eventDelta)+' días. Evitar falsa urgencia y verificar vigencia de cada publicación.'):narrative.body;
  const platform=channel==='Instagram Stories';
  const time=timeOverride||(isCampaign?(slot?'18:00':'10:00'):(slot?'20:30':'12:30'));
  const theme=narrative.style;
  const hook=narrative.hook;
  const body=narrative.body;
  const campaignDirection=isCampaign?'CAMPAÑA: '+campaignName+'. ETAPA: '+phase+'. DIRECCIÓN: '+guidance+'. ':'CONTENIDO DIARIO: '+theme+'. '
  const ctaOptions=platform?[
   'Deslizá y abrí el enlace para ver los detalles.',
   'Tocá el sticker y descubrí las alternativas.',
   'Entrá desde el enlace y revisá cada opción.',
   '¿Te interesa alguna? Abrí el enlace para conocerla.',
   'Mirá la selección completa desde el sticker.',
   'Explorá las opciones tocando el enlace.'
  ]:[
   'Abrí el enlace, revisá los detalles y compará.',
   'Conocé la selección completa desde este enlace.',
   'Entrá a la lista y encontrá las opciones que te interesan.',
   'Revisá las alternativas y consultá sus condiciones actualizadas.',
   'Explorá la lista; la información vigente está en cada publicación.',
   'Mirá las opciones disponibles y elegí según tus prioridades.'
  ];
  const cta=ctaOptions[(listIndex*3+day*2+slot+(isCampaign?2:0))%ctaOptions.length];
  const hashtags=platform?selectHashtags(title,list.name):'';
  const postText='['+(isCampaign?campaignName+' · '+phase:'Contenido diario · '+theme)+']\n'+hook+'\n'+body+'\n'+cta+(platform?'\n'+hashtags:'\n'+(url||'[Agregar enlace afiliado verificado]'));
  const creative=creativeFormats[(day*3+slot*5+listIndex*7+(isCampaign?4:0))%creativeFormats.length];
  const voiceSeed=(day*11+slot*7+listIndex*13+(isCampaign?5:0));
  const previousScripts=[...db.posts.filter(p=>p.track===kind&&p.videoScript).map(p=>p.videoScript),...out.filter(p=>p.track===kind).map(p=>p.videoScript||'')].filter(Boolean);
  const voiceNarrative=buildVoiceNarrative(title,voiceSeed,{isCampaign,campaignName,category:list.name,previousScripts});
  const spoken=voiceNarrative.lines;
  const script=voiceNarrative.text;
  const scenes=spoken.map((narration,i)=>{
   const action=creative.actions[i].replaceAll('{title}',title);
   const camera=['Plano general con travelling suave.','Plano medio dinámico con cambio de eje.','Plano detalle con foco selectivo.','Plano amplio con transición visual.','Plano medio final con acercamiento cinematográfico.'][i];
   return {start:i*6,end:(i+1)*6,narration,subtitle:narration,headline:['DESCUBRÍ','MIRÁ QUÉ PASA','EN CONTEXTO','OTRA PERSPECTIVA','TU PRÓXIMO PASO'][i],supportingText:action,ctaText:i===4?(platform?'Tocá el enlace':'Consultá la selección'):'Seguí mirando',action,camera,creativeFormat:creative.name,imagePrompt:brand+' ESCENA '+(i+1)+' DE 5 · '+(i*6)+'–'+((i+1)*6)+' SEGUNDOS. FORMATO: '+creative.name+'. TEMA: '+title+'. ACCIÓN EXACTA: '+action+' CÁMARA: '+camera+' NARRACIÓN: “'+narration+'”. Representar esta acción concreta, no una pose genérica de catálogo. Mantener exactamente el mismo personaje oficial y continuidad visual. Mostrar solo rasgos visibles o información confirmada del producto. Vertical 9:16, estilo cómic publicitario, composición completa. Sin texto, letras, números, precios, logotipos inventados ni marcas de agua.'};
  });
  const totalWords=words(script);
  const imagePrompt=brand+' CONCEPTO: '+creative.name+'. '+creative.description+' '+campaignDirection+'TEMA / PRODUCTO: '+title+'. La imagen debe parecer un momento capturado de una historia, no una ficha de catálogo. '+creative.actions[0].replaceAll('{title}',title)+' Mantener identidad del personaje oficial y producto integrado naturalmente. Vertical 9:16, estilo cómic publicitario. Sin texto, letras, números, precios, logotipos inventados ni marcas de agua; sin banners ni espacios reservados.';
  const videoPrompt='Dirección creativa MercadoLinks: '+creative.name+'. Video vertical 9:16 de 30 segundos sobre '+title+'. '+creative.description+' '+campaignDirection+'Mantener exactamente el mismo personaje oficial y coherencia del producto en cinco escenas. '+creative.actions.map((action,i)=>(i+1)+') '+(i*6)+'-'+((i+1)*6)+' s: '+action.replaceAll('{title}',title)).join(' | ')+' La narración debe respetarse literalmente en cada escena. Variar encuadres y ritmo según la acción. No inventar prestaciones, precios, descuentos, stock ni características.';
  const post={title,category:list.name,channel,date:ds+'T'+time,status:'Borrador',track:kind,voiceNarrativeAngle:voiceNarrative.angle,voiceNarrativeFingerprint:voiceNarrative.fingerprint,voiceNarrativeSimilarity:voiceNarrative.similarity,campaign:isCampaign?campaignName:'Contenido diario',phase,phaseGuidance:guidance,eventDate:isCampaign?eventDate.value:'',daysToEvent:isCampaign?eventDelta:null,narrativeStyle:theme,narrativeSeed:listIndex+'-'+day+'-'+slot+'-'+kind,url,hook,cta,hashtags,plates:platform?['Placa 1 · '+hook,'Placa 2 · '+body,'Placa 3 · '+cta]:['Imagen única · '+hook+' '+cta],text:postText,imageTitle:hook,imageSubtitle:body,imageCta:platform?'Tocá el sticker':'Mirá la selección',imagePrompt,videoPrompt,videoScript:'',videoScenes:scenes};applyVoiceNarrative(post,script);if(platform)Object.assign(post,buildInstagramPackage(post));return post;
 }
 const totalIdeas=Math.max(14,lists.length),extraIdeas=totalIdeas-14;
 if((track.value==='campaign'||track.value==='both')&&!eventDate.value)throw Error('Elegí la fecha del evento para preparar la campaña especial.');
 function timeBetween(start,end,index,count){
  const [sh,sm]=start.split(':').map(Number),[eh,em]=end.split(':').map(Number);
  const minutes=Math.round((sh*60+sm)+((eh*60+em)-(sh*60+sm))*(index+1)/(count+1));
  return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
 }
 function addSlot(day,slot,listIndex,timeOverride){
  if(track.value==='daily'||track.value==='both')for(const channel of channels)out.push(buildPost({day,slot,kind:'daily',channel,listIndex,timeOverride:timeOverride?.daily}));
  if(track.value==='campaign'||track.value==='both')for(const channel of channels)out.push(buildPost({day,slot,kind:'campaign',channel,listIndex,timeOverride:timeOverride?.campaign}));
 }
 let extraCursor=0;
 for(let day=0;day<7;day++){
  addSlot(day,0,day*2,null);
  const extrasToday=Math.floor(extraIdeas/7)+(day<extraIdeas%7?1:0);
  for(let extra=0;extra<extrasToday;extra++){
   const dailyTime=timeBetween('12:30','20:30',extra,extrasToday);
   const campaignTime=timeBetween('10:00','18:00',extra,extrasToday);
   addSlot(day,2+extra,14+extraCursor,{daily:dailyTime,campaign:campaignTime});
   extraCursor++;
  }
  addSlot(day,1,day*2+1,null);
 }
 return out;
}
function store(rows){const before=db.posts.length;let count=0;for(const x of rows){if(db.posts.some(p=>p.date===x.date&&p.channel===x.channel))continue;add('posts',x);count++}if(!save()){db.posts.splice(before);status.textContent='No se pudieron guardar los borradores en este dispositivo. Liberá espacio o exportá un respaldo antes de continuar.';return false}status.textContent=count+' borradores guardados. Los horarios existentes no se duplicaron.';calendarButton.hidden=!db.posts.length;return true}
f.onsubmit=e=>{e.preventDefault();try{store(make())}catch(err){status.textContent=err.message}};
const aiButton=btn(f,'Generar con IA seleccionada',()=>{
 if(!date.reportValidity())return;
 if(!aiReady()){status.textContent='Configurá un motor de IA en Ajustes.';return}
 let generated;try{generated=make()}catch(e){status.textContent=e.message;return}
 const rows=generated.filter(x=>!db.posts.some(p=>p.date===x.date&&p.channel===x.channel));
 if(!rows.length){status.textContent='Todos los horarios ya están guardados. No se consumieron tokens.';return}
 const cfg={date:date.value,channel:mode.value,track:track.value,campaign:goal.value.trim(),eventDate:eventDate.value,contentStyle:templateStyle.value,voiceStyle:voiceStyle.value};
 const overlay=el('div',null,document.body);overlay.className='ml-ai-confirm-overlay';overlay.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(8,12,20,.78);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto';
 const dialog=el('section',null,overlay);dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','ml-ai-confirm-title');dialog.style.cssText='width:min(100%,560px);max-height:90vh;overflow:auto;background:var(--panel,#fff);color:var(--ink,#16181d);border:1px solid var(--line,#ddd);border-radius:20px;padding:22px;box-shadow:0 24px 80px rgba(0,0,0,.35)';
 const providerLabel=aiProvider==='ollama'?'Ollama local':'Gemini';const modelLabel=aiProvider==='ollama'?ollamaModel:geminiModel;
 el('h2','Antes de generar con '+providerLabel,dialog).id='ml-ai-confirm-title';
 el('p','Revisá las opciones. '+providerLabel+' todavía no fue llamado y aún no se consumieron recursos de generación.',dialog);
 const summary=el('div',null,dialog);summary.style.cssText='display:grid;gap:9px;margin:16px 0';
 const row=(label,value)=>{const item=el('div',null,summary);item.style.cssText='padding:10px 12px;border-radius:10px;background:var(--bg,#f2f3f5)';const strong=el('strong',label+': ',item);el('span',value,item)};
 row('Semana desde',new Date(cfg.date+'T12:00:00').toLocaleDateString('es-AR'));
 row('Canales',cfg.channel);
 row('Contenido',cfg.track==='daily'?'Solo diario':cfg.track==='campaign'?'Solo campaña':'Diario + campaña');
 if(cfg.track!=='daily'){row('Campaña',cfg.campaign||'Campaña especial MercadoLinks');row('Fecha del evento',cfg.eventDate)}
 row('Estilo editorial',({auto:'Variado automáticamente',story:'Mini historia',question:'Pregunta y respuesta',guide:'Guía práctica',comparison:'Comparación',checklist:'Checklist',direct:'Recomendación directa'})[cfg.contentStyle]);
 row('Narración',({natural:'Cercana y natural',energetic:'Enérgica y dinámica',didactic:'Clara y didáctica',calm:'Tranquila y reflexiva',expert:'Experta y segura'})[cfg.voiceStyle]);
 row('Listas disponibles',String(db.lists.length));
 row('Ideas semanales',String(Math.max(14,db.lists.length)));
 row('Borradores nuevos',String(rows.length));
 row('Motor de IA',providerLabel);
 row('Modelo',modelLabel);
 row('Solicitudes estimadas a '+providerLabel,String(rows.length)+' · una por publicación');
 const noteText=aiProvider==='ollama'?'Las plantillas, escenas, prompts visuales y guiones se preparan en este dispositivo. Ollama redactará el contenido comercial en tu PC; no se enviarán estas solicitudes a Gemini.':'Las plantillas se preparan en el dispositivo. Gemini redactará el contenido comercial breve; las escenas, los prompts visuales y el guion de voz se construirán localmente para reducir tokens.';
 const note=el('p',noteText,dialog);note.style.cssText='font-size:13px;line-height:1.5;opacity:.85';
 const actions=el('div',null,dialog);actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:18px';
 const close=()=>overlay.remove();
 btn(actions,'Cancelar',close);
 btn(actions,'Editar opciones',()=>{close();f.scrollIntoView({behavior:'smooth',block:'start'});date.focus()});
 btn(actions,'Confirmar y generar',async()=>{
  overlay.remove();aiButton.disabled=true;b.disabled=true;status.textContent='Generando contenido optimizado…';
  let saved=0,inputTokens=0,outputTokens=0,totalTokens=0;window.__mlWeeklyFallbacks=0;
  try{
   for(let i=0;i<rows.length;i++){
    const x=rows[i],prompt='MercadoLinks Argentina. Redactá una pieza original, útil y natural en español argentino. No inventes precios, descuentos, stock, ventas, comisiones, características ni enlaces. No repitas fórmulas entre piezas. Adaptá el enfoque a producto, canal y etapa. Instagram Stories: exactamente 3 textos breves para placas. WhatsApp: una sola placa y mensaje directo. No generes hashtags: se asignan desde una biblioteca local curada. Incluí aviso de enlace afiliado en el copy. Devolvé solo JSON: {"hook":"","copy":"","cta":"","visual":"","plates":[""],"voiceScript":""}. visual: una única dirección visual concreta de máximo 18 palabras, sin texto en la imagen. hook: apertura concreta. copy: 2 o 3 frases útiles, sin repetir el hook. cta: invitación natural. voiceScript: guion hablado ORIGINAL de 55 a 75 palabras, diseñado para durar entre 20 y 27 segundos a ritmo natural. Debe tener cinco frases o segmentos con desarrollo real, no rellenar repitiendo ideas. Usá un enfoque narrativo distinto del copy comercial; adaptalo al producto y al tono. Evitá frases genéricas repetidas, aperturas tipo "hoy te traemos" y cierres idénticos. Contexto: '+JSON.stringify({producto:x.title,canal:x.channel==='Instagram Stories'?'Instagram Stories':'WhatsApp',fecha:x.date.slice(0,10),etapa:x.phase,campaña:x.campaign,objetivo:x.phaseGuidance,estilo:cfg.contentStyle,tono:cfg.voiceStyle,angulo:x.imageTitle});
    const expectedPlates=x.channel==='Instagram Stories'?3:1;
    const ideaSchema={type:'object',properties:{hook:{type:'string'},copy:{type:'string'},cta:{type:'string'},visual:{type:'string'},voiceScript:{type:'string'},plates:{type:'array',items:{type:'string'},minItems:expectedPlates,maxItems:expectedPlates}},required:['hook','copy','cta','visual','voiceScript','plates'],additionalProperties:false};
    const validateIdea=value=>{const missing=['hook','copy','cta','visual','voiceScript'].filter(k=>typeof value?.[k]!=='string'||!value[k].trim());const voiceWords=countVoiceWords(value?.voiceScript);if(voiceWords<VOICE_MIN_WORDS||voiceWords>VOICE_MAX_WORDS)missing.push('voiceScript ('+VOICE_MIN_WORDS+' a '+VOICE_MAX_WORDS+' palabras; recibidas '+voiceWords+')');const priorScripts=db.posts.filter(p=>p.videoScript&&p.id!==x.id).map(p=>p.videoScript);const similarity=priorScripts.length?Math.max(...priorScripts.map(previous=>voiceTextSimilarity(value?.voiceScript,previous))):0;if(similarity>0.36)missing.push('voiceScript demasiado parecido a un relato ya generado (similitud '+Math.round(similarity*100)+'%)');if(!Array.isArray(value?.plates)||value.plates.length!==expectedPlates||value.plates.some(v=>typeof v!=='string'||!v.trim()))missing.push('plates ('+expectedPlates+' textos)');return missing};
    let idea;
    try{idea=await gemini(prompt,{maxOutputTokens:900,temperature:.25,format:ideaSchema})}catch(error){if(aiProvider==='ollama'&&/no devolvió JSON válido/i.test(error.message))idea={};else throw error}
    let missing=validateIdea(idea);
    if(missing.length){
     const repair='Corregí el objeto JSON incompleto. Devolvé ÚNICAMENTE un objeto JSON válido, sin Markdown ni explicaciones, con estas claves obligatorias: hook (string), copy (string), cta (string), visual (string de máximo 18 palabras), voiceScript (guion original de 55 a 75 palabras, duración hablada estimada 20 a 27 segundos, cinco frases desarrolladas, estructura narrativa distinta de las piezas anteriores, centrado en el producto y sin frases genéricas ni repetición de ideas), plates (array de exactamente '+expectedPlates+' strings breves). No omitas ninguna clave. No uses null ni arrays vacíos. Conservá lo que ya esté bien y completá lo faltante. Producto: '+x.title+'. Canal: '+x.channel+'. Respuesta incompleta: '+JSON.stringify(idea||{})+'. Claves faltantes o inválidas: '+missing.join(', ')+'.';
     try{idea=await gemini(repair,{maxOutputTokens:900,temperature:.1,format:ideaSchema})}catch(error){idea={}}
     missing=validateIdea(idea);
    }
    if(missing.length){
     const fallbackHook=String(x.hook||x.imageTitle||x.title||'Explorá esta selección').trim();
     const fallbackCopy=String(x.imageSubtitle||x.description||'Compará alternativas y revisá los detalles antes de elegir.').trim();
     const fallbackCta=String(x.cta||x.imageCta||'Consultá las opciones en el enlace.').trim();
     const fallbackPlates=(Array.isArray(x.plates)?x.plates:[]).filter(v=>typeof v==='string'&&v.trim()).slice(0,expectedPlates);
     while(fallbackPlates.length<expectedPlates)fallbackPlates.push([fallbackHook,fallbackCopy,fallbackCta][fallbackPlates.length]||fallbackCta);
     idea={hook:fallbackHook,copy:fallbackCopy,cta:fallbackCta,visual:'Producto en un contexto cotidiano, iluminación natural y composición limpia.',voiceScript:buildVoiceNarrative(x.title,Number(String(x.narrativeSeed||'0').split('-').slice(0,3).join(''))||i,{isCampaign:x.track==='campaign',campaignName:x.campaign,category:x.category,previousScripts:db.posts.map(p=>p.videoScript||'').filter(Boolean)}).text,plates:fallbackPlates};
     if(typeof window.__mlWeeklyFallbacks!=='number')window.__mlWeeklyFallbacks=0;
     window.__mlWeeklyFallbacks++;
    }

    const result={...x,hook:idea.hook.trim(),cta:idea.cta.trim(),hashtags:x.hashtags,plates:idea.plates,imageTitle:idea.hook.trim(),imageSubtitle:idea.copy.trim(),imageCta:idea.cta.trim(),imagePrompt:x.imagePrompt+' Dirección visual IA: '+idea.visual.trim().slice(0,180)+'. La ilustración debe ocupar todo el encuadre, sin texto ni áreas reservadas.',text:'['+x.campaign+' · '+x.phase+']\n'+idea.hook.trim()+'\n'+idea.copy.trim()+'\n'+idea.cta.trim()+'\n'+(x.channel==='WhatsApp'?(x.url||'[Agregar enlace afiliado verificado]'):'')+'\nEnlace de afiliado.\n'+(x.channel==='Instagram Stories'?x.hashtags:'')};applyVoiceNarrative(result,idea.voiceScript);if(x.channel==='Instagram Stories')Object.assign(result,buildInstagramPackage(result,{hook:idea.hook.trim(),body:idea.copy.trim(),cta:idea.cta.trim(),hashtags:x.hashtags}));
    if(!store([result]))throw Error('No se pudo guardar el borrador de '+x.title);
    saved++;
    const usage=aiProvider==='ollama'?(window.__mlOllamaUsage||{}):(window.__mlGeminiUsage||{});
    inputTokens+=Number(aiProvider==='ollama'?usage.prompt_eval_count:usage.promptTokenCount)||0;outputTokens+=Number(aiProvider==='ollama'?usage.eval_count:usage.candidatesTokenCount)||0;totalTokens=inputTokens+outputTokens;
    status.textContent='Guardadas '+saved+'/'+rows.length+(aiProvider==='ollama'?' · '+providerLabel+' · '+modelLabel+' · tokens procesados localmente: '+totalTokens:' · tokens informados por Gemini: '+totalTokens)+'.';
   }
   const fallbackCount=Number(window.__mlWeeklyFallbacks)||0;window.__mlWeeklyFallbacks=0;status.textContent='Listo: '+saved+' borradores guardados con '+providerLabel+' ('+modelLabel+'). '+(fallbackCount?' '+fallbackCount+' pieza(s) se completaron con plantillas locales porque la IA no respetó el formato.':'Todas las piezas superaron la validación.')+' '+(aiProvider==='ollama'?'Procesamiento local completado. Tokens procesados: '+inputTokens+' entrada y '+outputTokens+' salida ('+totalTokens+' total).':'Consumo informado por Gemini: '+inputTokens+' tokens de entrada y '+outputTokens+' de salida ('+totalTokens+' total).');
  }catch(e){status.textContent='Generación interrumpida: '+e.message+'. Se conservaron los borradores guardados; al reintentar se omitirán los horarios existentes.'}
  finally{aiButton.disabled=false;b.disabled=false}
 });
 overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
 },'ml-ai-generate');

}
if(page==='Calendario'||page==='Publicaciones'){if(page==='Calendario')el('p','Tu semana organizada. Instagram incluye una ficha editorial completa, además del prompt visual y el material para producir el video. WhatsApp mantiene su formato directo. La publicación sigue siendo manual.',main);for(const x of [...db.posts].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'))){const a=el('article',null,main);a.classList.add('ml-post-card');el('h3',x.title,a);el('small',x.channel+' · '+x.status+' · '+(x.date?new Date(x.date).toLocaleString('es-AR'):'Sin fecha'),a);if(x.category)el('small','Lista: '+x.category,a);const t=el('textarea',null,a);t.value=x.text;t.setAttribute('aria-label','Texto de publicación');btn(a,'Guardar texto',()=>{x.text=t.value;x.status='Borrador';save();render()});btn(a,'Copiar publicación',()=>copy(x.text));
if(x.channel==='Instagram Stories'&&x.instagram){
 const ig=x.instagram,pack=el('details',null,a);pack.className='ml-instagram-production-pack';el('summary','🎯 Paquete completo para Instagram',pack);
 const plan=el('section',null,pack);el('h4','Planificación · Editor y Obsidian',plan);el('p','Video: '+(x.videoNumber||'Pendiente')+' · '+x.title,plan);el('p','Descripción: '+(x.description||x.imageSubtitle||''),plan);el('p','Fecha de publicación: '+(x.date?new Date(x.date).toLocaleDateString('es-AR'):'[Completar]'),plan);el('p','Hora de publicación: '+(x.date?new Date(x.date).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}):'[Completar]'),plan);
 const stories=el('section',null,pack);el('h4','Contenido para Instagram · Historias centrales',stories);(ig.centralStories||[]).forEach((st,i)=>{const item=el('article',null,stories);el('strong','H. Central '+(i+1)+' · '+st.slot,item);el('p','Visual: '+st.visual,item);el('p','Texto: '+st.text,item);btn(item,'Copiar historia',()=>copy(st.text))});
 const desc=el('section',null,pack);el('h4','Descripción para Instagram',desc);for(const [label,value] of [['Título gancho',ig.description.title],['Cuerpo',ig.description.body],['CTA',ig.description.cta],['PD',ig.description.disclaimer],['Hashtags',ig.description.hashtags]]){const item=el('article',null,desc);el('strong',label,item);el('p',value,item);btn(item,'Copiar '+label.toLowerCase(),()=>copy(value))}
 const voice=el('section',null,pack);el('h4','Texto completo · Guion de voz',voice);el('small',ig.script.duration,voice);el('p',ig.script.text||'El guion se prepara en el editor de video.',voice);btn(voice,'Copiar guion',()=>copy(ig.script.text||x.videoScript||''));
 const com=el('section',null,pack);el('h4','Comentario anclado y respuestas sugeridas',com);el('p','Comentario anclado: '+ig.community.pinned,com);btn(com,'Copiar comentario anclado',()=>copy(ig.community.pinned));for(const [k,v] of Object.entries(ig.community.replies)){const item=el('article',null,com);el('strong','Respuesta · '+k,item);el('p',v,item);btn(item,'Copiar respuesta',()=>copy(v))}el('small','Son respuestas sugeridas para copiar. No se publican automáticamente en Instagram.',com);
 const full=['PLANIFICACIÓN · '+x.title,'Descripción: '+(x.description||x.imageSubtitle||''),'Fecha: '+(x.date?new Date(x.date).toLocaleDateString('es-AR'):'[Completar]'),'Hora: '+(x.date?new Date(x.date).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}):'[Completar]'),'','CONTENIDO PARA INSTAGRAM',...ig.centralStories.map((st,i)=>'H. Central '+(i+1)+' · '+st.slot+'\\nVisual: '+st.visual+'\\nTexto: '+st.text),'','DESCRIPCIÓN','Título gancho: '+ig.description.title,'Cuerpo: '+ig.description.body,'CTA: '+ig.description.cta,'PD: '+ig.description.disclaimer,'Hashtags: '+ig.description.hashtags,'','GUION ('+ig.script.duration+')',ig.script.text,'','COMENTARIO ANCLADO',ig.community.pinned,...Object.entries(ig.community.replies).map(([k,v])=>'Respuesta '+k+': '+v)].join('\\n');btn(pack,'Copiar ficha completa para Obsidian',()=>copy(full));
}
if(x.plates){const d=el('details',null,a);el('summary','Placas y estructura visual',d);for(const p of x.plates)el('p',p,d)}if(x.url){el('p','Enlace afiliado original',a);btn(a,'Copiar enlace',()=>copy(x.url))}if(x.imagePrompt){const d=el('details',null,a);el('summary','Prompt para generar la imagen',d);el('p',x.imagePrompt,d);btn(d,'Copiar prompt de imagen',()=>copy(x.imagePrompt))}if(x.videoScript||x.videoPrompt){const d=el('details',null,a);el('summary','Guion y dirección del video',d);if(x.videoScript){el('strong','Narración / voz en off',d);const v=el('textarea',null,d);v.value=x.videoScript;v.setAttribute('aria-label','Guion de voz del video');btn(d,'Guardar guion',()=>{x.videoScript=v.value;save()});btn(d,'Copiar guion',()=>copy(x.videoScript))}if(x.videoPrompt){el('strong','Prompt de producción del video',d);el('p',x.videoPrompt,d);btn(d,'Copiar prompt de video',()=>copy(x.videoPrompt))}if(Array.isArray(x.videoScenes)&&x.videoScenes.length){const guide=el('details',d);el('summary','Guía visual por segundo · 30 segundos',guide);for(const [i,sc] of x.videoScenes.entries()){const scene=el('article',null,guide);el('strong','Escena '+(i+1)+' · '+sc.start+'–'+sc.end+' s',scene);el('p','Imagen: '+sc.imagePrompt,scene);el('p','Relato: '+sc.narration,scene);el('p','Subtítulo: '+sc.subtitle,scene);el('p','TITULAR · ESCENA '+(i+1)+': '+sc.headline,scene);el('p','BAJADA · ESCENA '+(i+1)+': '+sc.supportingText,scene);el('p','CTA · ESCENA '+(i+1)+': '+sc.ctaText,scene);btn(scene,'Copiar titular',()=>copy(sc.headline));btn(scene,'Copiar bajada',()=>copy(sc.supportingText));btn(scene,'Copiar CTA',()=>copy(sc.ctaText));btn(scene,'Copiar prompt de esta escena',()=>copy(sc.imagePrompt));btn(scene,sc.finalImageReady?'Editar imagen guardada':'＋ Editar imagen de esta escena',()=>{window.__mlImageScene={postId:x.id,sceneIndex:i};page='Editor de imagen';render();window.scrollTo(0,0)},'ml-video-open')}}}if(!x.videoPrompt||!x.videoScript)btn(a,'Completar material de video con IA',async()=>{if(!aiReady())return alert('Configurá un motor de IA en Ajustes.');const target=event.currentTarget;target.disabled=true;target.textContent='Generando…';try{const out=await gemini('Sos director creativo y guionista de MercadoLinks Argentina. Para esta publicación generá un prompt general de producción, un guion de voz en off natural en español argentino, sin imponer cantidad fija de palabras; la duración se ajustará al audio real generado, y exactamente cinco escenas de seis segundos (0-6, 6-12, 12-18, 18-24, 24-30). Dividí el guion en cinco fragmentos consecutivos. Cada narration debe corresponder a su imagePrompt: la imagen tiene que mostrar la idea concreta que se está diciendo, no una escena genérica. Las cinco imágenes deben tener acciones/composiciones distintas y mantener continuidad del producto, estilo e iluminación. Cada prompt debe ser independiente, vertical 9:16 y sin texto, letras ni números. La imagen debe ocupar toda la composición de manera natural, sin recuadros, placas, banners ni áreas vacías reservadas. Cada subtitle resume su narration. Cada escena también debe incluir headline, supportingText y ctaText: textos breves, distintos y específicos de esa escena, listos para agregarse luego en el editor, sin escribirlos dentro de la imagen. No impongas un mínimo ni máximo de palabras: escribí una narración completa y natural. No inventes precio, descuentos, stock ni características. Devolvé JSON estricto: {"videoPrompt":"","videoScript":"","videoScenes":[{"start":0,"end":6,"imagePrompt":"","narration":"","subtitle":"","headline":"","supportingText":"","ctaText":""},{"start":6,"end":12,"imagePrompt":"","narration":"","subtitle":"","headline":"","supportingText":"","ctaText":""},{"start":12,"end":18,"imagePrompt":"","narration":"","subtitle":"","headline":"","supportingText":"","ctaText":""},{"start":18,"end":24,"imagePrompt":"","narration":"","subtitle":"","headline":"","supportingText":"","ctaText":""},{"start":24,"end":30,"imagePrompt":"","narration":"","subtitle":"","headline":"","supportingText":"","ctaText":""}]}. Producto/tema: '+x.title+'. Copy existente: '+x.text+'.');if(typeof out.videoPrompt!=='string'||typeof out.videoScript!=='string'||!out.videoPrompt.trim()||!out.videoScript.trim()||!Array.isArray(out.videoScenes)||out.videoScenes.length!==5||out.videoScenes.some((sc,i)=>Number(sc.start)!==i*6||Number(sc.end)!==(i+1)*6||!['imagePrompt','narration','subtitle','headline','supportingText','ctaText'].every(k=>typeof sc[k]==='string'&&sc[k].trim())))throw Error('La IA devolvió material incompleto o escenas desincronizadas.');x.videoPrompt=out.videoPrompt;const narrationWords=out.videoScenes.map(sc=>sc.narration).join(' ').trim().split(/\s+/).length;if(!narrationWords)throw Error('La IA devolvió una narración vacía.');x.videoScenes=out.videoScenes.map((sc,i)=>({...sc,imagePrompt:videoBrandGuide+' ESCENA '+(i+1)+' · IDEA CENTRAL: '+x.title+'. REPRESENTAR ESTA NARRACIÓN: “'+sc.narration+'”. '+sc.imagePrompt+' Mantener exactamente el mismo personaje oficial MercadoLinks y la continuidad visual de la secuencia. Estilo cómic publicitario, paleta amarilla y negra, vertical 9:16. NO incluir texto, letras, números, palabras, marcas de agua ni precios. NO reservar espacios para textos ni agregar recuadros, cajas, placas, banners, globos, cintillos, carteles o marcos. Crear una ilustración completa y limpia de borde a borde.'}));x.videoScript=x.videoScenes.map(sc=>sc.narration).join(' ');save();render()}catch(e){alert('No se pudo completar: '+e.message);target.disabled=false;target.textContent='Completar material de video con IA'}},'ml-video-open');btn(a,'Crear video con esta publicación',()=>{window.__mlVideoDraft={id:x.id,title:x.title,prompt:x.videoPrompt||('Video publicitario sobre '+x.title),script:x.videoScript||'',imagePrompt:x.imagePrompt||'',scenes:x.videoScenes||[],channel:x.channel};page='Editor de video';render();window.scrollTo(0,0)},'ml-video-open');if(x.status==='Borrador')btn(a,'Aprobar',()=>{if(t.value!==x.text)return alert('Guardá la edición primero');x.status='Aprobado';save();render()});if(x.status==='Aprobado')btn(a,'Marcar publicado',()=>{if(confirm('¿Ya lo publicaste manualmente?')){x.status='Publicado';save();render()}});btn(a,'Eliminar',()=>remove('posts',x.id),'danger')}if(!db.posts.length)el('p','Todavía no hay publicaciones. Creá una desde Plan semanal.',main)}
if(page==='Ajustes'){const offline=el('article',null,main);el('h3','Funcionamiento sin conexión',offline);el('p','La aplicación guarda una copia local de tus datos en IndexedDB y mantiene una copia rápida en el almacenamiento del navegador. Los archivos principales y recursos de voz se almacenan para poder abrir y editar sin internet. Gemini y los servicios externos siguen requiriendo conexión.',offline);const offlineInfo=el('p','Comprobando almacenamiento…',offline);offlineInfo.setAttribute('aria-live','polite');async function inspectOffline(){const online=navigator.onLine;let usage='No disponible';try{const estimate=await navigator.storage?.estimate?.();if(estimate){const used=(estimate.usage||0)/1048576,quota=(estimate.quota||0)/1048576;usage=used.toFixed(1)+' MB usados de '+quota.toFixed(0)+' MB estimados'}}catch{}let sw='No registrado';try{sw=navigator.serviceWorker?.controller?'Activo y controlando esta página':'Registrado; falta controlar esta página o recargar'}catch{}offlineInfo.textContent=(online?'Con conexión':'Sin conexión')+' · Service Worker: '+sw+' · Almacenamiento: '+usage}btn(offline,'Comprobar estado del dispositivo',inspectOffline);btn(offline,'Solicitar protección del almacenamiento',async()=>{if(!navigator.storage?.persist){offlineInfo.textContent='Este navegador no permite solicitar almacenamiento persistente. Evitá borrar los datos del sitio.';return}try{const granted=await navigator.storage.persist();offlineInfo.textContent=granted?'El navegador concedió almacenamiento persistente.':'El navegador no concedió almacenamiento persistente; puede aplicar sus propias reglas de limpieza.'}catch(error){offlineInfo.textContent='No se pudo consultar la protección: '+error.message}});inspectOffline();const panel=el('article',null,main);el('h3','Apariencia',panel);const l=el('label','Tema de la aplicación',panel);l.className='theme-control';const sel=el('select',null,l);for(const [v,t] of [['auto','Automático (sistema)'],['light','Claro'],['dark','Oscuro']]){const o=el('option',t,sel);o.value=v}sel.value=theme;sel.onchange=()=>{theme=sel.value;try{localStorage.setItem(themeKey,theme)}catch{}applyTheme()};const brand=el('article',null,main);el('h3','Identidad tipográfica oficial',brand);el('p','MercadoLinks usa Archivo Black para titulares y Archivo para bajadas y llamadas a la acción. Esta configuración queda guardada en los datos locales y se incorpora a los prompts de contenido diario y campañas.',brand);const sample=el('div','MERCADOLINKS · Archivo Black / Archivo',brand);sample.style.fontFamily='Archivo, sans-serif';sample.style.fontWeight='800';sample.style.fontSize='22px';const ai=el('article',null,main);el('h3','Motores de inteligencia artificial',ai);el('p','Elegí qué motor utilizar para generar publicaciones, campañas y guiones. Ollama procesa las solicitudes directamente en esta PC; Gemini continúa utilizando el backend seguro de Vercel.',ai);const providerLabel=el('label','Motor activo',ai);const provider=el('select',null,providerLabel);for(const [v,t] of [['gemini','Gemini · nube'],['ollama','Ollama · local en esta PC']]){const o=el('option',t,provider);o.value=v}provider.value=aiProvider;const modelLabel=el('label','Modelo local de Ollama',ai);const modelSelect=el('select',null,modelLabel);const msg=el('p','',ai);msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');function syncProviderUI(){modelLabel.hidden=aiProvider!=='ollama';provider.value=aiProvider}provider.onchange=()=>{aiProvider=provider.value;try{localStorage.setItem('ml-ai-provider',aiProvider)}catch{}syncProviderUI();geminiPanel.hidden=aiProvider!=='gemini';msg.textContent=aiProvider==='ollama'?'Ollama seleccionado. La generación se ejecutará en esta PC.':'Gemini seleccionado. Se utilizará el backend de Vercel.'};modelSelect.onchange=()=>{ollamaModel=modelSelect.value;try{localStorage.setItem('ml-ollama-model',ollamaModel)}catch{}};syncProviderUI();btn(ai,'Detectar modelos instalados',async()=>{msg.textContent='Consultando Ollama...';try{const r=await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();const models=data.models||[];if(!models.length)throw Error('Ollama respondió, pero no hay modelos instalados.');modelSelect.replaceChildren();for(const m of models){const o=el('option',m.name,modelSelect);o.value=m.name}if(models.some(m=>m.name===ollamaModel))modelSelect.value=ollamaModel;else modelSelect.selectedIndex=0;ollamaModel=modelSelect.value;try{localStorage.setItem('ml-ollama-model',ollamaModel)}catch{}msg.textContent='Ollama conectado. Modelos encontrados: '+models.map(m=>m.name).join(', ')}catch(e){msg.textContent='No se pudo detectar Ollama. '+e.message+' Si aparece un error CORS, configurá OLLAMA_ORIGINS y reiniciá Ollama.'}});btn(ai,'Probar motor seleccionado',async()=>{if(aiProvider==='gemini'){geminiKey=ki.value.trim();if(!geminiKey){msg.textContent='Ingresá STUDIO_ACCESS_KEY.';return}}msg.textContent='Probando '+(aiProvider==='ollama'?'Ollama':'Gemini')+'...';try{if(aiProvider==='ollama'){const r=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:ollamaModel,prompt:'Respondé exactamente: MercadoLinks Studio funciona correctamente.',stream:false,options:{temperature:0,num_predict:48}}),signal:AbortSignal.timeout(60000)});if(!r.ok){let detail='';try{detail=(await r.json()).error||''}catch{}throw Error('Ollama HTTP '+r.status+(detail?' · '+detail:''))}const data=await r.json();if(!String(data.response||'').trim())throw Error('Ollama respondió sin contenido.');window.__mlOllamaUsage={model:data.model,total_duration:data.total_duration,load_duration:data.load_duration,prompt_eval_count:data.prompt_eval_count,eval_count:data.eval_count};msg.textContent='Ollama funciona correctamente · '+(data.model||ollamaModel)+' · Respuesta: '+String(data.response).trim().slice(0,180)}else{const result=await gemini('Respondé exclusivamente JSON: {"ok":true,"motor":"gemini"}');msg.textContent='Conexión correcta. Respuesta recibida: '+JSON.stringify(result)}}catch(e){msg.textContent=e.message}});const geminiPanel=el('div',null,ai);geminiPanel.hidden=aiProvider!=='gemini';el('h4','Acceso a Gemini',geminiPanel);el('p','La API Key de Google se configura únicamente en Vercel. Aquí ingresá STUDIO_ACCESS_KEY, que autoriza a esta aplicación a usar el backend. La clave queda solo en memoria durante esta sesión.',geminiPanel);const kl=el('label','Clave de acceso de Studio',geminiPanel);const ki=el('input',null,kl);ki.type='password';ki.autocomplete='off';ki.placeholder='Pegá STUDIO_ACCESS_KEY';ki.value=geminiKey;btn(geminiPanel,'Guardar clave para esta sesión',()=>{geminiKey=ki.value.trim();msg.textContent=geminiKey?'Clave de acceso de Studio cargada.':'Ingresá la clave de acceso.'});btn(geminiPanel,'Olvidar clave',()=>{geminiKey='';ki.value='';msg.textContent='Clave eliminada de la sesión.'});link(geminiPanel,'https://aistudio.google.com/apikey','Administrar API Key de Google (solo Vercel)');el('p','Datos locales de este navegador. Exportá respaldos antes de borrar datos o cambiar de dispositivo.',main);btn(main,'Exportar respaldo',()=>{const a=document.createElement('a');const u=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));a.href=u;a.download='mercadolinks-respaldo.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)});const i=el('input',null,main);i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{const d=JSON.parse(await i.files[0].text());for(const k of ['products','lists','posts','radar'])if(!Array.isArray(d[k])||d[k].some(x=>!x||typeof x.id!=='string'))throw Error();if(confirm('¿Reemplazar todos los datos locales con este respaldo?')){db=d;save();render()}}catch{alert('Respaldo inválido')}};el('p','Editor de video disponible: fotos, narración con 30 voces, velocidad ajustable y subtítulos. Generación de clips con movimiento real por IA, música y sincronización en la nube: pendientes.',main)}
}
const networkIndicator=el('small','● Con conexión',document.querySelector('header'));networkIndicator.id='ml-network-status';networkIndicator.setAttribute('role','status');networkIndicator.setAttribute('aria-live','polite');networkIndicator.style.cssText='display:block;font-size:12px;font-weight:800;margin-top:5px;color:#20232b';function updateNetworkStatus(){const online=navigator.onLine;networkIndicator.textContent=online?'● Con conexión':'● Sin conexión · Modo local';networkIndicator.style.opacity=online?'0.78':'1'}window.addEventListener('online',updateNetworkStatus);window.addEventListener('offline',updateNetworkStatus);updateNetworkStatus();
async function bootStudio(){if(!hasLocalData){const restored=await readSnapshot();if(restored){db=restored;db.brand=db.brand||{fontFamily:'Archivo',headlineFont:'Archivo Black'};console.info('[MercadoLinks] Datos recuperados desde IndexedDB.')}}save();render();if('serviceWorker'in navigator){try{await navigator.serviceWorker.register('./sw.js');console.info('[MercadoLinks] Service Worker registrado')}catch(error){console.error('[MercadoLinks] No se pudo registrar el Service Worker:',error)}}}
bootStudio();