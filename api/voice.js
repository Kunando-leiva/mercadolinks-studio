module.exports=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
const secret=process.env.STUDIO_ACCESS_KEY,key=process.env.GEMINI_API_KEY;
if(!secret||!key)return res.status(503).json({error:'Faltan GEMINI_API_KEY o STUDIO_ACCESS_KEY en Vercel'});
const supplied=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+secret);
if(supplied.length!==expected.length||!require('node:crypto').timingSafeEqual(supplied,expected))return res.status(401).json({error:'Clave de acceso incorrecta'});
const {text,voice='Kore',style='clear and friendly'}=req.body||{};
if(typeof text!=='string'||!text.trim()||text.length>1800)return res.status(400).json({error:'El guion debe tener hasta 1800 caracteres'});
if(!['Zephyr','Puck','Charon','Kore','Fenrir','Leda','Orus','Aoede','Callirrhoe','Autonoe','Enceladus','Iapetus','Umbriel','Algieba','Despina','Erinome','Algenib','Rasalgethi','Laomedeia','Achernar','Alnilam','Schedar','Gacrux','Pulcherrima','Achird','Zubenelgenubi','Vindemiatrix','Sadachbia','Sadaltager','Sulafat'].includes(voice))return res.status(400).json({error:'Voz no válida'});
const model=process.env.GEMINI_TTS_MODEL||'gemini-2.5-flash-preview-tts';
try{
const upstream=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:'Read the following script exactly as written in natural Spanish with an Argentine accent. Vocal style: '+String(style).slice(0,120)+'. Do not add or remove words. Script: '+text.trim()}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:voice}}}}}),signal:AbortSignal.timeout(55000)});
const payload=await upstream.json();if(!upstream.ok)return res.status(upstream.status).json({error:payload.error?.message||'Gemini no pudo generar la voz'});
const part=payload.candidates?.[0]?.content?.parts?.find(p=>p.inlineData?.data||p.inline_data?.data),encoded=part?.inlineData?.data||part?.inline_data?.data;if(!encoded)throw Error('Gemini no devolvió audio');
const pcm=Buffer.from(encoded,'base64'),header=Buffer.alloc(44),rate=24000;header.write('RIFF',0);header.writeUInt32LE(36+pcm.length,4);header.write('WAVE',8);header.write('fmt ',12);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
return res.status(200).json({audio:Buffer.concat([header,pcm]).toString('base64'),mimeType:'audio/wav'});
}catch(e){return res.status(504).json({error:e.message==='Gemini no devolvió audio'?e.message:'Error o timeout generando la voz'});}
};