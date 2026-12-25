export type Product={id:string;name:string;sku:string;barcode:string;brand:string;category:string;description:string;size:string;photo:string;cost:number;price:number;stock:number;reserved:number;testers:number;damaged:number;minStock:number;active:boolean};
export type Line={productId:string;qty:number;unitCost:number};
export type Expense={id:string;label:string;amount:number};
export type Purchase={method?:string;due?:string;id:string;number:string;date:string;supplier:string;status:"Pendiente"|"En tránsito"|"Recibido"|"Cancelado";lines:Line[];expenses:Expense[];allocation:"unit"|"value";notes:string;receivedAt?:string};
export type Sale={internalNote?:string;due?:string;cash?:number;historical?:boolean;exception?:string;voidReason?:string;buyer?:string;id:string;number:string;date:string;customer:string;method:string;lines:{productId:string;name:string;qty:number;price:number;cost:number;base?:number;sku?:string}[];total:number;cost:number;status:"Confirmada"|"Anulada";type:"Venta"|"Cotización";notes:string};
export type Contact={id:string;type:"Cliente"|"Proveedor";name:string;document:string;phone:string;email:string;address:string;notes:string};
export type Transaction={loan?:boolean;due?:string;id:string;date:string;type:"Ingreso"|"Egreso";category:string;description:string;amount:number;method:string};
export type Movement={id:string;date:string;productId:string;kind:string;qty:number;note:string};
export type State={payments?:Payment[];settings:{name:string;nit:string;phone:string;email:string;address:string;target:number;floor:number;rounding:number;roundMode:"nearest"|"up";prefix:string;receiptNote:string;logo:string};products:Product[];purchases:Purchase[];sales:Sale[];contacts:Contact[];transactions:Transaction[];movements:Movement[];audit:{date:string;event:string}[]};
export const empty:State={settings:{name:"Mi Negocio ERP",nit:"",phone:"",email:"",address:"",target:42,floor:40,rounding:1000,roundMode:"nearest",prefix:"V",receiptNote:"Gracias por tu compra.",logo:""},products:[],purchases:[],sales:[],contacts:[],transactions:[],movements:[],audit:[]};
export const uid=()=>crypto.randomUUID();
export const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
export const money=(n:number,d=0)=>new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:d,minimumFractionDigits:d}).format(Number.isFinite(n)?n:0);
export const sum=(x:number[])=>x.reduce((a,b)=>a+b,0);
export const gross=(price:number,cost:number)=>price>0?(price-cost)/price*100:0;
export const priceRule=(cost:number,s:State["settings"])=>{
 const unit=Math.max(1,s.rounding);const raw=cost/(1-s.target/100);const minRaw=cost/(1-s.floor/100);
 const min=Math.ceil(minRaw/unit-1e-10)*unit;
 const target=Math.max(min,(s.roundMode==="up"?Math.ceil(raw/unit-1e-10):Math.round(raw/unit))*unit);
 return {raw,minRaw,target,min};
};
export function allocate(p:Purchase){
 const goods=sum(p.lines.map(l=>l.qty*l.unitCost)),expenses=sum(p.expenses.map(e=>e.amount)),units=sum(p.lines.map(l=>l.qty));
 const weights=p.lines.map(l=>p.allocation==="value"&&goods>0?l.qty*l.unitCost:l.qty);
 const weight=sum(weights);let used=0,cumulative=0;
 const lines=p.lines.map((l,i)=>{cumulative+=weights[i];const allotted=weight>0?(i===p.lines.length-1?expenses:Math.round(expenses*cumulative/weight*100)/100):0;const share=allotted-used;used=allotted;return {...l,share,landed:l.qty>0?l.unitCost+share/l.qty:0, total:l.qty*l.unitCost+share}});
 return {goods,expenses,units,total:goods+expenses,lines,unitExpense:units?expenses/units:0};
}
export const productBlank=():Product=>({id:uid(),name:"",sku:"",barcode:"",brand:"",category:"",description:"",size:"",photo:"",cost:0,price:0,stock:0,reserved:0,testers:0,damaged:0,minStock:2,active:true});
export const purchaseBlank=(n:number):Purchase=>({id:uid(),number:"OC-"+String(n).padStart(4,"0"),date:today(),supplier:"",status:"Pendiente",lines:[],expenses:[],allocation:"unit",notes:""});

