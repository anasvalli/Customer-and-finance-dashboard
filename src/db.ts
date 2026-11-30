// The app's data. Prototype: kept in this browser (localStorage). Later: swap load/save for Supabase.
import { useSyncExternalStore } from 'react'
import { type Audit, type DB, type Entry, type Kind, type Line, type Order, KINDS, move, nice, rs, sum, today, uid } from './model'
import { makeSeed } from './seed'

const KEY = 'yahya-g-v1'
const store = typeof window === 'undefined' ? null : window.localStorage
export let db: DB = load()
let version = 0
let busy = false
const subs = new Set<() => void>()

function load(): DB {
  try { const s = store?.getItem(KEY); if (s) return JSON.parse(s) } catch { /* use fresh demo data */ }
  return makeSeed()
}
function save() {
  if (busy) return // inside transaction(): saved once at the end
  try { store?.setItem(KEY, JSON.stringify(db)) } catch { throw Error('Storage is full. Remove some order photos.') }
  version++
  subs.forEach(f => f())
}
export function useDb() {
  useSyncExternalStore(cb => (subs.add(cb), () => { subs.delete(cb) }), () => version)
  return db
}
export function resetDemo() { db = makeSeed(); save() }

/** All or nothing: if any step fails, nothing is saved. */
export function transaction<T>(fn: () => T): T {
  if (busy) return fn()
  const before = structuredClone(db)
  busy = true
  try { const r = fn(); busy = false; save(); return r }
  catch (e) { busy = false; db = before; throw e }
}

// ---- who is using the app
export const getUser = () => store?.getItem('yg-user') || ''
export const setUser = (n: string) => { store?.setItem('yg-user', n); save() }

// ---- insert / update (always written to the audit log)
type Table = 'customers' | 'measurements' | 'orders' | 'employees' | 'suppliers' | 'entries' | 'checks' | 'accounts'
const NAMES: Record<Table, string> = { customers: 'Customer', measurements: 'Measurement', orders: 'Order', employees: 'Staff', suppliers: 'Supplier', entries: 'Money', checks: 'Cash check', accounts: 'Category' }
const show = (o: object) => JSON.stringify(o, (k, v) => k === 'photo' && v ? '(photo)' : v)

function log(action: Audit['action'], t: Table, row: any, old?: object, now?: object) {
  const label = t === 'entries' ? `${KINDS[row.kind as Kind]} ${rs(size(row))} ${row.note}`
    : t === 'orders' ? `Order #${row.no}` : t === 'measurements' ? `${row.garment} for ${customerName(row.customerId)}` : row.name || nice(row.date)
  db.audit.unshift({ id: uid(), at: new Date().toISOString(), by: getUser() || 'Owner', action, what: NAMES[t], label, old: old && show(old), new: now && show(now) })
}
export function insert<T extends Table>(t: T, row: Omit<DB[T][number], 'id'>): DB[T][number] {
  return transaction(() => {
    const full = { id: uid(), ...row } as DB[T][number]
    ;(db[t] as any[]).push(full)
    log('Added', t, full, undefined, full)
    return full
  })
}
export function update<T extends Table>(t: T, id: string, patch: Partial<DB[T][number]>, action: Audit['action'] = 'Changed') {
  transaction(() => {
    const row = (db[t] as any[]).find(r => r.id === id)
    const old = Object.fromEntries(Object.keys(patch).map(k => [k, row[k]]))
    Object.assign(row, patch)
    log(action, t, row, old, patch)
  })
}

// ---- reading money
export const live = () => db.entries.filter(e => !e.voided)
export const balance = (acc: string, f: (e: Entry) => boolean = () => true) =>
  sum(live(), e => f(e) ? sum(e.lines, l => l.acc === acc ? l.amt : 0) : 0)
