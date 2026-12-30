module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Vary','Authorization');
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const secret=process.env.STUDIO_ACCESS_KEY;
 const apiKey=process.env.GROQ_API_KEY;
 if(!secret||!apiKey)return res.status(503).json({error:'Faltan STUDIO_ACCESS_KEY o GROQ_API_KEY en Vercel'});
 const supplied=req.headers.authorization||'';
 const expected='Bearer '+secret;
 const a=Buffer.from(supplied),b=Buffer.from(expected);
 if(a.length!==b.length||!require('node:crypto').timingSafeEqual(a,b))return res.status(401).json({error:'Clave de acceso incorrecta'});
 const {prompt,model='openai/gpt-oss-120b',maxOutputTokens=1500,temperature=0.7}=req.body||{};
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>30000)return res.status(400).json({error:'Prompt inválido o demasiado grande'});
 const allowed=new Set(['openai/gpt-oss-120b','openai/gpt-oss-20b','qwen/qwen3.8-27b']);
 if(!allowed.has(model))return res.status(400).json({error:'Modelo no permitido'});
 const maxTokens=Math.max(128,Math.min(6000,Math.floor(Number(maxOutputTokens)||1500)));
 const temp=Math.max(0,Math.min(1,Number.isFinite(Number(temperature))?Number(temperature):0.7));
 try{
  const upstream=await fetch('https://api.groq.com/openai/v1/chat/completions',{
   method:'POST',
   headers:{'Content-Type':'application/json','Authorization':'Bearer '+apiKey},
   body:JSON.stringify({model,messages:[{role:'user',content:prompt+'\\n\\nRespondé exclusivamente con un objeto JSON válido, sin Markdown ni texto fuera del JSON.'}],temperature:temp,max_completion_tokens:maxTokens,response_format:{type:'json_object'},...(model.startsWith('openai/gpt-oss-')?{reasoning_format:'hidden',reasoning_effort:'low'}:{})}),
   signal:AbortSignal.timeout(55000)
  });
  const payload=await upstream.json();
  if(!upstream.ok){const retryHeader=Number(upstream.headers.get('retry-after'));const resetHeader=String(upstream.headers.get('x-ratelimit-reset-tokens')||'');const resetMatch=resetHeader.match(/([0-9.]+)(ms|s|m)?/i);let retryAfterMs=Number.isFinite(retryHeader)&&retryHeader>0?retryHeader*1000:0;if(!retryAfterMs&&resetMatch){const amount=Number(resetMatch[1]);const unit=(resetMatch[2]||'s').toLowerCase();retryAfterMs=amount*(unit==='ms'?1:unit==='m'?60000:1000)}if(upstream.status===429&&!retryAfterMs)retryAfterMs=2000;return res.status(upstream.status).json({error:payload?.error?.message||'Groq API respondió HTTP '+upstream.status,code:payload?.error?.code||null,retryAfterMs:Math.min(60000,Math.max(1000,retryAfterMs))})}
  const content=payload?.choices?.[0]?.message?.content;
  if(typeof content!=='string'||!content.trim())return res.status(502).json({error:'Groq devolvió una respuesta vacía'});
  let parsed;try{parsed=JSON.parse(content)}catch{return res.status(502).json({error:'Groq no devolvió JSON válido'})}
  return res.status(200).json({result:parsed,usage:payload.usage||null,model:payload.model||model});
 }catch(error){return res.status(504).json({error:'Groq timeout or network error'})}
};