export type Product={styling?:Record<string,any>;astreonLine?:"Importada 1.1"|"Original premium";olfactoryNotes?:string;id:string;name:string;sku:string;barcode:string;brand:string;category:string;description:string;size:string;photo:string;cost:number;price:number;stock:number;reserved:number;testers:number;damaged:number;minStock:number;active:boolean};
export type Line={productId:string;qty:number;unitCost:number};
export type Expense={id:string;label:string;amount:number};
export type Purchase={method?:string;due?:string;id:string;number:string;date:string;supplier:string;status:"Pendiente"|"En tránsito"|"Recibido"|"Cancelado";lines:Line[];expenses:Expense[];allocation:"unit"|"value";notes:string;receivedAt?:string};
export type Sale={internalNote?:string;due?:string;cash?:number;historical?:boolean;exception?:string;voidReason?:string;buyer?:string;id:string;number:string;date:string;customer:string;method:string;lines:{productId:string;name:string;qty:number;price:number;cost:number;base?:number;sku?:string}[];total:number;cost:number;status:"Confirmada"|"Anulada";type:"Venta"|"Cotización";notes:string};
export type Contact={id:string;type:"Cliente"|"Proveedor";name:string;document:string;phone:string;email:string;address:string;notes:string};
export type Transaction={loan?:boolean;due?:string;id:string;date:string;type:"Ingreso"|"Egreso";category:string;description:string;amount:number;method:string};
export type Movement={id:string;date:string;productId:string;kind:string;qty:number;note:string};
export type State={payments?:Payment[];settings:{astreonSync?:string;name:string;nit:string;phone:string;email:string;address:string;target:number;floor:number;rounding:number;roundMode:"nearest"|"up";prefix:string;receiptNote:string;logo:string};products:Product[];purchases:Purchase[];sales:Sale[];contacts:Contact[];transactions:Transaction[];movements:Movement[];audit:{date:string;event:string}[]};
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


// Corrección contable de una compra recibida. El ingreso físico y los costos
// históricos de inventario/ventas siguen intactos; Finanzas lee el nuevo importe.
export function correctReceivedPurchase(data:State,draft:Purchase,reason:string){
 const old=data.purchases.find(p=>p.id===draft.id);
 if(!old||old.status!=="Recibido")throw Error("La compra no está recibida o ya no existe.");
 if(!reason.trim())throw Error("Indica el motivo de la corrección.");
 if(draft.status!==old.status||draft.number!==old.number||draft.date!==old.date||draft.receivedAt!==old.receivedAt)throw Error("No se puede cambiar la recepción ni las fechas en una corrección financiera.");
 if(!draft.lines.length||draft.lines.length!==old.lines.length||draft.lines.some((l,i)=>l.productId!==old.lines[i].productId||l.qty!==old.lines[i].qty))throw Error("Los productos y las cantidades recibidas se mantienen. Usa Inventario para ajustar existencias.");
 if(draft.lines.some(l=>!Number.isFinite(l.unitCost)||l.unitCost<0)||draft.expenses.some(e=>!e.label.trim()||!Number.isFinite(e.amount)||e.amount<0))throw Error("Revisa los costos y gastos; deben ser valores no negativos y tener concepto.");
 if(!["unit","value"].includes(draft.allocation))throw Error("Distribución de gastos inválida.");
 if(draft.method==="Crédito"&&draft.due&&draft.due<(draft.receivedAt||draft.date))throw Error("El vencimiento debe ser igual o posterior a la recepción.");
 const before=allocate(old),after=allocate(draft),previousMethod=old.method||"Contado",method=draft.method||"Contado";
 if(!Number.isFinite(after.total)||after.total<0)throw Error("Costo total inválido.");
 const amountChanged=Math.abs(before.total-after.total)>0.000001;
 if((amountChanged||method!==previousMethod)&&(data.payments||[]).some(p=>p.source===old.id&&!p.voided))throw Error("La compra tiene abonos activos. Revisa sus pagos en Finanzas antes de cambiar el importe o medio de pago.");
 const purchase:Purchase={...old,supplier:draft.supplier,method,due:method==="Crédito"?draft.due:undefined,lines:draft.lines.map(l=>({...l})),expenses:draft.expenses.map(e=>({...e,label:e.label.trim()})),allocation:draft.allocation,notes:draft.notes};
 const changes=JSON.stringify({supplier:old.supplier,method:previousMethod,due:old.due||"",lines:old.lines,expenses:old.expenses,allocation:old.allocation,notes:old.notes})!==JSON.stringify({supplier:purchase.supplier,method,due:purchase.due||"",lines:purchase.lines,expenses:purchase.expenses,allocation:purchase.allocation,notes:purchase.notes});
 if(!changes)throw Error("No hay cambios para guardar.");
 const detail=old.lines.map((l,i)=>(data.products.find(p=>p.id===l.productId)?.name||l.productId)+": "+money(l.unitCost,2)+" → "+money(purchase.lines[i].unitCost,2)).join(" · ");
 const expenses=(p:Purchase)=>p.expenses.map(e=>e.label+" "+money(e.amount,2)).join(", ")||"Sin gastos";
 const event="Corrección de compra "+old.number+" · Total "+money(before.total,2)+" → "+money(after.total,2)+" · Medio "+previousMethod+" → "+method+" · "+detail+" · Gastos anteriores: "+expenses(old)+" · Gastos nuevos: "+expenses(purchase)+" · Motivo: "+reason.trim()+" · Sin nueva recepción ni ajuste de inventario";
 return {purchase,state:{...data,purchases:data.purchases.map(p=>p.id===old.id?purchase:p)},event};
}
