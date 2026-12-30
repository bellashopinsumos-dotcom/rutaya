const shop={products:[],cart:{},favorites:[],line:'',gender:'',whatsapp:'',loaded:false,synced:false};
const apiBase='https://xpnfdyfnaromfwkontid.supabase.co/functions/v1/astreon-api';const apiUrl=path=>apiBase+path;
const $shop=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>'$ '+new Intl.NumberFormat('es-CO',{maximumFractionDigits:0,useGrouping:true}).format(n);
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const searchQuery=()=>norm($shop('shop-search').value).trim().replace(/\s+/g,' ');
const nameMatches=(p,q)=>!!q&&norm(p.name).replace(/\s+/g,' ').includes(q);
const genderOf=p=>['Hombre','Mujer','Unisex'].includes(p.styling?.gender)?p.styling.gender:'';
const genderBadge=p=>genderOf(p)?'<span class="gender-badge">'+esc(genderOf(p))+'</span>':'';
const visibleProduct=p=>Number(p.stock)>0||p.styling?.showSoldOut===true;
const heroSort=(a,b)=>(a.styling?.heroOrder??999999)-(b.styling?.heroOrder??999999);
function catalogMatches(p,q,line,category,gender=''){if(line&&p.line!==line||category&&p.category!==category||gender&&genderOf(p)!==gender)return false;if(!visibleProduct(p))return nameMatches(p,q);return !q||norm([p.name,p.brand,p.category,p.notes,p.sku,genderOf(p)].join(' ')).replace(/\s+/g,' ').includes(q)}
try{shop.cart=JSON.parse(localStorage.getItem('astreon_cart_v1')||'{}');shop.favorites=JSON.parse(localStorage.getItem('astreon_favs_v1')||'[]')}catch{}
function saveShop(){try{localStorage.setItem('astreon_cart_v1',JSON.stringify(shop.cart));localStorage.setItem('astreon_favs_v1',JSON.stringify(shop.favorites))}catch{}let count=Object.values(shop.cart).reduce((a,b)=>a+Number(b||0),0);$shop('qty').textContent=count;$shop('shop-count').textContent=count}
const getProduct=id=>shop.products.find(p=>p.id===id);
let heroes=[],houseList=[],oi=0,last=''
const black=p=>/212.*vip.*black/i.test(p.name)
const world=p=>AstreonWorlds.resolve(p)
const worldStyle=p=>'--bg:'+world(p).bg
const titleOf=p=>p.name.replace(new RegExp('^'+(p.brand||'').replace(/[^a-z0-9 ]/gi,'_')+' +','i'),'')||p.name
function bottle(p){
 if(p.image)return '<i class="flacon custom"><img loading="lazy" src="'+esc(apiUrl(p.image))+'" alt=""></i>'
 if(black(p))return '<i class="flacon p0"></i>'
 return '<i class="flacon custom emblem"><b>✧<small>ASTRÉON</small></b></i>'
}
const img=p=>'<div class="shop-image world-theme" style="'+esc(worldStyle(p))+'">'+bottle(p)+'</div>'
const ingredients=['absenta','lavanda','vainilla','manzana','ciruela','almizcle','limon','cedro','menta','pimienta rosa','cacao']
function pyramid(p,full=false){
 const s=p.styling||{},old=p.notes?p.notes.split(','):black(p)?['Absenta','Lavanda','Vainilla negra']:[]
 let notes=['Salida','Corazón','Fondo'].map((label,i)=>{
 const name=(s['note'+i]??old[i]??'').trim();if(!name)return ''
 const key=norm(name.split(',')[0]),n=ingredients.findIndex(x=>key.startsWith(x)),pic=s['pic'+i]
 let art=n<0?'<i class="symbol">'+({mango:'🥭',rosa:'🌹',naranja:'🍊',fresa:'🍓',coco:'🥥',piña:'🍍',pina:'🍍',cereza:'🍒',durazno:'🍑',pera:'🍐'}[key]||'✦')+'</i>':'<i style="--posX:'+n%4*100/3+'%;--posY:'+Math.floor(n/4)*100/3+'%"></i>'
 if(key==='mango')art='<i class="mango"><svg viewBox="0 0 100 100"><path fill="#ea7621" d="M48 19C83 11 96 52 69 75S16 91 13 72Q12 64 24 48Q28 24 48 19"/><path fill="#ffbd36" d="M76 32Q89 82 26 85Q63 71 76 32"/><path fill="#ce3528" d="M29 47Q39 8 69 25Q44 24 29 47"/><path fill="#8eaf40" d="M54 22Q31 -4 9 24Q24 32 54 22"/></svg></i>'
 if(/^data:image\/(webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(pic))art='<i class="symbol"><img src="'+esc(pic)+'" alt=""></i>'
 return '<button '+(full?'data-phase="'+i+'" aria-pressed="false"':'data-product="'+esc(p.id)+'"')+'><span>'+art+'<small>'+label+'</small><strong>'+esc(full?name:name.split(',')[0])+'</strong></span></button>'
 }).join('')
 return notes?'<div class="notes">'+notes+'</div>':''
}
function show(i){
 if(!heroes.length)return
 let n=((i%heroes.length)+heroes.length)%heroes.length
 if(idx!==n&&!reduce){comet();burst('#ffe4bc')}
 idx=n;document.querySelectorAll('.scene').forEach((s,j)=>{s.classList.toggle('active',idx===j);s.inert=j!==idx;if(s.dataset.world){if(idx===j||j===(idx+1)%heroes.length||j===(idx+heroes.length-1)%heroes.length)s.style.cssText=s.dataset.world;else s.style.removeProperty('--bg')}})
 $('.count').textContent=(idx+1)+' / '+heroes.length
}
function orbitMove(n){
 if(!houseList.length)return
 const count=houseList.length;oi=((n%count)+count)%count
 let p=houseList[oi];orbitEl.className='world-theme';orbitEl.style.setProperty('--bg',world(p).bg);$('#house').textContent=p.brand;$('#chosen').textContent=titleOf(p);$('#orbit-gender').innerHTML=genderBadge(p)+(!p.stock?' <span class="stock-chip shop-stock out">Agotado</span>':'')
 document.querySelectorAll('.pick').forEach((el,i)=>{
 const half=Math.floor(count/2),x=(i-oi+count+half)%count-half,a=Math.abs(x)
 el.hidden=a>2;el.tabIndex=a>2?-1:0
 el.style.cssText='--pos:'+x+';--dist:'+a+';--size:'+([1,.66,.48][a]||.4)+';--z:'+(4-a)+';--light:'+([1,.85,.65][a]||.4)
 el.setAttribute('aria-pressed',i===oi)
 el.onclick=()=>i===oi?shopDetail(houseList[i].id):orbitMove(i)
 })
}
function syncHeroAvailability(){
 const live=shop.products.filter(visibleProduct),sig=JSON.stringify(live)
 if(last===sig)return
 last=sig;heroes=live.filter(p=>p.styling?.hero!==false).sort(heroSort);houseList=live;$('.controls').style.display=heroes.length<2?'none':'';orbitEl.style.display=live.length?'':'none'
 $('.controls').hidden=heroes.length<2;orbitEl.hidden=!houseList.length
 $('#sky').innerHTML=heroes.map(p=>{
 const ref=' data-product="'+esc(p.id)+'"'
 return '<article class="scene world-theme" data-world="'+esc(worldStyle(p))+'"><div class=art></div><div class=shade></div>'+bottle(p)+'<button class=focusBottle '+ref+' aria-label="'+esc(p.name)+'"></button><div class=copy><div class=label>'+(p.styling?.heroMode==='auto'&&p.styling?.heroSold?'Más vendidos · ':p.styling?.heroMode==='manual'?'Destacados · ':'')+esc(p.brand)+'</div><h1>'+esc(titleOf(p))+'</h1><div class=spec>'+lineLabel(p.line)+'</div><div class="hero-gender">'+genderBadge(p)+'</div>'+(!p.stock?'<div class="hero-stock"><span class="stock-chip shop-stock out">Agotado</span></div>':'')+'<p>'+esc(p.description||(black(p)?'Absenta, lavanda y vainilla negra. Una estela dulce y especiada para después del atardecer.':''))+'</p>'+pyramid(p)+'<div class=actions><button class=cta '+ref+'>Ver fragancia ⟶</button><button class=primaryBuy data-add="'+esc(p.id)+'" aria-label="Agregar a la bolsa" '+(!p.stock||!p.price?'disabled':'')+'>'+icon('bag')+'</button><button class=circle data-fav="'+esc(p.id)+'" aria-label="Favorito">'+icon('heart',shop.favorites.includes(p.id))+'</button></div></div></article>'
 }).join('')||'<article class="scene active p0"><div class=art></div><div class=copy><h1>ASTRÉON</h1><a class=cta href="#collection">Explorar tienda</a></div></article>'
 $('.showcase').querySelectorAll('.pick').forEach(b=>b.remove())
 $('.showcase').insertAdjacentHTML('beforeend',houseList.map(p=>'<button class="pick" aria-label="'+esc(p.name)+'">'+bottle(p)+'</button>').join(''))
 show(idx);orbitMove(oi)
}
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-phase]');if(!b)return
 let active=b.getAttribute('aria-pressed')!=='true'
 d.querySelectorAll('[data-phase]').forEach(el=>el.setAttribute('aria-pressed',el===b&&active))
 const art=d.querySelector('.shop-image'),old=art.querySelector('.macro');old?.remove()
 art.classList.toggle('explore',active)
 if(active){let node=b.querySelector('i').cloneNode(true);node.classList.add('macro');art.append(node)}
})

