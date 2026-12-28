"use client";
import {Link} from "./Link"
import {linked,changes} from "./storage"
import {astreonQueue,astreonStatusText} from "./astreon-sync"
import {AstreonPanel} from "./AstreonPanel"
import {Backup} from "./backup"
import {Desk,Records,buyer,normalize} from "./pos";
import {Products} from "./Products"
import {Finance,Summary,collectionSummary} from "./finance";
import {Inventory} from "./Inventory"
import {reservations,paid,correctSaleAmounts,correctReceivedPurchase} from "./model";
import React,{useEffect,useState,useRef} from "react";
import {LayoutDashboard,Package,ShoppingCart,Boxes,ReceiptText,Wallet,Users,Truck,ChartNoAxesCombined,Settings,Plus,Search,Menu,X,ChevronRight,ImagePlus,ArrowUpRight,CheckCircle2,AlertTriangle,Download,Printer,Trash2,Edit3,RefreshCcw,FileText,Calculator,History,Warehouse,Store,PanelLeftClose,LockKeyhole,Banknote,Calendar,Camera,Tag,Barcode,Percent,ClipboardList} from "lucide-react";
import {State,Product,Purchase,Sale,Contact,Transaction,Movement,empty,uid,today,money,sum,gross,priceRule,allocate,productBlank,purchaseBlank} from "./model";
type Page="Inicio"|"Productos"|"Compras"|"Inventario"|"Ventas y POS"|"Facturación"|"Finanzas"|"Clientes"|"Proveedores"|"Reportes"|"Auditoría"|"Configuración"|"Tienda ASTRÉON";
const nav:{name:Page;icon:any}[]=[{name:"Inicio",icon:LayoutDashboard},{name:"Productos",icon:Package},{name:"Compras",icon:ShoppingCart},{name:"Inventario",icon:Boxes},{name:"Ventas y POS",icon:Store},{name:"Facturación",icon:ReceiptText},{name:"Finanzas",icon:Wallet},{name:"Clientes",icon:Users},{name:"Proveedores",icon:Truck},{name:"Reportes",icon:ChartNoAxesCombined},{name:"Auditoría",icon:History},{name:"Tienda ASTRÉON",icon:Store},{name:"Configuración",icon:Settings}];
const methods=["Efectivo","Transferencia","Nequi","Daviplata","Tarjeta","Crédito","Otro"];
function Field({label,children,hint}:{label:string;children:React.ReactNode;hint?:string}){return <label className="field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>}
function Button({children,onClick,kind="primary",disabled=false,type="button"}:{children:React.ReactNode;onClick?:()=>void;kind?:string;disabled?:boolean;type?:"button"|"submit"}){return <button className={"btn "+kind} disabled={disabled} onClick={onClick} type={type}>{children}</button>}
function Num({value,onChange,step=1,min=0,max}: {value:number;onChange:(n:number)=>void;step?:number;min?:number;max?:number}){return <input type="number" value={Number.isFinite(value)?value:""} min={min} max={max} step={step} onChange={e=>onChange(Number(e.target.value))}/>}
function Empty({icon:Icon=Package,title,desc,action}:any){return <div className="empty"><div className="emptyIcon"><Icon size={26}/></div><h3>{title}</h3><p>{desc}</p>{action}</div>}
function Status({value}:{value:string}){return <span className={"status "+(["Recibido","Confirmada","Activo","Disponible"].includes(value)?"green":["Cancelado","Anulada","Agotado","Inactivo"].includes(value)?"red":"amber")}><span/>{value}</span>}
import {read,write,uploadPhoto} from './storage'
function PrivateImage({src,alt}:{src:string;alt:string}){
 return /^data:image\/(jpeg|png|webp);base64,/.test(src)?<img src={src} alt={alt}/>:<Package size={20}/>;
}
function Photo({src,large=false}:{src:string;large?:boolean}){return <div className={"photo "+(large?"large":"")}>{src?<PrivateImage src={src} alt="Foto de producto"/>:<Package size={large?32:21}/>}</div>}
function Modal({title,children,onClose,wide=false}:{title:string;children:React.ReactNode;onClose:()=>void;wide?:boolean}){return <div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className={"modal "+(wide?"wide":"")} role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button className="iconbtn" onClick={onClose} aria-label="Cerrar"><X/></button></header>{children}</section></div>}
function Table({headers,rows}:{headers:string[];rows:React.ReactNode[][]}){return <div className="tableWrap"><table><thead><tr>{headers.map((h,i)=><th key={i}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div>}
function Heading({title,subtitle,action}:{title:string;subtitle:string;action?:React.ReactNode}){return <div className="heading"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>}
function Stat({icon:Icon,title,value,sub}:{icon:any;title:string;value:string;sub:string}){return <div className="stat"><div className="statTop"><span>{title}</span><div className="statIcon"><Icon size={19}/></div></div><strong>{value}</strong><small>{sub}</small></div>}
function download(filename:string,content:string,type="application/json"){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url)}
function csv(headers:string[],rows:(string|number)[][]){return [headers,...rows].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(";")).join("\n")}
export default function ERP(){
 const [data,setData]=useState<State>(empty),[revision,setRevision]=useState(0),[ready,setReady]=useState(false),[error,setError]=useState(""),[saving,setSaving]=useState(false),[user,setUser]=useState(""),[page,setPage]=useState<Page>("Inicio"),[menu,setMenu]=useState(false),[search,setSearch]=useState(""),[notice,setNotice]=useState(""),[modal,setModal]=useState<"product"|"purchaseProduct"|"purchase"|"contact"|"transaction"|"movement"|"sale"|"receipt"|null>(null);
 const [product,setProduct]=useState<Product>(productBlank),[purchase,setPurchase]=useState<Purchase>(purchaseBlank(1)),[contact,setContact]=useState<Contact>({id:"",type:"Cliente",name:"",document:"",phone:"",email:"",address:"",notes:""}),[trans,setTrans]=useState<Transaction>({id:"",date:today(),type:"Egreso",category:"",description:"",amount:0,method:"Efectivo"}),[mv,setMv]=useState({productId:"",kind:"Entrada",qty:1,note:""}),[receipt,setReceipt]=useState<Sale|null>(null),[settings,setSettings]=useState(empty.settings);
 const [editing,setEditing]=useState<Sale|undefined>(),[saleType,setSaleType]=useState<Sale["type"]>("Venta"),[photoBusy,setPhotoBusy]=useState(false),[calcCost,setCalcCost]=useState(57000);
 const busy=useRef(false);
 const [lag,setLag]=useState<string|false>(false),retryCloud=useRef<()=>void>(()=>{})
 useEffect(()=>{
  if(!ready||saving||modal||page==="Configuración"||!linked())return
  let stop=false,checking=false
  async function refresh(){
   if(checking||busy.current||document.hidden||document.querySelector('[role="dialog"]'))return
   checking=true
   try{
    const r=await changes(revision)
    if(stop||busy.current||document.querySelector('[role="dialog"]'))return
    setLag(false)
    if(r?.state&&r.revision>revision){setData(r.state);setRevision(r.revision);setSettings(r.state.settings);setNotice("Datos actualizados desde la nube")}
   }catch(err:any){if(!stop)setLag(err.message||"Error de conexión")}finally{checking=false}
  }
  retryCloud.current=refresh;const timer=setInterval(refresh,15000)
  window.addEventListener("focus",refresh)
  document.addEventListener("visibilitychange",refresh)
  return ()=>{stop=true;clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh)}
 },[ready,saving,revision,modal,page])

 const [purchaseDraftProducts,setPurchaseDraftProducts]=useState<Product[]>([]);
 const [correctingPurchase,setCorrectingPurchase]=useState(false),[purchaseReason,setPurchaseReason]=useState("");
 const purchaseProductLine=useRef<number|null>(null);
 const purchaseProducts=[...data.products,...purchaseDraftProducts];
 const getPurchaseProduct=(id:string)=>purchaseProducts.find(p=>p.id===id);
 function newPurchaseProduct(index:number|null=null){purchaseProductLine.current=index;const p=productBlank();setProduct({...p,sku:"PER-"+p.id.slice(0,8).toUpperCase()});setModal("purchaseProduct")}
 function closeProduct(){if(photoBusy||saving)return;setModal(modal==="purchaseProduct"?"purchase":null)}
 async function load(){setError("");setReady(false);try{const b=await read();const d=b.state?{...empty,...b.state,settings:{...empty.settings,...b.state.settings}}:empty;setData(d);setSettings(d.settings);setRevision(b.revision);setUser(b.user||"");setLag(false);setReady(true);if(location.hash==="#tienda"){setPage("Tienda ASTRÉON");history.replaceState(null,"",location.pathname+location.search)}}catch(e:any){setError(e.message);setReady(false)}}
 useEffect(()=>{load()},[]);
 useEffect(()=>{if(notice){const t=setTimeout(()=>setNotice(""),4500);return()=>clearTimeout(t)}},[notice]);
 function go(p:Page){setPage(p);setMenu(false);setSearch("");if(p==="Configuración")setSettings(data.settings)}
 async function save(next:State,event:string){
  if(!ready||busy.current){setNotice("Espera a que el sistema termine de cargar o guardar.");return false}busy.current=true;setSaving(true);setError("");
  next={...next,audit:[{date:new Date().toISOString(),event},...next.audit]};
  try{const b=await write(next,revision);setData(next);setRevision(b.revision);setLag(false);setNotice("Cambios guardados correctamente");return true}catch(e:any){setError(e.message);return false}finally{setSaving(false);busy.current=false}
 }
 const info=reservations(data)
 const s=data.settings,active=data.products.filter(p=>p.active),sold=data.sales.filter(x=>x.status==="Confirmada"&&x.type==="Venta"),todaySales=sold.filter(x=>x.date===today()),salesTotal=sum(sold.map(x=>x.total)),profits=sum(sold.map(x=>x.total-x.cost)),inventory=sum(data.products.map(p=>p.stock*p.cost)),available=sum(active.map(p=>Math.max(0,info(p).free))),pending=data.purchases.filter(p=>!["Recibido","Cancelado"].includes(p.status)),receivedTotal=sum(data.purchases.filter(p=>p.status==="Recibido").map(p=>allocate(p).total)),low=active.filter(p=>info(p).free<=p.minStock);
 const filtered=(p:Product)=>[p.name,p.sku,p.brand,p.category,p.barcode].some(v=>v.toLowerCase().includes(search.toLowerCase()));
 const getProduct=(id:string)=>data.products.find(p=>p.id===id);
 function editProduct(p?:Product){setProduct(p?{...p}:productBlank());setModal("product")}
 async function upload(e:React.ChangeEvent<HTMLInputElement>,logo=false){const file=e.target.files?.[0];if(!file)return;setPhotoBusy(true);try{const b=await uploadPhoto(file);if(logo)setSettings(v=>({...v,logo:b.url}));else setProduct(v=>({...v,photo:b.url}));}catch(e:any){setNotice(e.message||"No se pudo subir la foto")}finally{setPhotoBusy(false)}}
 async function saveProduct(){if(!product.name.trim()||!product.sku.trim())return setNotice("Completa nombre y referencia.");if((modal==="purchaseProduct"?purchaseProducts:data.products).some(p=>p.id!==product.id&&p.sku.trim().toLowerCase()===product.sku.trim().toLowerCase()))return setNotice("La referencia ya existe.");if(![product.cost,product.price,product.minStock].every(n=>Number.isFinite(n)&&n>=0))return setNotice("Comprueba los valores.");const exists=data.products.some(p=>p.id===product.id);const newProduct={...product,name:product.name.trim(),sku:product.sku.trim()};if(modal==="purchaseProduct"){const index=purchaseProductLine.current;const line={productId:newProduct.id,qty:index===null?1:purchase.lines[index]?.qty||1,unitCost:newProduct.cost};setPurchaseDraftProducts(v=>[...v,newProduct]);setPurchase(v=>({...v,lines:index===null?[...v.lines,line]:v.lines.map((l,i)=>i===index?line:l)}));setModal("purchase");return}if(await save({...data,products:exists?data.products.map(p=>p.id===product.id?newProduct:p):[newProduct,...data.products]},(exists?"Producto actualizado: ":"Producto creado: ")+product.name))setModal(null)}
 function openPurchase(p?:Purchase){setCorrectingPurchase(false);setPurchaseReason("");setPurchaseDraftProducts([]);setPurchase(p?structuredClone(p):purchaseBlank(data.purchases.length+1));setModal("purchase")}
 function validPurchase(p:Purchase){return p.date&&p.lines.length>0&&p.lines.every(l=>l.productId&&getPurchaseProduct(l.productId)&&Number.isInteger(l.qty)&&l.qty>0&&Number.isFinite(l.unitCost)&&l.unitCost>=0)&&p.expenses.every(e=>e.label.trim()&&Number.isFinite(e.amount)&&e.amount>=0)}
 async function savePurchase(receive=false){receive=receive||purchase.status==="Recibido";if(!validPurchase(purchase))return setNotice("Completa los productos, cantidades, costos y nombres de gastos.");let p={...purchase};const old=data.purchases.find(x=>x.id===p.id);if(old?.status==="Recibido")return setNotice("Un pedido recibido no se puede editar.");if(receive&&p.status==="Cancelado")return setNotice("No se puede recibir un pedido cancelado.");let products=[...data.products,...purchaseDraftProducts.filter(pr=>p.lines.some(l=>l.productId===pr.id))],movements=[...data.movements];
  if(receive){p={...p,status:"Recibido",receivedAt:p.receivedAt||(purchase.status==="Recibido"?p.date:today())};for(const l of allocate(p).lines){products=products.map(pr=>{if(pr.id!==l.productId)return pr;const cost=(pr.stock*pr.cost+l.total)/(pr.stock+l.qty);return {...pr,stock:pr.stock+l.qty,cost,price:priceRule(cost,s).target}});movements.unshift({id:uid(),date:p.receivedAt!,productId:l.productId,kind:"Recepción",qty:l.qty,note:p.number})}}
  if(await save({...data,products,movements,purchases:old?data.purchases.map(x=>x.id===p.id?p:x):[p,...data.purchases]},(receive?"Pedido recibido: ":"Pedido guardado: ")+p.number))setModal(null)
 }
 async function savePurchaseCorrection(){
  if(saving||!ready||!correctingPurchase)return;
  try{
   const result=correctReceivedPurchase(data,purchase,purchaseReason);
   if(await save(result.state,result.event)){setCorrectingPurchase(false);setPurchaseReason("");setModal(null)}
  }catch(e:any){setNotice(e.message||"No se pudo corregir la compra.")}
 }
 function openContact(type:"Cliente"|"Proveedor",c?:Contact){setContact(c?{...c}:{id:uid(),type,name:"",document:"",phone:"",email:"",address:"",notes:""});setModal("contact")}
 async function saveContact(){if(!contact.name.trim())return setNotice("Escribe el nombre.");if(await save({...data,contacts:data.contacts.some(c=>c.id===contact.id)?data.contacts.map(c=>c.id===contact.id?contact:c):[contact,...data.contacts]},"Contacto actualizado: "+contact.name))setModal(null)}
 function openSale(type:Sale["type"]="Venta",existing?:Sale){setEditing(existing);setSaleType(type);setError("");setModal("sale")}
 function viewSale(x:Sale){setReceipt(x);setModal("receipt")}
 async function annul(x:Sale){
  if(saving||!data.sales.some(v=>v.id===x.id&&v.status==="Confirmada"))return
  if(paid(data,x.id)>0){window.alert("Anula primero los cobros de este documento en Finanzas.");return}
  const real=x.type==="Venta"
  const reason=window.prompt("Motivo de anulación de "+x.number)?.trim()
  if(!reason||!window.confirm("¿Anular "+x.number+" por "+money(x.total)+"? "+(real?"Se devolverán las unidades al inventario.":"Se liberará la reserva de esta cotización.")))return
  const reversed:Sale={...x,status:"Anulada",voidReason:reason}
  const products=real?data.products.map(p=>({...p,stock:p.stock+sum(x.lines.filter(l=>l.productId===p.id).map(l=>l.qty))})):data.products
  const movements=real?[...x.lines.map(l=>({id:uid(),date:today(),kind:"Anulación",qty:l.qty,productId:l.productId,note:x.number+" · "+reason})),...data.movements]:[...x.lines.map(l=>({id:uid(),date:today(),productId:l.productId,kind:"Liberación de cotización",qty:l.qty,note:x.number+" · "+reason})),...data.movements]
  if(await save({...data,products,movements,sales:data.sales.map(v=>v.id===x.id?reversed:v)},"Anulación "+x.number+" · "+reason))setReceipt(reversed)
 }
 async function saveMovement(){const p=getProduct(mv.productId);if(!p||!Number.isInteger(mv.qty)||mv.qty<=0||!mv.note.trim())return setNotice("Completa producto, cantidad y motivo.");let updated={...p},signed=mv.qty;if(["Salida","Reservar","Tester","Dañado"].includes(mv.kind)&&mv.qty>info(p).free)return setNotice("No hay suficientes unidades libres. Revisa las reservas.");switch(mv.kind){case "Entrada":updated.stock+=mv.qty;break;case "Salida":updated.stock-=mv.qty;signed=-mv.qty;break;case "Reservar":updated.reserved+=mv.qty;break;case "Liberar reserva":updated.reserved-=mv.qty;signed=-mv.qty;break;case "Tester":updated.stock-=mv.qty;updated.testers+=mv.qty;signed=-mv.qty;break;case "Dañado":updated.stock-=mv.qty;updated.damaged+=mv.qty;signed=-mv.qty;break;case "Devolución":updated.stock+=mv.qty;break}if(updated.stock<0||updated.reserved<0||updated.reserved>updated.stock)return setNotice("No hay suficientes unidades disponibles.");if(await save({...data,products:data.products.map(x=>x.id===p.id?updated:x),movements:[{id:uid(),date:today(),productId:p.id,kind:mv.kind,qty:signed,note:mv.note},...data.movements]},mv.kind+" de inventario: "+p.name))setModal(null)}
 function exportProducts(rows:Product[]=data.products){download("inventario.csv","\ufeff"+csv(["Referencia","Nombre","Marca","Categoría","Disponible","Reservado","Físico total","Reserva manual","Cotizado","Faltante","Costo real","Precio","Margen %"],rows.map(p=>[p.sku,p.name,p.brand,p.category,p.active?info(p).free:0,info(p).reserved,p.stock,p.reserved,info(p).quoted,info(p).shortage,p.cost.toFixed(2),p.price,gross(p.price,p.cost).toFixed(2)])),"text/csv;charset=utf-8")}
 const allocation=allocate(purchase),rule=priceRule(calcCost,s),prodRule=priceRule(product.cost,s);
 const originalPurchase=data.purchases.find(p=>p.id===purchase.id&&p.status==="Recibido");
 const readOnly=!!originalPurchase,financialLocked=(readOnly&&!correctingPurchase)||saving;

 return <div className="app">
 <aside className={"sidebar "+(menu?"open":"")}><div className="brand"><div className="brandLogo">{s.logo?<PrivateImage src={s.logo} alt="Logo"/>:<Boxes size={23}/>}</div><div><strong>{s.name}</strong><small>GESTIÓN EMPRESARIAL</small></div><button className="mobileClose iconbtn" onClick={()=>setMenu(false)}><X/></button></div><div className="navLabel">ESPACIO DE TRABAJO</div><nav>{nav.map(({name,icon:Icon},i)=><React.Fragment key={name}>{i===5&&<div className="navLabel section">ADMINISTRACIÓN</div>}<button className={page===name?"navItem active":"navItem"} onClick={()=>go(name)}><Icon size={19}/><span>{name}</span>{page===name&&<ChevronRight size={15} className="navArrow"/>}</button></React.Fragment>)}</nav><div className="sidefoot"><div className="avatar"><LockKeyhole size={17}/></div><div><strong>{linked()?"Sincronización":"Almacenamiento local"}</strong><small>{user||"Este navegador"}</small></div></div></aside>
 {menu&&<div className="mobileShade" onClick={()=>setMenu(false)}/>}
 <div className="main"><header className="topbar"><div className="crumb"><button className="iconbtn menuButton" onClick={()=>setMenu(!menu)}><Menu/></button><span>Mi empresa</span><ChevronRight size={16}/><b>{page}</b></div><div className="topRight">{page==="Inicio"&&!linked()&&<Backup data={data} revision={revision} Modal={Modal} load={load} disabled={!ready||saving} download={download}/>}<span className="sync"><span className={ready?"live":"offline"}/>{saving?"Guardando…":ready?linked()?lag?"Sin conexión":"Nube privada":"Guardado local":"Cargando"}</span><button className="iconbtn" title="Recargar datos" onClick={load} disabled={saving}><RefreshCcw size={18}/></button></div></header>
 <main className="content">
 {page==="Inicio"&&<div className="actions">{linked()&&<small>{lag?"No se pudo actualizar. Revisa la conexión.":"Nube privada · Sincronización activa"}</small>}<Link data={data} revision={revision} Modal={Modal} load={load} disabled={!ready||saving}/></div>}
 {lag&&<div className="error">Datos posiblemente desactualizados. {lag} Verifica el historial antes de repetir un abono. <Button kind="secondary" disabled={saving||!!modal||page==="Configuración"} onClick={()=>retryCloud.current()}>Reintentar</Button></div>}
 {error&&<div className="error"><AlertTriangle size={18}/>{error} <button onClick={load}>Reintentar</button></div>}
 {!ready&&!error&&<div className="loading">Cargando tus datos guardados…</div>}
 {page==="Inicio"&&<><Heading title="Resumen de tu negocio" subtitle="Ventas, cobros y obligaciones acumuladas." action={<Button onClick={()=>openSale()}><Plus size={18}/> Nueva venta</Button>}/><Summary data={data} go={()=>go("Finanzas")}/><div className="statGrid"><Stat icon={Store} title="Ventas de hoy" value={money(sum(todaySales.map(v=>v.total)))} sub={todaySales.length+" ventas confirmadas"}/><Stat icon={ChartNoAxesCombined} title="Utilidad bruta acumulada" value={money(profits)} sub="Ventas menos costo de mercancía"/><Stat icon={Package} title="Valor de inventario" value={money(inventory)} sub={available+" unidades disponibles"}/><Stat icon={Truck} title="Pedidos pendientes" value={money(sum(pending.map(p=>allocate(p).total)))} sub={pending.length+" órdenes abiertas"}/></div>
 <div className="dashGrid"><section className="panel"><div className="panelTitle"><div><h2>Actividad de ventas</h2><p>Últimos siete días</p></div><button className="textBtn" onClick={()=>go("Reportes")}>Ver reportes <ChevronRight size={15}/></button></div><div className="barChart">{Array.from({length:7},(_,i)=>{const d=new Date(Date.now()-(6-i)*86400000),label=new Intl.DateTimeFormat("es-CO",{weekday:"short",timeZone:"America/Bogota"}).format(d),iso=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).format(d),value=sum(sold.filter(t=>t.date===iso).map(t=>t.total)),max=Math.max(1,...sold.map(t=>t.total),value);return <div className="barCol" key={iso}><div className="barTrack"><div style={{height:Math.max(3,Math.min(100,value/max*100))+"%"}} title={money(value)}/></div><span>{label}</span></div>})}</div><div className="chartCaption"><span className="dot"/> Ventas · COP</div></section>
 <section className="panel"><div className="panelTitle"><div><h2>Accesos rápidos</h2><p>Gestiona el trabajo diario</p></div></div><div className="quick">{[[Package,"Nuevo producto",()=>editProduct()],[Truck,"Crear pedido",()=>openPurchase()],[Calculator,"Calcular precio",()=>go("Configuración")],[Warehouse,"Ajustar inventario",()=>{setMv({productId:"",kind:"Entrada",qty:1,note:""});setModal("movement")}]].map(([Icon,title,fn]:any)=><button key={title} onClick={fn}><span className="quickIcon"><Icon size={20}/></span><strong>{title}</strong><ChevronRight size={16}/></button>)}</div></section></div>
 <div className="dashGrid"><section className="panel"><div className="panelTitle"><h2>Últimos pedidos</h2><button className="textBtn" onClick={()=>go("Compras")}>Ver pedidos</button></div>{data.purchases.length?<Table headers={["Orden","Estado","Total"]} rows={data.purchases.slice(0,4).map(p=>[<button className="textBtn" onClick={()=>openPurchase(p)}>{p.number}</button>,<Status value={p.status}/>,money(allocate(p).total)])}/>:<Empty icon={Truck} title="No hay pedidos registrados" desc="Crea una orden para registrar mercancía y gastos de transporte." action={<Button kind="secondary" onClick={()=>openPurchase()}>Crear pedido</Button>}/>}</section><section className="panel"><div className="panelTitle"><h2>Alertas de inventario</h2><button className="textBtn" onClick={()=>go("Inventario")}>Ver inventario</button></div>{low.length?<div className="alertList">{low.slice(0,6).map(p=><div key={p.id}><Photo src={p.photo}/><div><b>{p.name}</b><small>{p.sku}</small></div><Status value={info(p).free===0?info(p).label:"Stock bajo"}/></div>)}</div>:<Empty icon={CheckCircle2} title="Sin alertas de stock" desc="Los productos con existencias bajas aparecerán aquí."/>}</section></div></>}
 {page==="Productos"&&<><Heading title="Productos" subtitle="Catálogo, referencias, costos, fotografías y precios de venta." action={<Button onClick={()=>editProduct()}><Plus size={18}/> Nuevo producto</Button>}/><Products data={data} edit={editProduct} exportRows={exportProducts} Photo={Photo}/></>}
 {page==="Compras"&&<><Heading title="Compras y pedidos" subtitle="Registra órdenes, gastos separados, costos de importación y recepción de mercancía." action={<Button onClick={()=>openPurchase()}><Plus size={18}/> Nuevo pedido</Button>}/><div className="statGrid three"><Stat icon={ClipboardList} title="Órdenes abiertas" value={String(pending.length)} sub="Pendientes o en tránsito"/><Stat icon={Truck} title="Pedidos por recibir" value={money(sum(pending.map(p=>allocate(p).total)))} sub="Mercancía y gastos registrados"/><Stat icon={CheckCircle2} title="Compras recibidas" value={money(receivedTotal)} sub="Costo total de recepción"/></div><section className="panel">{data.purchases.length?<Table headers={["Orden","Fecha","Proveedor","Unidades","Mercancía","Gastos","Costo total","Estado",""]} rows={data.purchases.map(p=>{const a=allocate(p);return [<b>{p.number}</b>,p.date,data.contacts.find(c=>c.id===p.supplier)?.name||"Sin proveedor",a.units,money(a.goods),money(a.expenses),<b>{money(a.total)}</b>,<Status value={p.status}/>,<Button kind="secondary" onClick={()=>openPurchase(p)}>Abrir</Button>]})}/>:<Empty icon={Truck} title="Aún no hay pedidos" desc="Agrega mercancía y cada gasto individual. El costo por unidad se calculará automáticamente." action={<Button onClick={()=>openPurchase()}><Plus size={17}/> Crear orden</Button>}/>}</section></>}
 {page==="Inventario"&&<><Heading title="Inventario" subtitle="Existencias disponibles, reservas, testers, dañados y kardex." action={<Button onClick={()=>{setMv({productId:"",kind:"Entrada",qty:1,note:""});setModal("movement")}}><Plus size={18}/> Ajustar inventario</Button>}/><div className="statGrid"><Stat icon={Boxes} title="Unidades disponibles" value={String(available)} sub="Descontando reservas"/><Stat icon={Package} title="Unidades reservadas" value={String(sum(data.products.map(p=>info(p).reserved)))} sub="Comprometidas con clientes"/><Stat icon={Calculator} title="Valor físico total" value={money(inventory)} sub="Incluye unidades reservadas"/><Stat icon={AlertTriangle} title="Disponibilidad baja" value={String(low.length)} sub="Referencias en alerta"/></div><section className="panel"><div className="tools"><div className="search"><Search size={18}/><input value={search} placeholder="Buscar producto…" onChange={e=>setSearch(e.target.value)}/></div><Button kind="secondary" onClick={()=>exportProducts()}><Download size={16}/> Exportar</Button></div><Inventory data={data} view={viewSale} filtered={filtered} Photo={Photo} adjust={(p,kind)=>{setMv({productId:p.id,kind,qty:1,note:""});setModal("movement")}}/></section><section className="panel"><div className="panelTitle"><h2>Historial de movimientos</h2></div>{data.movements.length?<Table headers={["Fecha","Producto","Movimiento","Cantidad","Motivo"]} rows={data.movements.map(m=>[m.date,getProduct(m.productId)?.name||"Producto",m.kind,m.qty,m.note])}/>:<Empty icon={History} title="Sin movimientos" desc="Las entradas, salidas y ajustes se registrarán aquí."/>}</section></>}
 {(page==="Ventas y POS"||page==="Facturación")&&<><Heading title={page} subtitle={page==="Facturación"?"Comprobantes internos y cotizaciones. La emisión electrónica DIAN requiere integración habilitada.":"Registra ventas, consulta precios sugeridos, clientes y métodos de pago."} action={<div className="actions"><Button kind="secondary" onClick={()=>openSale("Cotización")}><FileText size={17}/> Cotizar</Button><Button onClick={()=>openSale()}><Plus size={18}/> Nueva venta</Button></div>}/>{page==="Facturación"&&<div className="info"><AlertTriangle size={20}/><div><b>Facturación electrónica no conectada</b><p>Los documentos generados son comprobantes internos, no facturas electrónicas DIAN.</p></div></div>}<div className="statGrid three"><Stat icon={Store} title="Ventas confirmadas" value={money(salesTotal)} sub={sold.length+" registros"}/><Stat icon={Tag} title="Costo de ventas" value={money(sum(sold.map(x=>x.cost)))} sub="Mercancía vendida"/><Stat icon={Percent} title="Utilidad bruta" value={money(profits)} sub={gross(salesTotal,sum(sold.map(x=>x.cost))).toFixed(1)+"% margen bruto"}/></div><Collections data={data} view={viewSale}/><Records data={data} view={viewSale}/></>}
 {page==="Finanzas"&&<><Heading title="Finanzas" subtitle="Control de ingresos, egresos y flujo de dinero registrado." action={<Button onClick={()=>{setTrans({id:uid(),date:today(),type:"Egreso",category:"",description:"",amount:0,method:"Efectivo"});setModal("transaction")}}><Plus size={18}/> Nuevo movimiento</Button>}/><Finance view={viewSale} data={data} methods={methods} save={save} saving={saving} error={error} Modal={Modal}/></>}
 {(page==="Clientes"||page==="Proveedores")&&<><Heading title={page} subtitle="Directorio de contactos, información comercial y datos de identificación." action={<Button onClick={()=>openContact(page==="Clientes"?"Cliente":"Proveedor")}><Plus size={18}/> Nuevo {page==="Clientes"?"cliente":"proveedor"}</Button>}/><section className="panel">{data.contacts.filter(c=>c.type===(page==="Clientes"?"Cliente":"Proveedor")).length?<Table headers={["Nombre","Documento/NIT","Teléfono","Correo","Dirección",""]} rows={data.contacts.filter(c=>c.type===(page==="Clientes"?"Cliente":"Proveedor")).map(c=>[<b>{c.name}</b>,c.document||"—",c.phone||"—",c.email||"—",c.address||"—",<button className="iconbtn" onClick={()=>openContact(c.type,c)} title="Editar"><Edit3 size={17}/></button>])}/>:<Empty icon={page==="Clientes"?Users:Truck} title="Directorio vacío" desc="Guarda los datos de contacto para seleccionarlos al comprar o vender."/>}</section></>}
 {page==="Reportes"&&<><Heading title="Reportes y rentabilidad" subtitle="Indicadores acumulados de tu operación." action={<Button kind="secondary" onClick={()=>download("ventas.csv","\ufeff"+csv(["Documento","Fecha","Total","Costo","Utilidad","Margen"],sold.map(t=>[t.number,t.date,t.total,t.cost.toFixed(2),(t.total-t.cost).toFixed(2),gross(t.total,t.cost).toFixed(2)])),"text/csv;charset=utf-8")}><Download size={17}/> Exportar ventas</Button>}/><div className="statGrid three"><Stat icon={ChartNoAxesCombined} title="Ingresos por ventas" value={money(salesTotal)} sub="Ventas confirmadas"/><Stat icon={Wallet} title="Utilidad bruta" value={money(profits)} sub="Antes de gastos operativos"/><Stat icon={Percent} title="Margen bruto global" value={gross(salesTotal,sum(sold.map(t=>t.cost))).toFixed(2)+"%"} sub="Utilidad sobre ventas"/></div><section className="panel"><div className="panelTitle"><h2>Rentabilidad por producto</h2><Button kind="secondary" onClick={()=>exportProducts()}>Exportar inventario</Button></div>{data.products.length?<Table headers={["Producto","Costo real","Precio","Utilidad unitaria","Margen actual","Precio mínimo"]} rows={data.products.map(p=>[p.name,money(p.cost,2),money(p.price),money(p.price-p.cost,2),gross(p.price,p.cost).toFixed(2)+"%",money(priceRule(p.cost,s).min)])}/>:<Empty icon={ChartNoAxesCombined} title="Aún no hay datos" desc="Crea productos y registra costos para analizar su rentabilidad."/>}</section></>}
 {page==="Auditoría"&&<><Heading title="Registro de actividad" subtitle="Historial de cambios guardados en tu espacio."/><section className="panel">{data.audit.length?<Table headers={["Fecha y hora","Actividad"]} rows={data.audit.map(a=>[new Date(a.date).toLocaleString("es-CO",{timeZone:"America/Bogota"}),a.event])}/>:<Empty icon={History} title="Sin actividad" desc="Los cambios del ERP se registran cuando guardas información."/>}</section></>}
 {page==="Tienda ASTRÉON"&&<AstreonPanel data={data} revision={revision} linked={linked()} onEdit={editProduct}/>}
 {page==="Configuración"&&<><Heading title="Configuración" subtitle="Personaliza tu empresa, cálculos y documentos." action={<Button disabled={!ready||saving||photoBusy} onClick={async()=>{if(!settings.name.trim()||settings.floor<0||settings.target<settings.floor||settings.target>=100||settings.rounding<1)return setNotice("Revisa el nombre, los márgenes y el redondeo.");await save({...data,settings},"Configuración actualizada")}}><CheckCircle2 size={18}/> Guardar configuración</Button>}/><div className="settingsGrid"><section className="panel"><h2>Datos de la empresa</h2><p className="muted">El nombre y logo se aplican al sistema y los documentos.</p><div className="logoRow"><Photo src={settings.logo} large/><label className="btn secondary fileBtn"><ImagePlus size={17}/>{photoBusy?"Subiendo…":"Subir logo"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>upload(e,true)}/></label></div><div className="formGrid"><Field label="Nombre comercial"><input value={settings.name} onChange={e=>setSettings({...settings,name:e.target.value})}/></Field><Field label="NIT / identificación"><input value={settings.nit} onChange={e=>setSettings({...settings,nit:e.target.value})}/></Field><Field label="Teléfono"><input value={settings.phone} onChange={e=>setSettings({...settings,phone:e.target.value})}/></Field><Field label="Correo"><input value={settings.email} onChange={e=>setSettings({...settings,email:e.target.value})}/></Field><Field label="Dirección"><input value={settings.address} onChange={e=>setSettings({...settings,address:e.target.value})}/></Field><Field label="Moneda"><input value="COP – Peso colombiano" readOnly/></Field></div></section><section className="panel"><h2>Precios y márgenes</h2><p className="muted">El margen se calcula sobre el precio de venta, no como recargo al costo.</p><div className="formGrid"><Field label="Margen objetivo (%)" hint={"Divisor: "+(1-settings.target/100).toFixed(2)}><Num value={settings.target} onChange={n=>setSettings({...settings,target:n})} min={0} max={99} step={0.1}/></Field><Field label="Margen mínimo (%)" hint={"Divisor: "+(1-settings.floor/100).toFixed(2)}><Num value={settings.floor} onChange={n=>setSettings({...settings,floor:n})} min={0} max={99} step={0.1}/></Field><Field label="Redondear a múltiplos de"><Num value={settings.rounding} onChange={n=>setSettings({...settings,rounding:n})} min={1}/></Field><Field label="Redondeo del precio objetivo"><select value={settings.roundMode} onChange={e=>setSettings({...settings,roundMode:e.target.value as any})}><option value="nearest">Al múltiplo más cercano</option><option value="up">Siempre hacia arriba</option></select></Field></div><div className="priceBox"><span>Simulación de precio</span><Field label="Costo real de una unidad"><Num value={calcCost} onChange={setCalcCost}/></Field><div className="priceGrid"><div><small>Precio sugerido</small><strong>{money(priceRule(calcCost,settings).target)}</strong></div><div><small>Precio mínimo</small><strong>{money(priceRule(calcCost,settings).min)}</strong></div></div><small>El mínimo se redondea hacia arriba para no quedar por debajo del margen mínimo.</small></div></section><section className="panel"><h2>Documentos internos</h2><div className="formGrid"><Field label="Prefijo de documentos"><input value={settings.prefix} onChange={e=>setSettings({...settings,prefix:e.target.value})}/></Field><Field label="Mensaje en comprobante"><input value={settings.receiptNote} onChange={e=>setSettings({...settings,receiptNote:e.target.value})}/></Field></div><p className="muted">Emisión electrónica DIAN: pendiente de integración externa.</p></section><section className="panel"><h2>Tienda ASTRÉON</h2><p className="muted">El catálogo se actualiza con tu inventario en la nube. No necesitas otra cuenta.</p><Button kind="secondary" onClick={()=>go("Tienda ASTRÉON")}>Administrar tienda</Button></section><section className="panel"><h2>Datos y respaldo</h2><p className="muted">{linked()?"Guarda una copia privada del negocio.":"Para importar o recuperar una copia, entra en Inicio y pulsa Pasar datos."}</p><Button kind="secondary" onClick={()=>download("mi-negocio-respaldo-"+today()+".json",JSON.stringify(data,null,2))}><Download size={17}/> Exportar respaldo</Button><p className="muted">{linked()?"Solo los dispositivos vinculados pueden abrir la nube. No borres los datos de todos los navegadores vinculados.":"Datos locales de este navegador. Vincula este equipo con el QR del negocio para usar la nube."}</p></section></div></>}
 </main></div>
 {notice&&<div className="toast" role="status"><CheckCircle2 size={20}/>{notice}<button className="iconbtn" onClick={()=>setNotice("")}><X size={16}/></button></div>}
 {error&&modal&&<div className="toast" role="alert">{error}</div>} {(modal==="product"||modal==="purchaseProduct")&&<Modal title={modal==="purchaseProduct"?"Nuevo producto del pedido":data.products.some(p=>p.id===product.id)?"Editar producto":"Nuevo producto"} onClose={closeProduct} wide><div className="modalBody"><div className="productEditor"><div><Photo src={product.photo} large/>{product.photo&&<Button kind="secondary" disabled={photoBusy} onClick={()=>setProduct(v=>({...v,photo:""}))}>Quitar foto</Button>}<label className="btn secondary fileBtn"><Camera size={17}/>{photoBusy?"Subiendo…":"Subir fotografía"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e)}/></label>{product.photo&&<button className="textBtn" onClick={()=>setProduct({...product,photo:""})}>Quitar foto</button>}</div><div className="formGrid"><Field label="Nombre del producto *"><input value={product.name} onChange={e=>setProduct({...product,name:e.target.value})} placeholder="Nombre comercial"/></Field><Field label="Referencia / SKU *"><input value={product.sku} onChange={e=>setProduct({...product,sku:e.target.value})} placeholder="Código único"/></Field><Field label="Código de barras"><input value={product.barcode} onChange={e=>setProduct({...product,barcode:e.target.value})}/></Field><Field label="Marca"><input value={product.brand} onChange={e=>setProduct({...product,brand:e.target.value})}/></Field><Field label="Categoría"><input value={product.category} onChange={e=>setProduct({...product,category:e.target.value})}/></Field><Field label="Presentación / tamaño"><input value={product.size} onChange={e=>setProduct({...product,size:e.target.value})}/></Field><Field label="Línea de ASTRÉON"><select value={product.astreonLine||"Importada 1.1"} onChange={e=>setProduct({...product,astreonLine:e.target.value as Product["astreonLine"]})}><option value="Importada 1.1">Línea accesible · Importada 1.1</option><option value="Original premium">Línea premium · Original</option></select></Field><ScentEditor p={product} set={setProduct}/><Field label="Costo de referencia (COP)" hint="Se actualizará por promedio al recibir pedidos."><Num value={product.cost} onChange={n=>setProduct({...product,cost:n})} step={0.01}/></Field><Field label="Precio de venta (COP)"><Num value={product.price} onChange={n=>setProduct({...product,price:n})}/></Field><Field label="Cantidad mínima de alerta"><Num value={product.minStock} onChange={n=>setProduct({...product,minStock:n})}/></Field><Field label="Estado"><select value={product.active?"Activo":"Inactivo"} onChange={e=>setProduct({...product,active:e.target.value==="Activo"})}><option>Activo</option><option>Inactivo</option></select></Field></div></div><Field label="Descripción comercial · visible en la tienda"><textarea value={product.description} onChange={e=>setProduct({...product,description:e.target.value})}/></Field><div className="priceBox"><div className="priceGrid"><div><small>Precio sugerido</small><strong>{money(prodRule.target)}</strong></div><div><small>Mínimo sugerido</small><strong>{money(prodRule.min)}</strong></div><div><small>Margen actual</small><strong>{gross(product.price,product.cost).toFixed(1)}%</strong></div></div><Button kind="secondary" onClick={()=>setProduct({...product,price:prodRule.target})}>Aplicar precio sugerido</Button></div></div><footer><Button kind="secondary" disabled={saving||photoBusy} onClick={closeProduct}>Cancelar</Button><Button disabled={saving||photoBusy||!ready} onClick={saveProduct}>{modal==="purchaseProduct"?"Agregar al pedido":"Guardar producto"}</Button></footer></Modal>}
 {modal==="purchase"&&<Modal title={purchase.number+" · "+(correctingPurchase?"Corregir compra recibida":readOnly?"Pedido recibido":"Orden de compra")} onClose={()=>!saving&&setModal(null)} wide><div className="modalBody">{correctingPurchase&&<div className="info"><AlertTriangle size={20}/><div><b>Corrección financiera sin recibir de nuevo</b><p>Modifica únicamente los costos, gastos, proveedor, medio de pago o notas. No cambia las cantidades, los costos actuales del catálogo ni las ventas antiguas. Si debes corregir el costo del producto todavía disponible, hazlo en Productos.</p></div></div>}<div className="formGrid triple"><Field label="Proveedor"><select disabled={financialLocked} value={purchase.supplier} onChange={e=>setPurchase({...purchase,supplier:e.target.value})}><option value="">Sin proveedor</option>{data.contacts.filter(c=>c.type==="Proveedor").map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Fecha del pedido"><input type="date" disabled={readOnly} value={purchase.date} onChange={e=>setPurchase({...purchase,date:e.target.value})}/></Field><Field label="Forma de pago"><select disabled={financialLocked} value={purchase.method||"Contado"} onChange={e=>setPurchase({...purchase,method:e.target.value})}><option>Contado</option>{methods.map(m=><option key={m}>{m}</option>)}</select></Field>{purchase.method==="Crédito"&&<Field label="Vencimiento opcional"><input type="date" disabled={financialLocked} value={purchase.due||""} onChange={e=>setPurchase({...purchase,due:e.target.value})}/></Field>}<Field label="Estado" hint="Si ya tienes la mercancía, selecciona Recibido."><select disabled={readOnly} value={purchase.status} onChange={e=>setPurchase({...purchase,status:e.target.value as any})}><option>Pendiente</option><option>En tránsito</option><option>Cancelado</option><option>Recibido</option></select></Field>{purchase.status==="Recibido"&&<Field label="Fecha de recepción"><input type="date" disabled={readOnly} value={purchase.receivedAt||purchase.date} onChange={e=>setPurchase({...purchase,receivedAt:e.target.value})}/></Field>}</div><div className="sectionHead"><div><h3>Mercancía</h3><p>Incluye los obsequios con costo de compra $0, si corresponde.</p></div>{!readOnly&&<div><Button kind="secondary" onClick={()=>setPurchase({...purchase,lines:[...purchase.lines,{productId:"",qty:1,unitCost:0}]})}><Plus size={16}/> Existente</Button> <Button onClick={()=>newPurchaseProduct()}><Plus size={16}/> Nuevo producto</Button></div>}</div>{!purchaseProducts.length&&<div className="info"><Package size={19}/> Crea tu primer producto aquí mismo. Se guardará con el pedido.</div>}{purchase.lines.length?<div className="lineStack">{purchase.lines.map((l,i)=><div key={i} className="purchaseLine"><Field label="Producto"><select disabled={readOnly} value={l.productId} onChange={e=>e.target.value==="__new__"?newPurchaseProduct(i):setPurchase({...purchase,lines:purchase.lines.map((v,j)=>j===i?{...v,productId:e.target.value,unitCost:getPurchaseProduct(e.target.value)?.cost||0}:v)})}><option value="">Seleccionar producto</option>{!readOnly&&<option value="__new__">+ Crear nuevo producto</option>}{purchaseProducts.map(p=><option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}</select></Field><Field label="Cantidad"><input disabled={readOnly} type="number" min={1} value={l.qty} onChange={e=>setPurchase({...purchase,lines:purchase.lines.map((v,j)=>j===i?{...v,qty:Number(e.target.value)}:v)})}/></Field><Field label="Costo unitario proveedor"><input disabled={financialLocked} type="number" min={0} value={Number.isFinite(l.unitCost)?l.unitCost:""} onChange={e=>setPurchase({...purchase,lines:purchase.lines.map((v,j)=>j===i?{...v,unitCost:e.target.value===""?NaN:Number(e.target.value)}:v)})}/></Field><div className="lineTotal"><small>Subtotal</small><b>{money(l.qty*l.unitCost)}</b></div>{!readOnly&&<button className="iconbtn danger" onClick={()=>setPurchase({...purchase,lines:purchase.lines.filter((_,j)=>i!==j)})} title="Eliminar línea"><Trash2 size={18}/></button>}</div>)}</div>:<div className="inlineEmpty">No hay productos en este pedido.</div>}
 <div className="sectionHead"><div><h3>Gastos asociados</h3><p>Registra cada transporte, viático, seguro, empaque o gasto por separado.</p></div>{!financialLocked&&<Button kind="secondary" onClick={()=>setPurchase({...purchase,expenses:[...purchase.expenses,{id:uid(),label:"",amount:0}]})}><Plus size={16}/> Agregar gasto</Button>}</div>{purchase.expenses.length?purchase.expenses.map(e=><div className="expenseLine" key={e.id}><Field label="Concepto de gasto"><input disabled={financialLocked} placeholder="Ej. transporte al terminal" value={e.label} onChange={v=>setPurchase({...purchase,expenses:purchase.expenses.map(x=>x.id===e.id?{...x,label:v.target.value}:x)})}/></Field><Field label="Valor (COP)"><input disabled={financialLocked} type="number" min={0} value={Number.isFinite(e.amount)?e.amount:""} onChange={v=>setPurchase({...purchase,expenses:purchase.expenses.map(x=>x.id===e.id?{...x,amount:v.target.value===""?NaN:Number(v.target.value)}:x)})}/></Field>{!financialLocked&&<button className="iconbtn danger" onClick={()=>setPurchase({...purchase,expenses:purchase.expenses.filter(x=>x.id!==e.id)})} title="Eliminar gasto"><Trash2 size={18}/></button>}</div>):<div className="inlineEmpty">No hay gastos asociados. Puedes añadir tantos como necesites.</div>}
 <Field label="Distribución de gastos"><select disabled={financialLocked} value={purchase.allocation} onChange={e=>setPurchase({...purchase,allocation:e.target.value as any})}><option value="unit">Igual por cada unidad recibida</option><option value="value">Proporcional al valor de mercancía</option></select></Field>
 <div className="purchaseSummary"><div><small>Mercancía</small><strong>{money(allocation.goods)}</strong></div><div><small>Gastos adicionales</small><strong>{money(allocation.expenses)}</strong></div><div><small>Unidades</small><strong>{allocation.units}</strong></div><div><small>Gasto promedio/unidad</small><strong>{money(allocation.unitExpense,2)}</strong></div><div className="total"><small>Costo total del pedido</small><strong>{money(allocation.total)}</strong></div></div>
 {allocation.lines.length>0&&<><h3>Costos reales y precios estimados por unidad</h3><Table headers={["Producto","Unidades","Gastos asignados","Costo real / ud.","Precio sugerido","Precio mínimo"]} rows={allocation.lines.map(l=>[getPurchaseProduct(l.productId)?.name||"Sin seleccionar",l.qty,money(l.share),money(l.landed,2),money(priceRule(l.landed,s).target),money(priceRule(l.landed,s).min)])}/><p className="muted">{readOnly?"Este pedido ya fue recibido. Los valores mostrados son los de la compra, no una modificación del inventario actual.":"Al recibir el pedido, el inventario aumentará y el costo promedio ponderado se actualizará automáticamente. Se recalculará el precio sugerido según el costo promedio."}</p></>}
 <Field label="Notas del pedido"><textarea disabled={financialLocked} value={purchase.notes} onChange={e=>setPurchase({...purchase,notes:e.target.value})}/></Field>{correctingPurchase&&originalPurchase&&<><div className="priceBox"><div className="priceGrid"><div><small>Total anterior</small><strong>{money(allocate(originalPurchase).total)}</strong></div><div><small>Total corregido</small><strong>{money(allocation.total)}</strong></div><div><small>Diferencia</small><strong>{money(allocation.total-allocate(originalPurchase).total)}</strong></div></div></div><Field label="Motivo de corrección (obligatorio)" hint="Se conservará en Auditoría."><textarea value={purchaseReason} disabled={saving} onChange={e=>setPurchaseReason(e.target.value)} placeholder="Ej.: mercancía recibida en consignación, no fue pagada"/></Field></>}</div><footer><Button kind="secondary" disabled={saving} onClick={()=>setModal(null)}>Cerrar</Button>{readOnly&&!correctingPurchase&&<Button disabled={saving||!ready} onClick={()=>{setPurchaseReason("");setCorrectingPurchase(true)}}><Edit3 size={18}/> Corregir compra recibida</Button>}{correctingPurchase&&<Button disabled={saving||!ready||!purchaseReason.trim()} onClick={savePurchaseCorrection}><CheckCircle2 size={18}/> Guardar corrección</Button>}{!readOnly&&<>{purchase.status!=="Recibido"&&<Button kind="secondary" disabled={saving||!ready} onClick={()=>savePurchase(false)}>Guardar pedido</Button>}<Button disabled={saving||!ready||purchase.status==="Cancelado"} onClick={()=>savePurchase(true)}><CheckCircle2 size={18}/> Guardar y recibir</Button></>}</footer></Modal>}
 {modal==="contact"&&<Modal title={(data.contacts.some(c=>c.id===contact.id)?"Editar ":"Nuevo ")+contact.type.toLowerCase()} onClose={()=>setModal(null)}><div className="modalBody"><div className="formGrid"><Field label="Nombre o razón social *"><input value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})}/></Field><Field label="Documento / NIT"><input value={contact.document} onChange={e=>setContact({...contact,document:e.target.value})}/></Field><Field label="Teléfono"><input value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value})}/></Field><Field label="Correo"><input value={contact.email} onChange={e=>setContact({...contact,email:e.target.value})}/></Field><Field label="Dirección"><input value={contact.address} onChange={e=>setContact({...contact,address:e.target.value})}/></Field></div><Field label="Notas"><textarea value={contact.notes} onChange={e=>setContact({...contact,notes:e.target.value})}/></Field></div><footer><Button kind="secondary" onClick={()=>setModal(null)}>Cancelar</Button><Button disabled={saving||!ready} onClick={saveContact}>Guardar contacto</Button></footer></Modal>}
 {modal==="transaction"&&<Modal title="Registrar movimiento financiero" onClose={()=>setModal(null)}><div className="modalBody"><div className="formGrid"><Field label="Tipo"><select value={trans.loan?"Préstamo recibido":trans.type} onChange={e=>{const loan=e.target.value==="Préstamo recibido";setTrans({...trans,type:e.target.value==="Egreso"?"Egreso":"Ingreso",loan,category:loan?"Préstamo":trans.loan?"":trans.category,method:"Efectivo"})}}><option>Ingreso</option><option>Egreso</option><option>Préstamo recibido</option></select></Field><Field label="Fecha"><input type="date" value={trans.date} onChange={e=>setTrans({...trans,date:e.target.value})}/></Field><Field label="Categoría"><input value={trans.category} onChange={e=>setTrans({...trans,category:e.target.value})}/></Field><Field label="Valor (COP)"><Num value={trans.amount} onChange={n=>setTrans({...trans,amount:n})}/></Field><Field label="Medio de pago"><select value={trans.method} onChange={e=>setTrans({...trans,method:e.target.value})}>{methods.filter(m=>!trans.loan||m!=="Crédito").map(m=><option key={m}>{m}</option>)}</select></Field>{(trans.loan||trans.method==="Crédito")&&<Field label="Vencimiento opcional"><input type="date" min={trans.date} value={trans.due||""} onChange={e=>setTrans({...trans,due:e.target.value})}/></Field>}</div>{trans.loan&&<p>Registra el dinero que recibiste prestado. Si debes directamente al proveedor, usa Crédito en la compra en lugar de registrar un préstamo.</p>}<Field label={trans.loan?"Quién te prestó y concepto":"Concepto"}><textarea value={trans.description} onChange={e=>setTrans({...trans,description:e.target.value})}/></Field></div><footer><Button kind="secondary" onClick={()=>setModal(null)}>Cancelar</Button><Button disabled={saving||!ready} onClick={async()=>{if(trans.date>today()||((trans.loan||trans.method==="Crédito")&&trans.due&&trans.due<trans.date))return setNotice("Revisa la fecha y el vencimiento.");if(!trans.description.trim()||!trans.category.trim()||!trans.date||!(trans.amount>0))return setNotice("Completa los datos y un valor positivo.");if(await save({...data,transactions:[trans,...data.transactions]},"Movimiento financiero: "+trans.description))setModal(null)}}>Guardar movimiento</Button></footer></Modal>}
 {modal==="movement"&&<Modal title="Ajuste de inventario" onClose={()=>setModal(null)}><div className="modalBody"><Field label="Producto"><select value={mv.productId} onChange={e=>setMv({...mv,productId:e.target.value})}><option value="">Seleccionar</option>{data.products.map(p=><option key={p.id} value={p.id}>{p.name} · libre {info(p).free} · manual {p.reserved} · cotizado {info(p).quoted}</option>)}</select></Field><div className="formGrid"><Field label="Movimiento"><select value={mv.kind} onChange={e=>setMv({...mv,kind:e.target.value})}>{["Entrada","Salida","Reservar","Liberar reserva","Tester","Dañado","Devolución"].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Unidades"><Num min={1} value={mv.qty} onChange={n=>setMv({...mv,qty:n})}/></Field></div><Field label="Motivo del ajuste *"><textarea value={mv.note} onChange={e=>setMv({...mv,note:e.target.value})}/></Field></div><footer><Button kind="secondary" onClick={()=>setModal(null)}>Cancelar</Button><Button disabled={saving||!ready} onClick={saveMovement}>Confirmar ajuste</Button></footer></Modal>}
 {modal==="sale"&&<Desk original={editing} type={saleType} data={data} methods={methods} saving={saving} error={error} Modal={Modal} Photo={Photo} close={()=>editing?viewSale(editing):setModal(null)} view={viewSale} save={save}/>}
 {modal==="receipt"&&receipt&&<PaymentDocument edit={(x:Sale)=>openSale(x.type,x)} data={data} doc={receipt} save={save} close={()=>setModal(null)} busy={saving} error={error} cancel={annul} view={viewSale}/>}
 </div>
}
const paymentTotal=paid,businessDate=today
function Collections({ data, view }) {
  const h = React.createElement,
    [open, toggle] = React.useState(false),
    [search, query] = React.useState(""),
    [filter, choose] = React.useState("Activos"),
    { rows, sales, deposits, total, active, advances } =
      collectionSummary(data),
    visible = rows.filter(
      (p) =>
        (filter === "Anulados"
          ? p.voided
          : !p.voided && (filter === "Activos" || filter === p.doc.type)) &&
        normalize(
          [
            buyer(data, p.doc),
            p.doc.number,
            p.note,
            p.method,
            p.date,
            "AB-" + p.id.slice(0, 8),
          ].join(" "),
        ).includes(normalize(search)),
    );
  return h(
    "section",
    { className: "panel pay10" },
    h(
      "style",
      null,
      `
 .pay10 .fig10{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:15px}
 .pay10 .fig10 div{display:grid;gap:4px;min-width:0}.pay10 .fig10 b{font-size:clamp(17px,2vw,24px);overflow-wrap:anywhere}
 .pay10 .fig10 div:first-child b{color:#49e1af}.pay10 small{color:#a9bfb8;font-size:12px;display:block}
 .pay10 .row10{display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:space-between}
 .pay10 .entry10{width:100%;text-align:left;border-top:1px solid #345048;padding:14px 0;cursor:pointer}
 .pay10 .entry10:hover{color:#49e1af}.pay10 .entry10 span:last-child{text-align:right}
 .pay10 .field{flex:1 1 140px}.pay10 .search10{margin:16px 0}
 @media(max-width:700px){.pay10 .fig10{grid-template-columns:repeat(2,minmax(0,1fr));font-size:13px}.pay10 .fig10 div:first-child{grid-column:1/-1}.pay10 .fig10 div:first-child b{font-size:24px}.pay10 .entry10 span{max-width:100%;overflow-wrap:anywhere}}
 `,
    ),
    h(
      "div",
      { className: "fig10" },
      h(
        "div",
        null,
        "Total recibido de clientes",
        h("b", null, money(total)),
        h("small", null, "Acumulado de ventas y cotizaciones"),
      ),
      h(
        "div",
        null,
        "Cobrado en ventas",
        h("b", null, money(sales)),
        h("small", null, "Incluye los abonos ya facturados"),
      ),
      h(
        "div",
        null,
        "Anticipos de cotizaciones",
        h("b", null, money(deposits)),
        h("small", null, advances.length + " abonos sin facturar"),
      ),
    ),
    h(
      "div",
      { className: "row10" },
      h(
        "small",
        null,
        active.length +
          " abonos activos · Los pagos de contado están incluidos en ventas.",
      ),
      h(
        Button,
        { kind: "secondary", onClick: () => toggle(!open) },
        open ? "Ocultar historial" : "Historial de abonos",
      ),
    ),
    open &&
      h(
        "div",
        null,
        h(
          "div",
          { className: "row10 search10" },
          h(
            "label",
            { className: "field" },
            "Buscar abono",
            h("input", {
              value: search,
              placeholder: "Cliente, documento, fecha o medio",
              onChange: (e) => query(e.target.value),
            }),
          ),
          h(
            "label",
            { className: "field" },
            "Mostrar abonos",
            h(
              "select",
              { value: filter, onChange: (e) => choose(e.target.value) },
              ["Activos", "Cotización", "Venta", "Anulados"].map((x) =>
                h("option", { key: x }, x),
              ),
            ),
          ),
        ),
        visible.length
          ? visible.map((p) =>
              h(
                "button",
                {
                  key: p.id,
                  className: "row10 entry10",
                  onClick: () => view({ ...p.doc, openPayment: p.id }),
                },
                h(
                  "span",
                  null,
                  h("b", null, buyer(data, p.doc)),
                  h(
                    "small",
                    null,
                    p.doc.type +
                      " " +
                      p.doc.number +
                      " · " +
                      p.date +
                      " · " +
                      p.method,
                  ),
                ),
                h(
                  "span",
                  null,
                  h("b", null, money(p.amount)),
                  h(
                    "small",
                    null,
                    p.voided ? "Anulado · Ver recibo" : "Ver recibo ›",
                  ),
                ),
              ),
            )
          : h("p", null, "No hay abonos para esta selección."),
      ),
  );
}
function PaymentDocument({
  edit,
  data,
  doc: inputDoc,
  save,
  close,
  busy,
  error,
  cancel,
  view,
}) {
  const { openPayment, ...doc } = inputDoc;
  const h = React.createElement,
    state = React.useState,
    cfg = data.settings,
    [mode, set] = state(""),
    [value, amount] = state(""),
    [day, date] = state(businessDate),
    [method, pick] = state("Efectivo"),
    [memo, note] = state(""),
    [selected, select] = state(openPayment || ""),
    [amountDraft, setAmountDraft] = state([]),
    [adjustReason, setAdjustReason] = state(""),
    quote = doc.type !== "Venta",
    active = doc.status === "Confirmada",
    history = (data.payments || []).filter((p) => p.source === doc.id),
    receipt = history.find((p) => p.id === selected),
    tracked = quote || doc.method === "Crédito",
    paid = tracked ? paymentTotal(data, doc.id) : doc.total,
    left = doc.total - paid,
    eligible = active && tracked && left > 0,
    valid =
      eligible &&
      Number.isSafeInteger(+value) &&
      +value > 0 &&
      +value <= left &&
      day >= (doc.quoteDate || doc.date) &&
      day <= businessDate(),
    client = data.contacts.find((c) => c.id === doc.customer),
    ref = (p) => "AB-" + p.id.slice(0, 8).toUpperCase(),
    btn = (label, fn, disabled = false, kind = "secondary") =>
      h(Button, { kind, disabled: busy || disabled, onClick: fn }, label),
    line = (a, b, cls = "") =>
      h(
        "div",
        { className: "duo " + cls },
        h("span", null, a),
        h("b", null, b),
      ),
    field = (name, node) => h("label", { className: "field" }, name, node),
    kind = receipt
      ? "Recibo de abono"
      : quote
        ? "Cotización"
        : "Factura interna",
    atPayment =
      receipt &&
      (receipt.balanceAfter ??
        doc.total -
          sum(
            history
              .slice(history.indexOf(receipt))
              .filter((p) => !p.voided)
              .map((p) => p.amount),
          ));
  function startCorrection(){
    setAmountDraft(doc.lines.map(l=>({price:String(l.price),cost:String(l.cost)})));
    setAdjustReason("");
    set("correct");
  }
  function changeAmount(i,key,value){
    setAmountDraft(old=>old.map((l,j)=>i===j?{...l,[key]:value}:l));
  }
  let correction=null, correctionProblem="";
  if(mode==="correct"){
    try{correction=correctSaleAmounts(data,doc.id,amountDraft,adjustReason)}
    catch(e){correctionProblem=e.message}
  }
  const correctedTotal=sum(amountDraft.map((l,i)=>Number(l.price)*(doc.lines[i]?.qty||0)));
  const correctedCost=sum(amountDraft.map((l,i)=>Number(l.cost)*(doc.lines[i]?.qty||0)));
  async function commitCorrection(){
    if(!correction||busy)return;
    if(await save(correction.state,correction.event)){
      set("");
      view(correction.sale);
    }
  }
  async function record() {
    if (!valid || busy) return;
    const p = {
      id: uid(),
      source: doc.id,
      date: day,
      amount: +value,
      method,
      note: memo.trim(),
      balanceAfter: left - value,
      advance: quote,
    };
    if (
      await save(
        { ...data, payments: [p, ...(data.payments || [])] },
        "Abono " +
          doc.number +
          " · " +
          ref(p) +
          " · " +
          money(p.amount) +
          " · " +
          method,
      )
    ) {
      select(p.id);
      set("");
      amount("");
      note("");
      date(businessDate());
    }
  }
  async function undo(p) {
    const reason = window
      .prompt("Motivo para anular el abono de " + money(p.amount))
      ?.trim();
    if (reason && !busy)
      await save(
        {
          ...data,
          payments: data.payments.map((x) =>
            x.id === p.id ? { ...x, voided: reason } : x,
          ),
        },
        "Anulación " + ref(p) + " · " + doc.number + " · " + reason,
      );
  }
  const find = (id) => data.products.find((p) => p.id === id),
    other = reservations(data,doc.id), missing = doc.lines.find(
      (l) => !find(l.productId)?.active || other(find(l.productId)).free < sum(doc.lines.filter(a=>a.productId===l.productId).map(a=>a.qty)),
    );
  async function convert() {
    if (!active || !quote || busy || missing || (left && !doc.customer)) return;
    const lines = doc.lines.map((l) => ({
        ...l,
        cost: find(l.productId).cost,
      })),
      today = businessDate(),
      sale = {
        ...doc,
        lines,
        quoteDate: doc.date,
        date: today,
        method: "Crédito",
        type: "Venta",
        cost: sum(lines.map((l) => l.cost * l.qty)),
        exception: lines.some((l) => l.price < priceRule(l.cost, cfg).min)
          ? "Precio acordado en cotización"
          : undefined,
      },
      products = data.products.map((p) => ({
        ...p,
        stock:
          p.stock -
          sum(lines.filter((l) => l.productId === p.id).map((l) => l.qty)),
      })),
      movements = [
        ...lines.map((l) => ({
          id: uid(),
          date: today,
          productId: l.productId,
          kind: "Venta",
          qty: -l.qty,
          note: doc.number,
        })),
        ...data.movements,
      ];
    if (
      await save(
        {
          ...data,
          products,
          movements,
          sales: data.sales.map((s) => (s.id === sale.id ? sale : s)),
        },
        "Venta desde cotización " + doc.number + " · Saldo " + money(left),
      )
    ) {
      set("");
      view(sale);
    }
  }
  React.useEffect(() => {
    const panel = document.querySelector(".paper9")?.parentElement;
    if (panel) panel.scrollTop = mode ? panel.scrollHeight : 0;
  }, [mode, selected]);
  return h(
    Modal,
    {
      wide: true,
      title: kind + " · " + doc.number,
      onClose: () => !busy && close(),
    },
    h(
      "style",
      null,
      `
 .paper9{border:1px solid #d8e3de;border-top:6px solid #104938;overflow-wrap:anywhere;font-size:14px;line-height:1.55}
 .paper9 .duo{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:4px 0}
 .paper9 .duo b{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
 .paper9 .brand9{font: bold 28px Georgia;color:#115541;letter-spacing:-.6px}
 .paper9 .head10{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid #c5a365;padding-bottom:15px;margin-bottom:12px}
 .paper9 .head10 img{max-width:100px;max-height:62px}
 .paper9 .meta10{border-left:3px solid #c5a365;padding-left:12px;margin:12px 0 16px}
 .paper9 .summary10{padding:10px 14px;background:#f1f7f4;border-radius:9px;margin:15px 0;border:1px solid #dce9e3;break-inside:avoid}
 .paper9 .foot10{text-align:center;border-top:1px solid #d4dfda;margin-top:20px;padding-top:12px}
 .paper9 .foot10 p{font:italic 17px Georgia;color:#174e40}
 .paper9 .hero9 b{font-size:22px}
 @media(max-width:500px){.paper9 .duo{flex-wrap:wrap;gap:4px}.paper9 .hero9 b{font-size:19px}.paper9 .summary10{padding:8px}}
 .paper9 .hero9{font-size:19px;color:#12563e;border-top:1px solid #a7caba;margin-top:10px;padding:12px 0}
 .paper9 .tag9{letter-spacing:2px;font-size:11px;text-transform:uppercase;color:#705429;font-weight:bold;margin-top:16px}
 .paper9 p{margin:4px 0;color:#42564f;font-size:13px}
 .paper9 .item9{padding:9px 0;border-bottom:1px solid #dde7e3;break-inside:avoid}
 .paper9 .item9 small{display:block}
 .paper9 img{max-height:65px;max-width:160px}
 .actions9{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin-top:14px}
 .actions9 label{flex:1 1 145px;min-width:0}
 .actions9 strong{flex:1 1 190px;font-size:14px}
 @media print{.hide9,.modalBackdrop .hide9{display:none!important}.paper9 .duo{break-inside:avoid}.modalBackdrop .modal.wide{max-width:none;max-height:none;overflow:visible}.paper9{padding:12px}}
 `,
    ),
    h(
      "div",
      { className: "modalBody" },
      h(
        "div",
        { className: "receipt paper9", id: "printReceipt" },
        h(
          "div",
          { className: "head10" },
          h("div", { className: "brand9" }, cfg.name),
          cfg.logo && h(PrivateImage, { src: cfg.logo, alt: "Logo" }),
        ),
        h(
          "p",
          null,
          [cfg.nit && "NIT " + cfg.nit, cfg.phone, cfg.address, cfg.email]
            .filter(Boolean)
            .join(" · "),
        ),
        h(
          "div",
          { className: "meta10" },
          h(
            "div",
            { className: "tag9" },
            kind + " · " + (receipt ? ref(receipt) : doc.number),
          ),
          line(buyer(data, doc), receipt?.date || doc.date),
        ),
        client?.document && h("p", null, "Documento " + client.document),
        receipt &&
          h(
            "p",
            null,
            (receipt.advance ? "Cotización " : "Documento ") + doc.number,
          ),
        !receipt &&
          doc.quoteDate &&
          h("p", null, "Cotización del " + doc.quoteDate),
        (!active || receipt?.voided) &&
          h(
            "b",
            { style: { color: "#aa3020" } },
            "ANULADO · " + (receipt?.voided || doc.voidReason),
          ),
        h("div", { className: "tag9" }, "Detalle en COP"),
        doc.lines.map((l, i) =>
          h(
            "div",
            { key: i, className: "item9" },
            line(l.name, money(l.qty * l.price)),
            h(
              "small",
              null,
              l.qty +
                " × " +
                money(l.price) +
                (l.base > l.price
                  ? " · Descuento por unidad " + money(l.base - l.price)
                  : ""),
            ),
          ),
        ),
        h(
          "div",
          { className: "summary10" },
          line("Total", money(doc.total)),
          receipt
            ? h(
                React.Fragment,
                null,
                line("Abono recibido", money(receipt.amount), "hero9"),
                line("Medio de pago", receipt.method),
                !receipt.voided &&
                  line("Pagado hasta ese abono", money(doc.total - atPayment)),
                h("p", null, receipt.note),
                !receipt.voided &&
                  line(
                    receipt.balanceAfter == null
                      ? "Saldo reconstruido al abonar"
                      : "Saldo al registrar el abono",
                    money(atPayment),
                  ),
              )
            : h(
                React.Fragment,
                null,
                history
                  .filter((p) => !p.voided)
                  .slice()
                  .reverse()
                  .map((p) =>
                    h(
                      "div",
                      { key: p.id },
                      line(p.date + " · " + p.method, money(p.amount)),
                    ),
                  ),
                !tracked && line("Medio de pago", doc.method),
                doc.cash != null &&
                  line(
                    "Recibido " + money(doc.cash) + " · Cambio",
                    money(doc.cash - doc.total),
                  ),
                active && line("Total pagado", money(paid)),
                active &&
                  line(
                    left ? "Saldo pendiente" : "Pagado en su totalidad",
                    money(left),
                    "hero9",
                  ),
                doc.due && left > 0 && h("p", null, "Vence " + doc.due),
                h("p", null, doc.notes),
              ),
        ),
        h(
          "div",
          { className: "foot10" },
          h(
            "p",
            null,
            quote && !receipt
              ? "Cotización con reserva de inventario."
              : cfg.receiptNote,
          ),
          h(
            "small",
            null,
            "Documento interno. No corresponde a una factura electrónica DIAN.",
          ),
        ),
      ),
      h(
        "div",
        { className: "hide9" },
        error && h("p", { role: "alert" }, error),
        !receipt && !mode && doc.internalNote && h("p",{className:"muted"},"Nota interna · "+doc.internalNote),
        !receipt &&
          !mode &&
          history.map((p) =>
            h(
              "div",
              { className: "actions9", key: p.id },
              h(
                "strong",
                null,
                p.date +
                  " · " +
                  money(p.amount) +
                  " · " +
                  p.method +
                  (p.voided ? " · Anulado" : ""),
              ),
              btn("Ver recibo", () => select(p.id)),
              !p.voided && active && btn("Anular abono", () => undo(p)),
            ),
          ),
        mode === "correct" && h("section",{className:"panel",style:{marginTop:16}},
          h("h3",null,"Corregir importes de la venta"),
          h("p",null,"Cambia el precio o costo unitario. No se modifica el inventario ni la cantidad vendida. El costo es cero cuando solo registras una comisión sin costo propio."),
          ...amountDraft.map((l,i)=>h("div",{key:i,className:"item9"},
            h("b",null,doc.lines[i]?.name+" · "+doc.lines[i]?.qty+" unidad(es)"),
            h("div",{className:"actions9"},
              field("Precio unitario (COP)",h("input",{type:"number",min:1,step:1,value:l.price,disabled:busy,onChange:e=>changeAmount(i,"price",e.target.value)})),
              field("Costo unitario (COP)",h("input",{type:"number",min:0,step:"any",value:l.cost,disabled:busy,onChange:e=>changeAmount(i,"cost",e.target.value)}))
            )
          )),
          h("div",{className:"summary10"},line("Total anterior",money(doc.total)),line("Nuevo total",money(correctedTotal)),line("Nuevo costo",money(correctedCost,2)),line("Nueva utilidad",money(correctedTotal-correctedCost,2))),
          field("Motivo obligatorio (se guarda en Auditoría)",h("textarea",{value:adjustReason,disabled:busy,placeholder:"Ej.: comisión por venta en consignación",onChange:e=>setAdjustReason(e.target.value)})),
          correctionProblem&&h("p",{role:"status",className:"muted"},correctionProblem),
          doc.cash!=null&&correctedTotal!==doc.total&&h("p",null,"Se conservará el efectivo original en Auditoría; el comprobante actualizado no mostrará un cambio incorrecto.")
        ),
        mode === "add" &&
          h(
            "div",
            { className: "actions9" },
            field(
              "Abono en pesos",
              h("input", {
                autoFocus: true,
                type: "number",
                min: 1,
                max: left,
                value,
                onChange: (e) => amount(e.target.value),
              }),
            ),
            field(
              "Fecha del pago",
              h("input", {
                type: "date",
                value: day,
                min: doc.quoteDate || doc.date,
                max: businessDate(),
                onChange: (e) => date(e.target.value),
              }),
            ),
            field(
              "Medio de pago",
              h(
                "select",
                { value: method, onChange: (e) => pick(e.target.value) },
                methods
                  .filter((m) => m !== "Crédito")
                  .map((m) => h("option", { key: m }, m)),
              ),
            ),
            field(
              "Referencia opcional",
              h("input", {
                value: memo,
                onChange: (e) => note(e.target.value),
              }),
            ),
            h(
              "strong",
              null,
              valid
                ? "Queda pendiente " + money(left - value)
                : "Ingresa entre $1 y " + money(left) + " y una fecha válida.",
            ),
          ),
        mode === "convert" &&
          h(
            "p",
            null,
            missing
              ? "Revisa las demás reservas, las unidades físicas o el estado de " + missing.name
              : left && !doc.customer
                ? "Para facturar a consumidor final completa el pago primero."
                : "Se descontará el inventario y se conservará el número del documento. " +
                  (left
                    ? "Quedarán por cobrar " + money(left) + "."
                    : "El pedido ya está pagado."),
          ),
      ),
    ),
    h(
      "footer",
      null,
      mode
        ? btn("Volver", () => set(""))
        : receipt
          ? btn("Volver al documento", () => select(""))
          : active &&
            btn("Anular documento", () => cancel(doc), tracked && paid > 0),
      !mode && !receipt && active && btn(quote?"Editar cotización":"Editar cliente y notas",()=>edit(doc)),
      !mode && !receipt && active && !quote && btn("Corregir importes",startCorrection),
      mode==="correct" && btn("Guardar corrección",commitCorrection,!correction,"primary"),
      !mode && btn("Imprimir / PDF", () => window.print()),
      !receipt &&
        !mode &&
        quote &&
        active &&
        btn("Facturar", () => set("convert")),
      !receipt &&
        !mode &&
        eligible &&
        btn("Registrar abono", () => set("add"), false, "primary"),
      mode === "add" && btn("Guardar y ver recibo", record, !valid, "primary"),
      mode === "convert" &&
        btn(
          "Confirmar venta",
          convert,
          !!missing || (!!left && !doc.customer),
          "primary",
        ),
    ),
  );
}

function ScentEditor({p,set}:{p:Product,set:any}){
 const s=p.styling||{}, update=(delta:any)=>set((old:Product)=>old.id===p.id?{...old,styling:{...old.styling,...delta}}:old)
 async function upload(file:File,key:string){
 try{const img=await createImageBitmap(file),c=document.createElement('canvas'),w=Math.min(img.width,img.height)
 c.width=c.height=144;c.getContext('2d')!.drawImage(img,(img.width-w)/2,(img.height-w)/2,w,w,0,0,144,144);img.close()
 const pic=c.toDataURL('image/webp',.75);if(pic.length>24000)throw Error();update({[key]:pic})
 }catch{alert('No se pudo leer la imagen. Prueba con un PNG o JPG más sencillo.')}}
 return <section style={{gridColumn:'1/-1',display:'grid',gap:14}}>
 <h3>ASTRÉON · Presentación en tienda</h3>
 <small>La foto del producto flota automáticamente. Usa un PNG o WebP con fondo transparente para que se vea el paisaje.</small>
 {['Portada','Selección de la casa'].map((title,i)=>{const k=i?'house':'hero';return <label key={k}><input style={{width:18,height:18}} type="checkbox" checked={s[k]!==false} onChange={e=>update({[k]:e.target.checked})}/> {title} · solo con existencias</label>})}
 <Field label="Fondo espacial"><select value={s.sky??''} onChange={e=>update({sky:e.target.value})}><option value="">Automático</option>{['Órbita violeta','Luna glacial','Océano azul','Aurora turquesa','Eclipse dorado'].map((t,i)=><option key={i} value={i}>{t}</option>)}</select></Field>
 <Field label="Consejo de uso"><textarea maxLength={900} placeholder="¿Para qué momento, ocasión o clima lo recomiendas?" value={s.tip||''} onChange={e=>update({tip:e.target.value})}/></Field>
 <small>Notas por etapa. Separa los ingredientes con comas. El primero define la imagen automática. Puedes subir otra foto para esa etapa.</small>
 {['Salida','Corazón','Fondo'].map((t,i)=>{const key='pic'+i;return <div key={t}><Field label={t}><input maxLength={100} placeholder={['Mango, limón','Lavanda','Vainilla'][i]} value={s['note'+i]??(p.olfactoryNotes||'').split(',')[i]?.trim()??''} onChange={e=>update({['note'+i]:e.target.value})}/></Field>
 <label>Imagen de {t.toLowerCase()}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)upload(file,key);e.target.value=''}}/></label>
 {s[key]&&<><img width="64" style={{borderRadius:'50%'}} src={s[key]} alt={t}/><button type="button" onClick={()=>update({[key]:''})}>Usar imagen automática</button></>}</div>})}</section>
}