export const moneyAccounts = () => db.accounts.filter(a => a.money)
export const isMoney = (acc: string) => moneyAccounts().some(a => a.id === acc)
export const expenseCats = () => db.accounts.filter(a => a.type === 'expense' && a.id !== 'disc')
export const orderBalance = (id: string) => balance('recv', e => e.orderId === id)
export const orderPaid = (id: string) => -balance('recv', e => e.orderId === id && e.kind === 'payment')
export const ordersOf = (customerId: string) => db.orders.filter(o => !o.voided && o.customerId === customerId)
export const customerBalance = (id: string) => sum(ordersOf(id), o => orderBalance(o.id))
export const staffAdvance = (id: string) => balance('adv', e => e.employeeId === id)
export const staffDue = (id: string) => -balance('staff', e => e.employeeId === id)
export const supplierDue = (id: string) => -balance('sup', e => e.supplierId === id)
export const openOrders = () => db.orders.filter(o => !o.voided && o.stage !== 'Delivered')
export const customerName = (id: string) => db.customers.find(c => c.id === id)?.name || ''
export const employeeName = (id?: string) => db.employees.find(c => c.id === id)?.name || ''
export const accName = (id: string) => db.accounts.find(a => a.id === id)?.name || id
/** Money in (+) or out (-) of one account, or of all money accounts */
export const flow = (e: Entry, acc?: string) => sum(e.lines, l => (acc ? l.acc === acc : isMoney(l.acc)) ? l.amt : 0)
/** Spending per category between two dates, biggest first */
export const spending = (from: string, to: string) => expenseCats()
  .map(a => ({ id: a.id, name: a.name, v: balance(a.id, e => e.date >= from && e.date <= to) })).filter(x => x.v).sort((a, b) => b.v - a.v)
export const size =(e: Entry) => sum(e.lines, l => Math.max(l.amt, 0))
export function who(e: Entry) {
  const o = db.orders.find(x => x.id === e.orderId)
  return o ? `${customerName(o.customerId)} (#${o.no})` : employeeName(e.employeeId) || db.suppliers.find(s => s.id === e.supplierId)?.name || ''
}

// ---- saving money
type Extra = Partial<Pick<Entry, 'orderId' | 'employeeId' | 'supplierId' | 'note' | 'date' | 'slip'>>
function post(kind: Kind, lines: Line[], x: Extra = {}) {
  if (lines.some(l => !Number.isFinite(l.amt)) || !(lines[0].amt > 0)) throw Error('Please enter an amount above 0')
  if (Math.abs(sum(lines, l => l.amt)) > 0.001) throw Error('Amounts do not match')
  return insert('entries', { kind, lines, note: '', date: today(), at: new Date().toISOString(), by: getUser() || 'Owner', ...x })
}
const limit = (amt: number, max: number, text: string) => { if (amt > max) throw Error(`${text} ${rs(max)}`) }

