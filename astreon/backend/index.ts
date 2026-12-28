const origin="https://bellashopinsumos-dotcom.github.io";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, X-Ruta-Access","Vary":"Origin"};
const headers={...cors,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const json=(v:unknown,status=200)=>Response.json(v,{status,headers});
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const messages:Record<string,[number,string]>={denied:[401,"Abre RutaYa en un dispositivo vinculado."],invalid:[400,"Revisa los datos enviados."],not_found:[404,"Registro no encontrado."],stock:[409,"La disponibilidad cambió. Revisa tu bolsa."],stale:[409,"Se actualizó el inventario. Reintentaremos."]};
Deno.serve(async(req:Request)=>{
 try{
 const url=new URL(req.url),path=url.pathname.replace(/^.*?\/astreon-api(?=\/|$)/,"");
 const o=req.headers.get("Origin");
 if(o&&o!==origin)return json({error:"Origen no autorizado."},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 const actions:Record<string,string>={"GET /api/catalog":"catalog","POST /api/order":"order","POST /api/interest":"interest","POST /api/sync":"sync","POST /api/photo":"photo","POST /api/admin":"admin","POST /api/settings":"settings","POST /api/request":"request"};
 const media=path.match(/^\/media\/(ruta-[a-zA-Z0-9_-]{1,80})\/([a-f0-9]{64})$/);
 const act=media&&req.method==="GET"?"media":actions[req.method+" "+path];
 if(!act)return json({error:"No encontrado."},404);
 const privateAct=!["catalog","interest","order","media"].includes(act);
 const proof=privateAct?req.headers.get("X-Ruta-Access")||"":"";
 if(privateAct&&!/^[a-f0-9]{64}$/.test(proof))return json({error:messages.denied[1]},401);
 let payload:any=media?{id:media[1],hash:media[2]}:{};
 if(req.method==="POST"){
   const body=await req.text();if(body.length>2_000_000)return json({error:"Solicitud demasiado grande."},413);
   try{payload=JSON.parse(body);if(!payload||Array.isArray(payload)||typeof payload!=="object")throw Error()}catch{return json({error:"Datos inválidos."},400)}
 }
 if(act==="interest"||act==="order")payload.bucket=await hash((req.headers.get("x-forwarded-for")||req.headers.get("cf-connecting-ip")||"unknown").split(",")[0]+"|"+new Date().toISOString().slice(0,10));
 const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!base||!key)return json({error:"Servidor no configurado."},503);
 const r=await fetch(base+"/rest/v1/rpc/astreon_backend_v1",{method:"POST",headers:{"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({act,proof,payload})});
 const data=await r.json();
 if(!r.ok){const m=messages[data.message];return json({error:m?.[1]||"No se pudo completar la operación."},m?.[0]||500)}
 if(data?.error)return json({error:data.error},data.code||400);
 if(act==="media"){const m=String(data.photo).match(/^data:(image\/(?:jpeg|webp|png));base64,(.+)$/);if(!m)return json({error:"Foto no disponible."},404);return new Response(Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0)),{headers:{...cors,"Content-Type":m[1],"Cache-Control":"public, max-age=86400","X-Content-Type-Options":"nosniff"}})}
 return json(data);
 }catch{return json({error:"No se pudo completar la operación. Intenta de nuevo."},500)}
});
