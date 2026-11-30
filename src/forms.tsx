// Every "add" form, plus the + Add menu that opens them from anywhere.
import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Banknote, HandCoins, type LucideIcon, Scissors, UserPlus } from 'lucide-react'
import { type Customer, GARMENTS, type Order, addDays, rs, today } from './model'
import * as d from './db'
import { F, Form, Popup, attempt, go } from './ui'

type Close = { onClose: () => void }
const people = () => [...d.db.customers].sort((a, b) => a.name.localeCompare(b.name))

export function MoneyIn({ onClose }: Close) {
  return <Form title="Money came in" onClose={onClose} fields={[
    F.amount(), { name: 'cat', label: 'From where?', type: 'chips', options: [{ id: 'other', name: 'Other income' }, { id: 'capital', name: 'Owner put money in' }] },
    F.money(), F.date(), F.note(),
  ]} save={v => d.addIncome(v.cat, v.money, v.amount, { date: v.date, note: v.note })} />
}
export function MoneyOut({ onClose, cat, amount }: Close & { cat?: string; amount?: number }) {
  return <Form title="Money went out" onClose={onClose} fields={[
    F.amount(amount), { name: 'cat', label: 'What for?', type: 'chips', icons: true, value: cat, options: [...d.expenseCats().filter(a => a.id !== 'wages'), { id: 'draw', name: 'Taken home' }] },
    F.money('Paid from'), F.date(), F.note(),
  ]} save={v => {
    const x = { date: v.date, note: v.note }
    if (v.cat === 'draw') d.addWithdrawal(v.money, v.amount, x); else d.addExpense(v.cat, v.money, v.amount, x)
  }} />
}
export function ReceivePayment({ customerId, onClose }: Close & { customerId?: string }) {
  const owing = people().map(c => ({ id: c.id, name: c.name, b: d.customerBalance(c.id) })).filter(c => c.b > 0).map(c => ({ ...c, sub: 'Owes ' + rs(c.b) }))
  return <Form title="Customer paid" onClose={onClose} fields={[
    ...(customerId ? [] : [{ name: 'who', label: 'Who paid?', type: 'pick' as const, options: owing }]),
    { ...F.amount(customerId ? d.customerBalance(customerId) : undefined), step: customerId ? 0 : 1 }, ...[F.money(), F.date(), F.note()].map(f => ({ ...f, step: customerId ? 0 : 1 })),
  ]} save={v => d.payCustomer(customerId || v.who, v.money, v.amount, { date: v.date, note: v.note })} />
}
export function StaffAdvance({ id, onClose }: Close & { id?: string }) {
  return <Form title="Advance (peshgi)" onClose={onClose} fields={[
    ...(id ? [] : [{ name: 'who', label: 'Who is taking it?', type: 'pick' as const, options: d.db.employees.map(e => ({ id: e.id, name: e.name, sub: e.role })) }]),
    ...[F.amount(), F.money('Paid from'), F.date(), F.note()].map(f => ({ ...f, step: id ? 0 : 1 })),
  ]} save={v => d.addAdvance(id || v.who, v.money, v.amount, { date: v.date, note: v.note })} />
}
export function CustomerForm({ c, onClose }: Close & { c?: Customer }) {
  return <Form title={c ? 'Edit customer' : 'New customer'} onClose={onClose} fields={[
    { name: 'name', label: 'Name', value: c?.name }, { name: 'phone', label: 'Phone', type: 'tel', value: c?.phone }, { name: 'notes', label: 'Notes', optional: true, value: c?.notes },
  ]} save={v => { if (c) d.update('customers', c.id, v); else go('customers/' + d.insert('customers', { ...v, created: today() }).id) }} />
}
export function Measure({ customerId, onClose }: Close & { customerId: string }) {
  const [g, setG] = useState('')
  if (!g) return <Popup title="Which garment?" onClose={onClose}><div className="grid grid-cols-2 gap-3">{Object.keys(GARMENTS).map(x => <button key={x} className="btn2" onClick={() => setG(x)}>{x}</button>)}</div></Popup>
  const last = d.db.measurements.filter(m => m.customerId === customerId && m.garment === g).sort((a, b) => a.date.localeCompare(b.date)).pop()
  return <Form title={g} onClose={onClose} fields={[...GARMENTS[g].map(n => ({ name: n, label: n, value: last?.values[n], optional: true, half: true })), F.note()]}
    save={({ note, ...values }) => {
      if (!Object.values(values).some(Boolean)) throw Error('Please enter at least one measurement')
      d.insert('measurements', { customerId, garment: g, date: today(), values, note })
    }} />
}
export function OrderForm({ o, customerId, onClose }: Close & { o?: Order; customerId?: string }) {
  const t = today(), s = o || customerId ? 0 : 1 // without a known customer, step 1 is choosing one
  return <Form title={o ? 'Edit order' : 'New order'} onClose={onClose} button={o ? 'Save' : 'Save order'} fields={[
    ...(s ? [{ name: 'customerId', label: 'Search customer', type: 'pick' as const, options: people().map(c => ({ id: c.id, name: c.name, sub: c.phone })) }] : []),
    { ...F.garments(o?.garments), step: s }, { name: 'fabric', label: 'Fabric', optional: true, value: o?.fabric, step: s },
    { name: 'photo', label: 'Reference photo', type: 'photo', optional: true, value: o?.photo, step: s, more: true },
    { name: 'delivery', label: 'Delivery date', type: 'date', value: o?.delivery || addDays(t, 15), step: s + 1, half: true }, { name: 'trial', label: 'Trial date', type: 'date', value: o?.trial || addDays(t, 10), step: s + 1, half: true },
    { name: 'karigarId', label: 'Who will make it?', type: 'chips', optional: true, options: [{ id: '', name: 'Decide later' }, ...d.db.employees.filter(e => e.type === 'piece' || e.id === o?.karigarId)], value: o?.karigarId || '', step: s + 1 },
    { name: 'date', label: 'Order date', type: 'date', value: o?.date || t, step: s + 1, more: true },
    { ...F.amount(o?.total, 'Total price'), name: 'total', step: s + 2 },
    ...(o ? [] : [{ name: 'advance', label: 'Advance received now', type: 'amount' as const, optional: true, step: s + 2 }, { ...F.money('Advance went into'), step: s + 2 }]),
  ]} save={({ advance, money, ...v }) => {
    if (v.delivery < v.date) throw Error('Delivery date cannot be before the order date')
    if (o) return d.editOrder(o.id, v)
    go('customers/order/' + d.addOrder({ customerId, ...v }, advance, money).id)
  }} />
}

