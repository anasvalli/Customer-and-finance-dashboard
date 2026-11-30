// Run with: npm test. Checks the money rules, the demo data and the assistant.
import assert from 'node:assert/strict'
import * as d from '../src/db'
import { ask } from '../src/ai'
import { REPORTS } from '../src/reports'
import { range, rs, sum, today, addDays } from '../src/model'

const allZero = () => d.db.entries.forEach(e => assert.equal(sum(e.lines, l => l.amt), 0))
const sheet = () => {
  const [a, , , c] = REPORTS['Balance Sheet'](range('All'))
  assert.equal(a.foot![1], c.foot![1], 'balance sheet must balance')
}

// ---- demo data
assert.equal(d.db.customers.length, 40); assert.equal(d.db.orders.length, 60); assert.equal(d.db.employees.length, 8); assert.equal(d.db.suppliers.length, 4)
allZero(); sheet()
for (const a of d.moneyAccounts()) {
  let b = 0, low = 0
  for (let x = addDays(today(), -91); x <= today(); x = addDays(x, 1)) { b = d.balance(a.id, e => e.date <= x); low = Math.min(low, b) }
  console.log(a.name.padEnd(10), 'now', rs(b), ' lowest', rs(low))
  assert(low >= 0, a.name + ' goes negative in demo data')
}
for (const o of d.db.orders) assert(d.orderBalance(o.id) >= 0)
for (const e of d.db.employees) { assert(d.staffAdvance(e.id) >= 0); assert(d.staffDue(e.id) >= 0); console.log(e.name.padEnd(16), 'advance', d.staffAdvance(e.id), 'due', d.staffDue(e.id)) }
for (const s of d.db.suppliers) assert(d.supplierDue(s.id) > 0)
const count: Record<string, number> = {}
d.db.orders.forEach(o => count[o.stage] = (count[o.stage] || 0) + 1)
console.log(count, 'late', d.openOrders().filter(o => o.delivery < today()).length)
console.log(REPORTS['Profit & Loss'](range('All')).map(s => s.foot!.join(' ')).join(' | '))
console.log('entries', d.db.entries.length, 'size KB', Math.round(JSON.stringify(d.db).length / 1024))

// ---- money rules
const ali = d.db.customers.find(c => c.name === 'Ali Khan')!, o = d.ordersOf(ali.id)[0]
assert.equal(d.customerBalance(ali.id), 15000)
assert.throws(() => d.payOrder(o.id, 'cash', 20000)); assert.throws(() => d.payOrder(o.id, 'cash', -5)); assert.throws(() => d.payOrder(o.id, 'cash', NaN))
assert.throws(() => d.editOrder(o.id, { total: 10000 })); assert.equal(d.db.orders.find(x => x.id === o.id)!.total, 45000, 'failed edit must change nothing')
d.editOrder(o.id, { total: 50000 }); assert.equal(d.customerBalance(ali.id), 20000); d.editOrder(o.id, { total: 45000 })
assert.throws(() => d.cancelOrder(o.id))
const n = d.addOrder({ customerId: ali.id, garments: ['Kameez'], fabric: '', date: today(), trial: today(), delivery: today(), karigarId: '', total: 6000 }, 1000, 'bank')
assert.equal(d.orderBalance(n.id), 5000)
d.voidEntry(d.live().find(e => e.orderId === n.id && e.kind === 'payment')!.id); d.cancelOrder(n.id); assert.equal(d.customerBalance(ali.id), 15000)
const aslam = d.db.employees[0], adv = d.staffAdvance(aslam.id), due = d.salaryDue(aslam.id, '2030-01')
assert.equal(due.net, due.gross - adv)
d.paySalary(aslam.id, '2030-01', 'bank'); assert.equal(d.staffAdvance(aslam.id), 0); assert.throws(() => d.paySalary(aslam.id, '2030-01', 'bank'))
assert.throws(() => d.voidEntry(d.live().filter(e => e.kind === 'advance' && e.employeeId === aslam.id).pop()!.id))
assert.throws(() => d.addTransfer('cash', 'cash', 5)); assert.throws(() => d.transaction(() => { d.addExpense('x-chai', 'cash', 99); throw Error() }))
allZero(); sheet()

// ---- assistant: asking must never change anything
const before = JSON.stringify(d.db)
const has = (msg: string, ...want: string[]) => {
  const r = ask(msg), all = [r.text, ...(r.changes || []).map(c => c.text), ...(r.choices || []).map(c => c.label)].join('\n')
  console.log('\n> ' + msg + '\n' + all)
  for (const w of want) assert(all.includes(w), `"${msg}" should mention ${w}`)
  return r
}
const r1 = has('Ali Khan ka balance 5000 kar do aur aaj lunch 1500', 'Rs 15,000 → Rs 5,000', 'Expense: Staff Lunch, Rs 1,500')
const r2 = has('Ali ka balance 5000 kar do aur aaj lunch 1500', 'Which one', 'Ali Khan', 'Ali Raza')
const picked = ask('Ali ka balance 5000 kar do aur aaj lunch 1500', r2.choices![0].picks); assert.equal(picked.changes!.length, 2)
has('Aslam ko 3000 advance diya', 'Advance to Aslam Ansari: Rs 3,000')
has('aslm ko 3k peshgi', 'Advance to Aslam Ansari: Rs 3,000')
has('Ali Khan ne 10,000 diye jazzcash', 'Payment from Ali Khan: Rs 10,000', 'Rs 15,000 → Rs 5,000')
has('received 5 hazar from Ali Khan', 'Payment from Ali Khan: Rs 5,000')
has('Ali Khan ne 90000 diye', 'only owes Rs 15,000')
has('Ali Khan ka balence 5000 kar do', 'Rs 5,000')
has('chai 500, rickshaw 300 and bijli 35000', 'Chai', 'Transport', 'Electricity')
has('ghar 20000 le gaya', 'Taken home: Rs 20,000')
has('order 1049 deliver kar do', 'Ready → Delivered')
has('Ali Khan ka order trial pe daal do', 'Trial')
has('paid 5000 to Jama Cloth', 'Paid to Jama Cloth Traders')
has('is mahine kitna kharcha hua?', 'Spent this month'); has('how much did we spend this week?', 'Spent this week')
has('Ali Khan ka balance kitna hai?', 'owes Rs 15,000'); has('kaun se orders late hain', 'late orders'); has('cash kitna hai?', 'Cash: Rs')
has('kitna pending hai', 'Customers owe us'); has('profit kitna hua is mahine', 'Profit this month'); has('Khan ne 5000 diye', 'Which one'); has('asdf qwer', 'did not understand')
assert.equal(JSON.stringify(d.db), before, 'assistant must not save anything before Confirm')

// Confirm saves; a second Confirm on an old card is refused
d.transaction(() => r1.changes!.forEach(c => c.run(c.money!))); assert.equal(d.customerBalance(ali.id), 5000)
assert.throws(() => d.transaction(() => r1.changes!.forEach(c => c.run(c.money!))))
allZero(); sheet()
console.log('\nAll checks passed')
