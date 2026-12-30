import {reservations,type State} from "./model";
const endpoint="https://xpnfdyfnaromfwkontid.supabase.co/functions/v1/astreon-api";
type Projection={proof:string;revision:number;products:{id:string;sku:string;name:string;brand:string;category:string;size:string;description:string;notes:string;line:string;price:number;stock:number;active:boolean}[];photos:{id:string;source:string}[]};
let access="",pending:Projection|null=null,busy=false,retry=0,timer:ReturnType<typeof setTimeout>|undefined,sent:Projection|null=null,message="";
export function setAstreonAccess(proof:string){if(access!==proof){pending=null;sent=null;}access=proof}
export function astreonStatusText(){return message}
function status(v:string){message=v;const el=document.getElementById("astreon-sync-status");if(el)el.textContent=v}
async function api(path:string,payload:any,proof=access){if(!proof)throw Error("Abre RutaYa en un dispositivo vinculado a la nube.");
 const r=await fetch(endpoint+path,{method:"POST",headers:{"Content-Type":"application/json","X-Ruta-Access":proof},body:JSON.stringify(payload),signal:AbortSignal.timeout(25000),cache:"no-store"});const j=await r.json();if(!r.ok)throw Error(j.error||"Error de conexión.");return j;
}
export function astreonAdmin(){return api("/api/admin",{})}
export function astreonRequest(payload:any){return api("/api/request",payload)}
export function astreonSettings(whatsapp:string){return api("/api/settings",{whatsapp})}
export function astreonQueue(data:State|undefined,revision:number,force=false){
 if(!access){status("Vincula este dispositivo a RutaYa para publicar.");return}
 if(!data||!Number.isSafeInteger(Number(revision))||!Array.isArray(data.products))return;
 const ver=Number(revision);
 if(!force&&sent?.proof===access&&sent.revision>=ver)return;
 if(pending?.proof===access&&pending.revision>ver)return;
 const availability=reservations(data);
 const products=data.products.map(p=>({id:"ruta-"+String(p.id),sku:String(p.sku||""),name:String(p.name||""),brand:String(p.brand||""),category:String(p.category||""),size:String(p.size||""),description:String(p.description||""),styling:p.styling||{},notes:String(p.olfactoryNotes||""),line:p.astreonLine==="Original premium"?"Original premium":"Importada 1.1",price:Math.max(0,Math.round(Number(p.price)||0)),stock:p.active===false?0:Math.max(0,Math.floor(availability(p).free)),active:p.active!==false}));
 const next:Projection={proof:access,revision:ver,products,photos:data.products.map(p=>({id:"ruta-"+String(p.id),source:String(p.photo||"")}))};
 // Notes, payments and other ERP-only edits should not re-upload the catalog.
 if(!force&&sameProjection(pending||sent,next))return;
 pending=next;clearTimeout(timer);status("Actualizando catálogo…");timer=setTimeout(flush,100);
}
export function sameProjection(a:Projection|null,b:Projection){
 return !!a&&a.proof===b.proof&&a.photos.length===b.photos.length&&
  a.photos.every((p,i)=>p.id===b.photos[i].id&&p.source===b.photos[i].source)&&
  JSON.stringify(a.products)===JSON.stringify(b.products);
}
async function hash(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("")}
async function optimize(source:string){if(!/^data:image\/(jpeg|png|webp);base64,/.test(source))return "";
 const image=new Image();image.src=source;await image.decode();const canvas=document.createElement("canvas");const scale=Math.min(1,720/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext("2d")!;ctx.drawImage(image,0,0,canvas.width,canvas.height);let value=canvas.toDataURL("image/webp",.78);
 if(value.length>330000)value=canvas.toDataURL("image/webp",.48);if(value.length>350000){canvas.width=Math.round(canvas.width/2);canvas.height=Math.round(canvas.height/2);canvas.getContext("2d")!.drawImage(image,0,0,canvas.width,canvas.height);value=canvas.toDataURL("image/webp",.55)}
 if(value.length>350000||!/^data:image\/(jpeg|png|webp);base64,/.test(value))throw Error("No se pudo optimizar una foto.");return value;
}
async function flush(){
 if(busy||!pending)return;const data=pending;busy=true;
 try{const result=await api("/api/sync",{revision:data.revision,products:data.products},data.proof);if(!result.ignored){for(const p of data.photos){if(pending!==data||access!==data.proof)break;const source=p.source&&/^data:image\/(jpeg|png|webp);base64,/.test(p.source)?p.source:"";const ph=source?await hash(source):"";if((result.photos?.[p.id]||"")===ph)continue;await api("/api/photo",{id:p.id,revision:data.revision,hash:ph,photo:source?await optimize(source):""},data.proof)}}if(pending===data)pending=null;sent=result.ignored?null:data;retry=0;status(result.ignored?"Catálogo actualizado por otro dispositivo.":"Catálogo sincronizado · "+new Date().toLocaleString("es-CO"))}
 catch(err){status("Reintentando conexión. "+(err instanceof Error?err.message:String(err)));retry=Math.min(retry+1,6)}
 finally{busy=false;if(pending){clearTimeout(timer);timer=setTimeout(flush,retry?Math.min(60000,2000*2**retry):100)}}
}
if(typeof window!=="undefined")window.addEventListener("online",()=>{clearTimeout(timer);flush()});