const ADD: [string, string, LucideIcon, (p: Close) => React.ReactNode][] = [
  ['Customer paid', 'Money from a customer', Banknote, ReceivePayment], ['New order', 'Suit, sherwani, kameez…', Scissors, OrderForm],
  ['Money went out', 'Lunch, chai, rent, bills', ArrowUpRight, MoneyOut], ['Money came in', 'Any other income', ArrowDownLeft, MoneyIn],
  ['Staff advance', 'Peshgi to a worker', HandCoins, StaffAdvance], ['New customer', 'Name and phone', UserPlus, CustomerForm],
]
export function AddMenu({ onClose }: Close) {
  const [i, setI] = useState(-1)
  if (i >= 0) { const One = ADD[i][3]; return <One onClose={onClose} /> }
  return <Popup title="What happened?" onClose={onClose}>
    <div className="grid grid-cols-2 gap-3">{ADD.map(([name, sub, Icon], k) => (
      <button key={name} className="rounded-3xl bg-slate-50 p-4 text-left transition hover:bg-indigo-50" onClick={() => setI(k)}><span className="icon mb-3 bg-white! shadow-soft"><Icon size={22} /></span><span className="block font-semibold">{name}</span><span className="block text-sm text-slate-500">{sub}</span></button>
    ))}</div>
  </Popup>
}
export function Confirm({ text, yes, onClose }: Close & { text: string; yes: () => void }) {
  return <Popup title={text} onClose={onClose}>
    <p className="mb-6 text-slate-500">It will be marked as cancelled. You can still see it in History.</p>
    <div className="grid grid-cols-2 gap-3"><button className="btn2" onClick={onClose}>No, keep it</button><button className="btn bg-red-600! shadow-none!" onClick={() => { attempt(yes, 'Cancelled'); onClose() }}>Yes, cancel</button></div>
  </Popup>
}
