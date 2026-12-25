import assert from 'node:assert/strict'
import {allocate,priceRule,empty,reservations} from './model.ts'
const order={lines:[{qty:1,unitCost:55000},{qty:10,unitCost:60000},{qty:1,unitCost:68000},{qty:1,unitCost:0}],expenses:[{amount:15000}],allocation:'unit'}
const a=allocate(order)
assert.equal(a.units,13)
assert.equal(a.total,738000)
assert.equal(a.lines[0].landed.toFixed(2),'56153.85')
order.expenses.push({amount:2000},{amount:9000})
assert.equal(allocate(order).total,749000)
assert.equal(allocate(order).lines[0].landed,57000)
assert.equal(priceRule(57000,empty.settings).target,98000)
assert.equal(priceRule(57000,empty.settings).min,95000)
for(let c=10;c<100000;c+=47)assert.ok(priceRule(c,empty.settings).min>=c/0.60-0.00001)
const p={id:'p',stock:2,reserved:0,active:true}
const quote={id:'Q',type:'Cotización',status:'Confirmada',lines:[{productId:'p',qty:2}]}
const state={...empty,sales:[quote]}
assert.equal(reservations(state)(p).free,0)
assert.equal(reservations(state)(p).label,'Reservado')
assert.equal(reservations(state,'Q')(p).free,2)
assert.equal(reservations(state)({...p,reserved:1}).shortage,1)
assert.equal(reservations(state)({...p,stock:4,reserved:1}).free,1)
for(const doc of [{...quote,status:'Anulada'},{...quote,type:'Venta'}]){
 const check=reservations({...state,sales:[doc]})
 assert.equal(check(p).free,2)
 assert.equal(check({...p,stock:0}).label,'Agotado')
}
console.log('OK')

import {correctSaleAmounts} from './model.ts'
const sale={id:'11',number:'V-00011',type:'Venta',status:'Confirmada',method:'Efectivo',cash:180000,total:180000,cost:130000,lines:[{name:'Loción A',productId:'a',qty:1,price:90000,cost:65000},{name:'Loción B',productId:'b',qty:1,price:90000,cost:65000}]}
const db={...empty,sales:[sale],products:[p],movements:[{id:'m'}]}
const draft=[{price:'25000',cost:'0'},{price:'25000',cost:'0'}]
const corrected=correctSaleAmounts(db,'11',draft,'Venta en consignación, $130.000 entregados')
assert.equal(corrected.sale.total,50000)
assert.equal(corrected.sale.cost,0)
assert.equal(corrected.sale.cash,undefined)
assert.equal(corrected.sale.number,sale.number)
assert.equal(corrected.state.products,db.products)
assert.equal(corrected.state.movements,db.movements)
assert.equal(corrected.state.payments,db.payments)
assert.match(corrected.event,/180.000/)
assert.equal(db.sales[0].total,180000)
assert.throws(()=>correctSaleAmounts({...db,payments:[{source:'11',amount:180000}]},'11',draft,'motivo'),/abonos activos/)
assert.throws(()=>correctSaleAmounts(db,'11',draft,''),/motivo/)
assert.throws(()=>correctSaleAmounts(db,'11',[{price:'25000',cost:''},{price:'25000',cost:'0'}],'motivo'),/costo/)
console.log('Corrección de importes OK')

import {correctReceivedPurchase} from './model.ts'
const po={id:'PO-1',number:'OC-0001',date:'2026-12-24',receivedAt:'2026-12-24',supplier:'',status:'Recibido',method:'Efectivo',lines:[{productId:'a',qty:2,unitCost:65000},{productId:'b',qty:1,unitCost:55000}],expenses:[{id:'shipping',label:'Envío',amount:5000}],allocation:'unit',notes:''}
const pd={...db,purchases:[po]}
const amended={...po,lines:po.lines.map(l=>l.productId==='a'?{...l,unitCost:0}:l)}
const pc=correctReceivedPurchase(pd,amended,'Mercancía ajena; no se pagó')
assert.equal(allocate(po).total-allocate(pc.purchase).total,130000)
assert.equal(allocate(pc.purchase).total,60000)
assert.equal(pc.state.products,pd.products)
assert.equal(pc.state.movements,pd.movements)
assert.equal(pc.state.sales,pd.sales)
assert.equal(pc.state.payments,pd.payments)
assert.equal(pd.purchases[0].lines[0].unitCost,65000)
assert.throws(()=>correctReceivedPurchase(pd,{...amended,lines:[{...po.lines[0],qty:1},po.lines[1]]},'motivo'),/cantidades/)
assert.throws(()=>correctReceivedPurchase(pd,amended,''),/motivo/)
assert.throws(()=>correctReceivedPurchase({...pd,payments:[{source:po.id,amount:50000}]},amended,'motivo'),/abonos activos/)
assert.equal(correctReceivedPurchase(pd,{...po,method:'Nequi'},'Medio incorrecto').purchase.method,'Nequi')
console.log('Corrección de compras recibidas OK')
