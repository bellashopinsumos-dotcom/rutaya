import {reservations,type State} from "./model";
const endpoint="https://astreon-estelar-28.blissfulberet4.chatgpt.site/api/sync/rutaya";
type Projection={key:string;revision:number;products:{id:string;sku:string;name:string;brand:string;category:string;size:string;description:string;price:number;stock:number;active:boolean}[]};
let pending:Projection|null=null,busy=false,retry=0,timer:ReturnType<typeof setTimeout>|undefined,sent:{key:string;revision:number}|null=null,message="";
let pairKey=typeof location!=="undefined"?location.hash.match(/^#astreon-sync=([a-f0-9]{64})$/)?.[1]||"":"";
if(pairKey)history.replaceState(null,"",location.pathname+location.search);
export function takeAstreonPair(){const p=pairKey;pairKey="";return p}
export function astreonStatusText(){return message}
function status(v:string){message=v;const el=document.getElementById("astreon-sync-status");if(el)el.textContent=v}
export function astreonQueue(data:State|undefined,revision:number,force=false){
 if(!data||!Number.isSafeInteger(Number(revision))||!Array.isArray(data.products))return;
 const key=String(data.settings?.astreonSync||"").trim();
 if(!/^[a-f0-9]{64}$/.test(key)){pending=null;status(key?"Clave inválida: copia los 64 caracteres desde ASTRÉON.":"Sin vincular.");return}
 const ver=Number(revision);
 if(!force&&sent?.key===key&&sent.revision>=ver)return;
 if(pending?.key===key&&pending.revision>ver)return;
 const availability=reservations(data);
 const products=data.products.map(p=>({id:String(p.id),sku:String(p.sku||""),name:String(p.name||""),brand:String(p.brand||""),category:String(p.category||""),size:String(p.size||""),description:String(p.description||""),price:Math.max(0,Math.round(Number(p.price)||0)),stock:p.active===false?0:Math.max(0,Math.floor(availability(p).free)),active:p.active!==false}));
 pending={key,revision:ver,products};clearTimeout(timer);status("Sincronización pendiente…");timer=setTimeout(flush,100);
}
async function flush(){
 if(busy||!pending)return;const data=pending;busy=true;
 try{const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","X-Astreon-Sync":data.key},body:JSON.stringify({revision:data.revision,products:data.products}),signal:AbortSignal.timeout(20000)});const result=await response.json();if(!response.ok)throw Error(result.error||"No se pudo sincronizar.");if(pending===data)pending=null;sent={key:data.key,revision:data.revision};retry=0;status("Catálogo sincronizado · "+new Date().toLocaleString("es-CO"))}
 catch(err){status("No se pudo sincronizar. Se reintentará automáticamente. "+(err instanceof Error?err.message:String(err)));retry=Math.min(retry+1,6)}
 finally{busy=false;if(pending){clearTimeout(timer);timer=setTimeout(flush,retry?Math.min(60000,2000*2**retry):100)}}
}
if(typeof window!=="undefined")window.addEventListener("online",()=>{clearTimeout(timer);flush()});
