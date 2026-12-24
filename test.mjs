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
