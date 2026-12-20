import assert from 'node:assert/strict'
import {allocate,priceRule,empty} from './model.ts'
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
console.log('OK')