export type Payment={advance?:boolean;balanceAfter?:number;id:string;source:string;date:string;amount:number;method:string;note:string;voided?:string}
export const paid=(data:State,id:string)=>sum((data.payments||[]).filter(p=>p.source===id&&!p.voided).map(p=>p.amount))

// Las reservas manuales son independientes. Una cotización deja de apartar
// unidades en cuanto cambia a venta o se anula, incluso en datos anteriores.
export function reservations(data:State, except?:string) {
 const held=new Map<string,{doc:Sale;qty:number}[]>()
 for(const doc of data.sales){
  if(doc.id===except||doc.type!=="Cotización"||doc.status!=="Confirmada")continue
  for(const l of doc.lines){
   const list=held.get(l.productId)??[]
   list.push({doc,qty:l.qty})
   held.set(l.productId,list)
  }
 }
 return (p:Product)=>{
  const quotes=held.get(p.id)??[],quoted=sum(quotes.map(x=>x.qty))
  const demand=p.reserved+quoted
  const reserved=Math.min(p.stock,demand), free=p.stock-reserved
  const shortage=demand-reserved
  const label=shortage?"Revisar":!p.stock?"Agotado":!free?"Reservado":!p.active?"Inactivo":reserved?"Parcial":"Disponible"
  return {quotes,quoted,reserved,free,shortage,label}
 }
}


// Corrige solo importes de un comprobante interno confirmado. No toca existencias,
// productos, movimientos ni abonos; el cambio de total requiere no tener cobros activos.
export function correctSaleAmounts(data:State,id:string,draft:{price:string;cost:string}[],reason:string){
 const doc=data.sales.find(s=>s.id===id);
 if(!doc||doc.type!=="Venta"||doc.status!=="Confirmada")throw Error("La venta ya no está disponible para corregir.");
 if(!reason.trim())throw Error("Indica el motivo de la corrección.");
 if(!draft.length||draft.length!==doc.lines.length)throw Error("No se pueden cambiar productos ni cantidades aquí.");
 const lines=doc.lines.map((l,i)=>{
  const price=Number(draft[i].price),cost=Number(draft[i].cost);
  if(!draft[i].price.trim()||!Number.isSafeInteger(price)||price<=0||!draft[i].cost.trim()||!Number.isFinite(cost)||cost<0)throw Error("Revisa el precio y costo unitario de "+l.name+".");
  return {...l,price,cost,base:price===l.price?l.base:price};
 });
 const total=sum(lines.map(l=>l.qty*l.price)),cost=sum(lines.map(l=>l.qty*l.cost));
 if(!Number.isSafeInteger(total)||total<=0||!Number.isFinite(cost))throw Error("El total o costo no es válido.");
 if(total!==doc.total&&(data.payments||[]).some(p=>p.source===id&&!p.voided))throw Error("Esta venta tiene abonos activos. No puedes cambiar su total sin revisar primero los cobros.");
 if(lines.every((l,i)=>l.price===doc.lines[i].price&&l.cost===doc.lines[i].cost))throw Error("No hay cambios para guardar.");
 const detail=lines.map((l,i)=>l.name+": precio "+money(doc.lines[i].price)+" → "+money(l.price)+", costo "+money(doc.lines[i].cost,2)+" → "+money(l.cost,2)).join(" · ");
 const event="Corrección de importes "+doc.number+" · Total "+money(doc.total)+" → "+money(total)+" · Costo "+money(doc.cost,2)+" → "+money(cost,2)+" · "+detail+(total!==doc.total&&doc.cash!=null?" · Efectivo original registrado: "+money(doc.cash):"")+" · Motivo: "+reason.trim();
 const sale:Sale={...doc,lines,total,cost, ...(total!==doc.total?{cash:undefined}:{}),internalNote:[doc.internalNote,"Corrección de importes: "+reason.trim()].filter(Boolean).join(" · ")};
 return {sale,state:{...data,sales:data.sales.map(s=>s.id===id?sale:s)},event};
}