const displayPrice=p=>p.price>0?fmt(p.price):'Consultar precio';
const status=p=>p.stock>0?'':'Agotado';
const lineLabel=l=>l==='Original premium'?'Línea premium · Original':'Línea accesible · 1.1';
function renderShop(){
 const lines=['','Importada 1.1','Original premium'];if(!lines.includes(shop.line))shop.line='';
 $shop('shop-lines').innerHTML=lines.map(l=>'<button class="shop-pill" data-line="'+esc(l)+'" aria-pressed="'+(shop.line===l)+'">'+(l?l==='Original premium'?'Línea premium':'Línea accesible':'Todas')+'</button>').join('');
 document.querySelectorAll('.line-world').forEach(b=>b.setAttribute('aria-pressed',b.dataset.line===shop.line));
 const genders=['','Hombre','Mujer','Unisex'];if(!genders.includes(shop.gender))shop.gender='';
 $shop('shop-genders').innerHTML=genders.map(g=>'<button type="button" class="shop-pill gender-filter" data-gender="'+esc(g)+'" aria-pressed="'+(shop.gender===g)+'">'+(g||'Todos')+'</button>').join('');
 const premiumCount=shop.products.filter(p=>p.line==='Original premium'&&visibleProduct(p)).length;$shop('premium-line-copy').textContent=premiumCount?'Explora nuestra colección de perfumes originales.':'Próximamente. Dinos qué perfume te gustaría encontrar.';

 let q=searchQuery(),category=$shop('shop-category').value,sort=$shop('shop-sort').value;
 const list=shop.products.filter(p=>catalogMatches(p,q,shop.line,category,shop.gender));
 const noStock=!q&&!shop.products.some(p=>visibleProduct(p)&&(!shop.line||p.line===shop.line)&&(!category||p.category===category)&&(!shop.gender||genderOf(p)===shop.gender));
 list.sort((a,b)=>(b.stock>0)-(a.stock>0)||(sort==='low'?a.price-b.price:sort==='high'?b.price-a.price:a.name.localeCompare(b.name,'es')));
 $shop('shop-results').textContent=shop.loaded&&list.length?list.length+' fragancia'+(list.length===1?'':'s'):'';
 $shop('shop-grid').innerHTML=list.length?list.map(p=>'<article class="shop-card '+(p.stock?'':'sold-out')+'"><button data-product="'+esc(p.id)+'" style="display:block;width:100%;text-align:center">'+img(p)+'</button><div class="info"><small>'+esc(p.brand||'Perfumería')+'</small><button style="text-align:left;display:block" data-product="'+esc(p.id)+'"><h3>'+esc(p.name)+'</h3></button><div class="line-tag">'+esc(lineLabel(p.line))+' · '+esc(p.size||'Presentación por confirmar')+'</div><div class="gender-row">'+genderBadge(p)+'</div><span class="stock-chip shop-stock '+(p.stock?'':'out')+'">'+status(p)+'</span><div class="row"><strong class="price-text">'+displayPrice(p)+'</strong><button aria-label="Favorito" data-fav="'+esc(p.id)+'">'+(shop.favorites.includes(p.id)?'♥':'♡')+'</button></div><button class="cta" data-add="'+esc(p.id)+'" '+(!p.stock||!p.price?'disabled':'')+'>Agregar a la bolsa</button>'+(!p.price?'<button class="shop-pill" data-inquire="'+esc(p.id)+'">Consultar precio</button>':'')+'</div></article>').join(''):shop.loaded&&shop.line==='Original premium'&&!q&&!shop.gender&&!category&&!premiumCount?'<div class="shop-empty premium-empty"><h3>La línea premium está en camino</h3><p>Estamos preparando nuestra selección de perfumes originales. Cuéntanos qué fragancia te gustaría encontrar; tu solicitud llegará a nuestro equipo.</p><button class="shop-action" onclick="interestBox(&quot;Original premium&quot;)">Sugerir una fragancia</button></div>':'<div class="shop-empty"><h3>'+(shop.loaded?(noStock?'Sin fragancias disponibles':shop.products.length?'Sin coincidencias':'Catálogo en actualización'):'Cargando catálogo…')+'</h3><p>'+(shop.loaded?(noStock?'Cuando recibamos nuevas unidades aparecerán aquí. Si buscas una fragancia concreta, escribe su nombre.':shop.products.length?'Prueba otro nombre o filtro.':'Estamos actualizando nuestras existencias. Puedes preguntar por la fragancia que buscas.'):'Consultando inventario.')+'</p>'+(shop.loaded?'<button class="shop-pill" onclick="interestBox(&quot;Importada 1.1&quot;)">Consultar una fragancia</button>':'')+'</div>';
 if(shop.line==='Original premium'&&list.length&&!premiumCount)$shop('shop-grid').insertAdjacentHTML('beforeend','<div class="shop-empty"><p>¿Buscas otro perfume original?</p><button class="shop-pill" onclick="interestBox(&quot;Original premium&quot;)">Enviar sugerencia</button></div>');
}
async function loadShop(){try{let r=await fetch(apiUrl('/api/catalog'),{cache:'no-store'});if(!r.ok)throw Error();let data=await r.json();shop.products=data.products;shop.whatsapp=data.whatsapp;shop.loaded=true;shop.synced=data.synced;syncHeroAvailability();for(const id of Object.keys(shop.cart)){const p=getProduct(id);if(!p||!p.stock||!p.price)delete shop.cart[id];else shop.cart[id]=Math.min(p.stock,Math.max(0,Number(shop.cart[id])||0))}const oldCat=$shop('shop-category').value;const cats=[...new Set(shop.products.map(p=>p.category).filter(Boolean))].sort();$shop('shop-category').innerHTML='<option value="">Todas las categorías</option>'+cats.map(c=>'<option>'+esc(c)+'</option>').join('');$shop('shop-category').value=cats.includes(oldCat)?oldCat:'';renderShop();saveShop()}catch{$shop('shop-grid').innerHTML='<div class="shop-empty"><p>No se pudo cargar el catálogo. <button class="shop-pill" onclick="loadShop()">Reintentar</button></p></div>'}}
function addProduct(id,delta=1,open=false){let p=getProduct(id);if(!p)return;if(delta>0&&!p.stock){toast('Esta fragancia está agotada.');return}if(!p.price){interestBox(p.line,p.name);return}let v=(Number(shop.cart[id])||0)+delta;if(v>p.stock){toast('No hay más unidades disponibles.');return}if(v<=0)delete shop.cart[id];else shop.cart[id]=v;saveShop();if(open)bag();else toast('Fragancia agregada a tu bolsa')}
let toastTimer;function toast(msg){let el=$shop('shop-toast');el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2300)}
function shopDetail(id){let p=getProduct(id);if(!p)return;if(!visibleProduct(p)&&!nameMatches(p,searchQuery())){shopCatalog();return}panel('<div class=cinema>'+img(p)+'<h2>'+esc(p.name)+'</h2><small>'+esc(p.brand)+' · '+esc(lineLabel(p.line))+'</small><p class="scent-description">'+esc(p.description||(black(p)?'Absenta, lavanda y vainilla negra. Una estela dulce y especiada para después del atardecer.':''))+'</p>'+pyramid(p,true)+(p.styling?.tip?'<section class="scent-tip"><h3>Consejo de uso</h3><p>'+esc(p.styling.tip)+'</p></section>':'')+'<div class="shop-tags">'+[p.size,p.category,genderOf(p)].filter(Boolean).map(n=>'<span>'+esc(n.trim())+'</span>').join('')+'</div><div class="row"><strong class="price-text">'+displayPrice(p)+'</strong><span class="stock-chip shop-stock '+(p.stock?'':'out')+'">'+status(p)+'</span></div><button class="shop-action" data-add="'+esc(p.id)+'" '+(!p.stock||!p.price?'disabled':'')+'>Agregar a la bolsa</button><button class="shop-action shop-secondary" data-fav="'+esc(p.id)+'">'+(shop.favorites.includes(p.id)?'Quitar favorito':'Guardar favorito')+'</button></div>')}
function shopCatalog(){d.close();$shop('collection').scrollIntoView({behavior:reduce?'auto':'smooth'})}
function bag(){let items=Object.entries(shop.cart).map(([id,qty])=>({p:getProduct(id),qty})).filter(i=>i.p&&i.qty>0),sum=items.reduce((s,i)=>s+i.qty*i.p.price,0);panel('<h2>Tu bolsa</h2><small>Pedido en pesos colombianos</small>'+items.map(({p,qty})=>'<div class="row shop-cart-row">'+img(p)+'<div><strong>'+esc(p.name)+'</strong><div class="shop-muted">'+esc(p.line)+' · '+fmt(p.price*qty)+'</div></div><div class="actions"><button aria-label="Restar" data-dec="'+esc(p.id)+'">−</button>'+qty+'<button aria-label="Sumar" data-inc="'+esc(p.id)+'">+</button></div></div>').join('')+(items.length?'<div class="row">Subtotal <strong>'+fmt(sum)+'</strong></div><p class="shop-muted">La entrega y el pago se coordinan al confirmar tu pedido.</p><button class="shop-action" onclick="checkoutShop()">Solicitar pedido</button>':'<p style="margin-top:20px">Tu bolsa está vacía.</p>')+'<button class="shop-action shop-secondary" onclick="shopCatalog()">Seguir explorando</button>')}
function checkoutShop(){panel('<h2>Tu pedido</h2><p>Déjanos tus datos para confirmar la disponibilidad, el pago y la entrega.</p><form id="order-form" class="shop-form"><label>Nombre<input class="shop-field" name="customer" required autocomplete="name" maxlength="120"></label><label>WhatsApp o teléfono<input class="shop-field" name="phone" required autocomplete="tel" inputmode="tel" maxlength="25"></label><label>Ciudad<input class="shop-field" name="city" autocomplete="address-level2" maxlength="100"></label><label>Observaciones (opcional)<textarea class="shop-field" name="note" maxlength="500"></textarea></label><p class="shop-muted">Tus datos se usarán únicamente para gestionar esta solicitud de compra.</p><p class="shop-error" id="order-error" role="alert"></p><button class="shop-action" type="submit">Enviar solicitud</button><button class="shop-action shop-secondary" type="button" onclick="bag()">Volver a la bolsa</button></form>');$shop('order-form').onsubmit=async e=>{e.preventDefault();let form=e.currentTarget,b=form.querySelector('button[type=submit]');b.disabled=true;b.textContent='Enviando…';try{let payload=Object.fromEntries(new FormData(form));payload.items=Object.entries(shop.cart).filter(([id,n])=>n>0).map(([id,qty])=>({id,qty}));let r=await fetch(apiUrl('/api/order'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),data=await r.json();if(!r.ok)throw Error(data.error);shop.cart={};saveShop();let link=data.whatsapp?'https://wa.me/'+data.whatsapp+'?text='+encodeURIComponent('Hola ASTRÉON, acabo de solicitar el pedido '+data.id.slice(0,8).toUpperCase()+'. Total '+fmt(data.total)+'.') :'';panel('<h2>Solicitud recibida</h2><p>Referencia: <strong>'+esc(data.id.slice(0,8).toUpperCase())+'</strong></p><p style="margin-top:15px">Te contactaremos para confirmar tu pedido. No se ha realizado ningún cobro.</p>'+(link?'<a class="shop-action" href="'+esc(link)+'" target="_blank" rel="noopener">Continuar por WhatsApp</a>':'')+'<button class="shop-action shop-secondary" onclick="shopCatalog()">Volver al catálogo</button>')}catch(e){$shop('order-error').textContent=e.message||'Intenta nuevamente.';b.disabled=false;b.textContent='Enviar solicitud'}}}
function interestBox(line='Original premium',fragrance=''){
 panel('<h2>Cuéntanos qué buscas</h2><p>Recibiremos tu sugerencia para nuestra '+esc(lineLabel(line).toLowerCase())+'.</p><form class="shop-form" id="interest-form"><label>Perfume que buscas<input class="shop-field" name="fragrance" required maxlength="180" value="'+esc(fragrance)+'" placeholder="Ej. Lattafa Sublime"></label><label>Tu nombre (opcional)<input class="shop-field" name="customer" maxlength="100" autocomplete="name"></label><label>WhatsApp (opcional)<input class="shop-field" name="phone" maxlength="25" inputmode="tel" autocomplete="tel" placeholder="Si quieres que te avisemos"></label><label>Comentarios (opcional)<textarea class="shop-field" name="note" maxlength="600"></textarea></label><p class="shop-muted">Tus datos solo se utilizarán para responder esta consulta.</p><p class="shop-error" id="interest-error" role="alert"></p><button class="shop-action" type="submit">Enviar sugerencia</button></form>');
 $shop('interest-form').onsubmit=async e=>{e.preventDefault();let form=e.currentTarget,b=form.querySelector('button[type=submit]');b.disabled=true;try{let v=Object.fromEntries(new FormData(form));v.line=line;let r=await fetch(apiUrl('/api/interest'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)}),j=await r.json();if(!r.ok)throw Error(j.error||'No se pudo enviar.');panel('<h2>¡Gracias por tu sugerencia!</h2><p>Ya recibimos tu consulta. Si nos dejaste tu contacto, podremos avisarte cuando tengamos novedades.</p><button class="shop-action" onclick="shopCatalog()">Seguir explorando</button>')}catch(e){$shop('interest-error').textContent=e.message;b.disabled=false}}
}
function searchBox(){shop.line='';shop.gender='';$shop('shop-category').value='';renderShop();shopCatalog();$shop('shop-search').focus()}
function favorites(){let list=shop.products.filter(p=>visibleProduct(p)&&shop.favorites.includes(p.id));panel('<h2>Favoritos</h2>'+(list.length?list.map(p=>'<button class="row result" data-product="'+esc(p.id)+'">'+img(p)+'<span>'+esc(p.name)+'</span>'+displayPrice(p)+'</button>').join(''):'<p>Guarda tus fragancias favoritas desde el catálogo.</p>')+'<button class="shop-action" onclick="shopCatalog()">Explorar catálogo</button>')}
document.addEventListener('click',e=>{let el=e.target.closest('[data-line],[data-gender],[data-product],[data-add],[data-fav],[data-inc],[data-dec],[data-inquire]');if(!el)return;const v=el.dataset;if('line'in v){shop.line=v.line;$shop('shop-search').value='';$shop('shop-category').value='';renderShop();if(el.classList.contains('line-world'))$shop('shop-lines').scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'})}else if('gender'in v){shop.gender=v.gender;renderShop();$shop('shop-genders').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})}else if(v.inquire){let p=getProduct(v.inquire);if(p)interestBox(p.line,p.name)}else if(v.product)shopDetail(v.product);else if(v.add)addProduct(v.add,1);else if(v.inc)addProduct(v.inc,1,true);else if(v.dec)addProduct(v.dec,-1,true);else if(v.fav){shop.favorites=shop.favorites.includes(v.fav)?shop.favorites.filter(id=>id!==v.fav):[...shop.favorites,v.fav];saveShop();renderShop();document.querySelectorAll('.scene [data-fav]').forEach(b=>b.innerHTML=icon('heart',shop.favorites.includes(b.dataset.fav)));if(d.open)shopDetail(v.fav)}});
['shop-search','shop-category','shop-sort'].forEach(id=>$shop(id).addEventListener(id==='shop-search'?'input':'change',renderShop));
const motionButtons=[];
let userPaused=reduce;
function refreshMotion(){motionButtons.forEach(b=>{b.textContent=userPaused?'Activar movimiento':'Pausar movimiento';b.setAttribute('aria-pressed',String(userPaused))})}
function toggleMotion(){userPaused=!userPaused;reduce=userPaused;document.body.classList.toggle('motion-paused',userPaused);document.body.classList.toggle('motion-opt-in',!userPaused);playing=!userPaused;try{localStorage.setItem('astreon-motion',userPaused?'pause':'play')}catch{};if(!userPaused){document.querySelector('.showcase')?.classList.remove('fold');cycle();comet();draw(performance.now())}else cycle();refreshMotion()}
function motionButton(parent,extra=''){const b=document.createElement('button');b.type='button';b.className='motion-control '+extra;b.onclick=toggleMotion;parent.append(b);motionButtons.push(b)}
motionButton(document.getElementById('hero'),'motion-hero');motionButton(document.getElementById('orbit'));motionButton(document.querySelector('.shop-title'));refreshMotion();
saveShop();loadShop();setInterval(()=>{if(!document.hidden)loadShop()},30000);window.addEventListener('focus',()=>loadShop());