export const addExpense = (cat: string, money: string, amt: number, x?: Extra) => post('expense', move(cat, money, amt), x)
export const addIncome = (acc: string, money: string, amt: number, x?: Extra) => post(acc === 'capital' ? 'capital' : 'income', move(money, acc, amt), x)
export const addWithdrawal = (money: string, amt: number, x?: Extra) => post('draw', move('draw', money, amt), x)
export const addTransfer = (from: string, to: string, amt: number, x?: Extra) => {
  if (from === to) throw Error('Choose two different accounts')
  return post('transfer', move(to, from, amt), x)
}
export const addAdvance = (employeeId: string, money: string, amt: number, x?: Extra) => post('advance', move('adv', money, amt), { ...x, employeeId })
export const addPiece = (employeeId: string, amt: number, x?: Extra) => post('piece', move('wages', 'staff', amt), { ...x, employeeId })
export const addPurchase = (supplierId: string, cat: string, amt: number, x?: Extra) => post('purchase', move(cat, 'sup', amt), { ...x, supplierId })
export function paySupplier(supplierId: string, money: string, amt: number, x?: Extra) {
  limit(amt, supplierDue(supplierId), 'We only owe this supplier')
  return post('suppay', move('sup', money, amt), { ...x, supplierId })
}
export function payOrder(orderId: string, money: string, amt: number, x?: Extra) {
  limit(amt, orderBalance(orderId), 'The balance on this order is only')
  return post('payment', move(money, 'recv', amt), { ...x, orderId })
}
export function discountOrder(orderId: string, amt: number, x?: Extra) {
  limit(amt, orderBalance(orderId), 'The balance on this order is only')
  return post('discount', move('disc', 'recv', amt), { ...x, orderId })
}
/** Take an amount off a customer's balance, oldest order first */
export function payCustomer(customerId: string, money: string | 'discount', amt: number, x?: Extra) {
  return transaction(() => {
    if (!(amt > 0)) throw Error('Please enter an amount above 0')
    limit(amt, customerBalance(customerId), 'This customer only owes')
    let left = amt
    for (const o of [...ordersOf(customerId)].sort((a, b) => a.date.localeCompare(b.date))) {
      const part = Math.min(left, orderBalance(o.id))
      if (part <= 0) continue
      if (money === 'discount') discountOrder(o.id, part, x)
      else payOrder(o.id, money, part, x)
      left -= part
    }
  })
}
/** What to pay a staff member now, with their advance taken off */
export function salaryDue(id: string, period: string) {
  const s = db.employees.find(e => e.id === id)!
  const paid = s.type === 'monthly' && live().some(e => e.kind === 'salary' && e.employeeId === id && e.slip?.period === period)
  const gross = s.type === 'monthly' ? (paid ? 0 : s.rate) : staffDue(id)
  const deducted = Math.min(staffAdvance(id), gross)
  return { paid, gross, deducted, net: gross - deducted }
}
export function paySalary(id: string, period: string, money: string, x?: Extra) {
  const { paid, gross, deducted, net } = salaryDue(id, period)
  if (paid) throw Error('Salary for this month is already paid')
  if (gross <= 0) throw Error('Nothing to pay right now')
  const s = db.employees.find(e => e.id === id)!
  const lines = [{ acc: s.type === 'monthly' ? 'wages' : 'staff', amt: gross }, { acc: money, amt: -net }, { acc: 'adv', amt: -deducted }].filter(l => l.amt)
  return post('salary', lines, { ...x, employeeId: id, slip: { period, gross, deducted, net } })
}
/** Financial records are never deleted, only cancelled */
export function voidEntry(id: string) {
  transaction(() => {
    const e = db.entries.find(r => r.id === id)!
    update('entries', id, { voided: new Date().toISOString() }, 'Cancelled')
    const bad = (e.orderId && orderBalance(e.orderId) < 0) || (e.supplierId && supplierDue(e.supplierId) < 0)
      || (e.employeeId && (staffDue(e.employeeId) < 0 || staffAdvance(e.employeeId) < 0))
    if (bad) throw Error('Cannot cancel this: a later payment depends on it. Cancel that one first.')
  })
}

// ---- orders
const book = (o: Order) => post('sale', move('recv', 'sales', o.total), { orderId: o.id, date: o.date })
export function addOrder(o: Omit<Order, 'id' | 'no' | 'stage'>, advance: number, money: string) {
  return transaction(() => {
    const row = insert('orders', { ...o, stage: 'Measured', no: Math.max(1000, ...db.orders.map(x => x.no)) + 1 })
    book(row)
    if (advance) payOrder(row.id, money, advance, { note: 'Advance', date: o.date })
    return row
  })
}
export function editOrder(id: string, patch: Partial<Order>) {
  transaction(() => {
    const o = db.orders.find(x => x.id === id)!
    const rebook = (patch.total ?? o.total) !== o.total || (patch.date ?? o.date) !== o.date
    update('orders', id, patch)
    if (!rebook) return
    const sale = live().find(e => e.kind === 'sale' && e.orderId === id)!
    update('entries', sale.id, { voided: new Date().toISOString() }, 'Cancelled')
    book(o)
    if (orderBalance(id) < 0) throw Error('Total cannot be less than what the customer already paid')
  })
}
export function cancelOrder(id: string) {
  transaction(() => {
    const mine = live().filter(e => e.orderId === id)
    if (mine.some(e => e.kind !== 'sale')) throw Error('This order has payments. Cancel those payments first.')
    mine.forEach(e => update('entries', e.id, { voided: new Date().toISOString() }, 'Cancelled'))
    update('orders', id, { voided: new Date().toISOString() }, 'Cancelled')
  })
}
