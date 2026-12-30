/* ASTRÉON shared storefront/admin world catalog. */
(function(root){
 "use strict";
 const base=new URL('astreon/assets/',document.currentScript.src).href;
 const families=[
  ['citrica','Cítrica'],['fresca','Fresca / acuática'],['frutal','Frutal / tropical'],
  ['dulce','Dulce / gourmand'],['floral','Floral'],['verde','Verde / aromática'],
  ['madera','Amaderada'],['ambar','Ambarada / especiada'],['intensa','Intensa / oscura'],['suave','Suave / almizclada']
 ];
 const worlds=[
 ['Órbita violeta','visual-04.webp','intensa'],['Luna glacial','visual-06.webp','fresca'],['Océano azul','visual-08.webp','fresca'],['Aurora turquesa','visual-10.webp','verde'],['Eclipse dorado','visual-12.webp','ambar'],
 ['Amanecer solar',null,'citrica'],['Cristal polar',null,'fresca'],['Planeta coral',null,'frutal'],['Anillos de caramelo',null,'dulce'],['Nebulosa rosa',null,'floral'],['Aurora esmeralda',null,'verde'],['Horizonte del agujero negro',null,'intensa'],['Nebulosa violeta',null,'suave'],['Eclipse de fuego',null,'ambar'],
 ['Galaxia espiral',null,'fresca'],['Mar de plata',null,'suave'],['Estrellas gemelas',null,'floral'],['Anillos de jade',null,'verde'],['Lluvia de meteoros',null,'intensa'],['Luna de cobre',null,'madera'],['Planeta zafiro',null,'fresca'],['Aurora de limón',null,'citrica'],['Agujero negro índigo',null,'intensa']
 ].map(([name,file,family],i)=>({id:String(i),name,family,url:base+(file||'world-'+String(i).padStart(2,'0')+'.webp')}));
 const group={citrica:[5,21,6],fresca:[1,2,6,14,20],frutal:[7,9,16],dulce:[8,4,16,7,12],floral:[9,16,15,12],verde:[3,10,17,21],madera:[19,4,17,11],ambar:[4,8,19,13],intensa:[0,11,18,22,13],suave:[15,12,14,16]};
 const light=[
 ['natural','Original','linear-gradient(transparent,transparent)'],
 ['noche','Noche profunda','linear-gradient(120deg,rgba(4,6,24,.22),rgba(5,4,17,.46))'],
 ['halo','Halo de luz','radial-gradient(ellipse at 78% 40%,rgba(238,215,255,.22),transparent 52%)'],
 ['alba','Resplandor cálido','linear-gradient(125deg,rgba(65,20,8,.14),rgba(255,165,80,.23))'],
 ['niebla','Neblina estelar','radial-gradient(ellipse at 65% 90%,rgba(128,145,231,.33),transparent 62%)']
 ];
 const patterns={
 citrica:/\b(limon|lima|bergamota|mandarina|naranja|pomelo|toronja|citricos?|citric[ao]s?|yuzu|verbena)\b/g,
 fresca:/\b(acuatic[ao]s?|marin[ao]s?|oceano|menta|agua|mar|ozon[oi]|pepino|hielo|fresc[ao]s?|te verde)\b/g,
 frutal:/\b(mango|pina|manzana|pera|cereza|melocoton|durazno|fresa|ciruela|frambuesa|frutales?|frutal|tropical|maracuya|lichi|cassis|grosella)\b/g,
 dulce:/\b(vainilla|caramelo|praline|chocolate|cacao|azucar|miel|coco|malvavisco|dulces?|gourmand|tonka|cafe)\b/g,
 floral:/\b(rosa|rosas|jazmin|florales?|floral|peonia|violeta|gardenia|azahar|tuberosa|iris|magnolia|ylang)\b/g,
 verde:/\b(lavanda|salvia|romero|albahaca|eucalipto|verde|aromatic[ao]s?|hierbas?|galbano|hojas?)\b/g,
 madera:/\b(cedro|sandalo|vetiver|madera|amaderad[ao]s?|pachuli|patchouli|pino|musgo|guayaco)\b/g,
 ambar:/\b(ambar|ambarad[ao]s?|especias?|especiad[ao]s?|canela|cardamomo|pimienta|jengibre|incienso|resina|benjui|nuez moscada)\b/g,
 intensa:/\b(oud|cuero|tabaco|humo|ahumad[ao]s?|absenta|intens[ao]s?|oscur[ao]s?|licor|nocturn[ao]s?)\b/g,
 suave:/\b(almizcle|almizclad[ao]s?|atalcad[ao]s?|polvo|suaves?|algodon|musk)\b/g
 };
 const norm=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
 function family(p){const st=p.styling||{};if(Object.hasOwn(group,st.family))return st.family;
  const stages=[st.note0,st.note1,st.note2,p.notes||p.olfactoryNotes,p.description];
  const scores=Object.fromEntries(families.map(([k])=>[k,0]));
  for(let i=0;i<stages.length;i++)for(const [k,re] of Object.entries(patterns))scores[k]+=(norm(stages[i]).match(re)||[]).length*(i===4?.5:i===0?2.4:i===1?2.2:i===2?2:1.5);
  let best=Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0];
  return scores[best]>0?best:'';
 }
 const customImage=v=>typeof v==='string'&&v.length<=64000&&/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(v);
 function resolve(p){const st=p.styling||{},seed=hash(p.sku||p.id||p.name||'ASTREON'),f=family(p);
  let id=/^(0|[1-9]\d*)$/.test(String(st.sky??''))&&worlds[Number(st.sky)]?Number(st.sky):null;
  if(id===null){if(f)id=group[f][seed%group[f].length];else if(/212.*vip.*black/i.test(p.name))id=0;else if(/creed/i.test(p.name))id=1;else if(/layton/i.test(p.name))id=2;else id=seed%worlds.length;}
  const preset=light.find(row=>row[0]===st.light)||((st.sky!==undefined&&st.sky!==''&&st.light!=='auto')?light[0]:light[(seed>>>9)%light.length]);
  const w=st.sky==='custom'&&customImage(st.customSky)?{...worlds[id],id:'custom',name:'Fondo personalizado',url:st.customSky}:worlds[id];return {...w,detected:f,finish:preset[0],finishName:preset[1],bg:preset[2]+', url("'+w.url+'")'};
 }
 function editor(h,p,s,update,customControl){
  const w=resolve(p),options=(arr)=>arr.map(([value,label])=>h('option',{key:value,value},label));
  const select=(label,value,onChange,opts)=>h('label',{style:{display:'grid',gap:5,fontWeight:600}},label,h('select',{value,onChange:e=>onChange(e.target.value),style:{width:'100%'}},opts));
  return h('div',{style:{display:'grid',gap:10,padding:12,border:'1px solid #d7d2e4',borderRadius:12}},
   h('strong',null,'Universo visual · '+worlds.length+' mundos'),
   select('Para quién es el perfume',s.gender||'',v=>update({gender:v}),options([['','Sin clasificar'],['Hombre','Hombre'],['Mujer','Mujer'],['Unisex','Unisex']])),
   select('Familia olfativa',s.family||'',v=>update({family:v}),options([['','Automática según las notas y descripción'],...families])),
   select('Fondo espacial',s.sky??'',v=>update({sky:v}),options([['','Automático según familia'],...worlds.map(w=>[w.id,w.name]),...(customImage(s.customSky)?[['custom','Mi fondo personalizado']]:[])])),
   customControl||null,
   select('Iluminación',s.light||(s.sky!==''&&s.sky!=null?'natural':'auto'),v=>update({light:v}),options([['auto','Automática'],...light.map(x=>[x[0],x[1]])])),
   h('div',{style:{borderRadius:10,aspectRatio:'16 / 9',backgroundImage:w.bg,backgroundPosition:'center',backgroundSize:'cover',position:'relative',overflow:'hidden',display:'grid',placeItems:'center'}},p.photo?h('img',{src:p.photo,alt:'Vista previa',style:{position:'absolute',height:'76%',maxWidth:'55%',objectFit:'contain',filter:'drop-shadow(0 8px 10px #0008)'}}):null),
   h('small',null,w.name+' · '+w.finishName+(w.detected?' · '+(families.find(x=>x[0]===w.detected)||[])[1]: ' · Familia por definir')),
   h('small',null,'El fondo no modifica tu foto. Puedes usar un mundo predeterminado o subir tu propio paisaje y ajustar su iluminación.')
  );
 }
 root.AstreonWorlds={worlds,families,resolve,editor};
})(globalThis);
