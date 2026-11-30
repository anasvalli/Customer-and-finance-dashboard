import { useState } from 'react'
import { Plus } from 'lucide-react'
import { type Customer, type Entry, GARMENTS, type Measurement, type Order, STAGES, addDays, nice, rs, sum, today, weekStart } from '../model'
import * as d from '../db'
import { Amount, Empty, F, Form, Head, List, Pills, Popup, Row, Stage, Stat, attempt, go } from '../ui'
import { describe } from '../reports'

export default function Customers({ path }: { path: string[] }) {
  const [, view, id] = path, [form, setForm] = useState(false)
  if (view === 'order') return <OrderPage id={id} />
  if (view && view !== 'orders' && view !== 'pending') return <Profile id={view} />
  const tab = view === 'orders' ? 'Orders' : view === 'pending' ? 'Pending Payments' : 'Customers'
  const close = () => setForm(false)
  return (
    <>
      <Head title="Customers"><button className="btn" onClick={() => setForm(true)}><Plus size={20} /> {tab === 'Customers' ? 'New Customer' : 'New Order'}</button></Head>
      <Pills items={['Customers', 'Orders', 'Pending Payments']} value={tab} onPick={t => go(t === 'Customers' ? 'customers' : t === 'Orders' ? 'customers/orders' : 'customers/pending')} />
      {tab === 'Customers' ? <AllCustomers /> : tab === 'Orders' ? <AllOrders start={id} /> : <Pending />}
      {form && (tab === 'Customers' ? <CustomerForm onClose={close} /> : <OrderForm onClose={close} />)}
    </>
  )
}

function AllCustomers() {
  return <List items={[...d.db.customers].sort((a, b) => a.name.localeCompare(b.name))} date={c => c.created} text={c => `${c.name} ${c.phone} ${c.notes}`} render={c => {
    const b = d.customerBalance(c.id)
    return <Row key={c.id} title={c.name} sub={c.phone} onClick={() => go('customers/' + c.id)} right={b > 0 && <><div className="font-semibold text-red-600">{rs(b)}</div><div className="text-xs text-slate-400">pending</div></>} />
  }} />
}

function AllOrders({ start }: { start?: string }) {
  const [f, setF] = useState(start === 'late' ? 'Late' : start === 'week' ? 'Due this week' : 'Open')
  const t = today(), w = weekStart(t)
  const all = d.db.orders.filter(o => !o.voided).sort((a, b) => a.delivery.localeCompare(b.delivery))
  const items = all.filter(o => {
    const open = o.stage !== 'Delivered'
    return f === 'All' || (f === 'Open' && open) || (f === 'Late' && open && o.delivery < t) || (f === 'Due this week' && open && o.delivery >= w && o.delivery <= addDays(w, 6)) || o.stage === f
  })
  return <>
    <Pills items={['Open', 'Late', 'Due this week', ...STAGES, 'All']} value={f} onPick={setF} />
    <List key={f} items={items} date={o => o.date} text={o => `${d.customerName(o.customerId)} ${o.no} ${o.garments} ${o.fabric} ${d.employeeName(o.karigarId)}`} render={o => <OrderRow key={o.id} o={o} />} />
  </>
}
function OrderRow({ o, hideName }: { o: Order; hideName?: boolean }) {
  const late = o.stage !== 'Delivered' && o.delivery < today(), b = d.orderBalance(o.id)
  return <Row onClick={() => go('customers/order/' + o.id)} title={hideName ? o.garments.join(', ') : d.customerName(o.customerId)}
    sub={<>#{o.no}{!hideName && ' ' + o.garments.join(', ')} · <span className={late ? 'font-semibold text-red-600' : ''}>{late && 'Late, '}{nice(o.delivery)}</span></>}
    right={<><Stage s={o.stage} />{b > 0 && <div className="mt-1 text-sm font-semibold text-red-600">{rs(b)}</div>}</>} />
}

function Pending() {
  const rows = d.db.orders.filter(o => !o.voided).map(o => ({ o, b: d.orderBalance(o.id) })).filter(x => x.b > 0).sort((a, b) => b.b - a.b)
  return <>
    <div className="mb-4"><Stat red label="Total pending" value={rs(sum(rows, x => x.b))} sub={`${rows.length} orders`} /></div>
    <List items={rows} date={x => x.o.date} text={x => `${d.customerName(x.o.customerId)} ${x.o.no}`} render={({ o, b }) =>
      <Row key={o.id} onClick={() => go('customers/order/' + o.id)} title={d.customerName(o.customerId)} sub={`#${o.no} ${o.garments.join(', ')} · ${o.stage} · Total ${rs(o.total)}`} right={<span className="font-bold text-red-600">{rs(b)}</span>} />} />
  </>
}

const Values = ({ m }: { m: Measurement }) => (
  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
    {Object.entries(m.values).filter(x => x[1]).map(([k, v]) => <div key={k} className="rounded-xl bg-slate-50 p-2 text-center"><div className="text-xs text-slate-500">{k}</div><div className="font-bold">{v}</div></div>)}
  </div>
)
function Profile({ id }: { id: string }) {
  const [form, setForm] = useState('')
  const c = d.db.customers.find(x => x.id === id)
  if (!c) return <Empty text="Customer not found" />
  const orders = [...d.ordersOf(id)].reverse(), ms = newest(d.db.measurements.filter(m => m.customerId === id))
  const close = () => setForm(''), pending = d.customerBalance(id)
  return (
    <>
      <Head title={c.name} back="customers"><button className="btn2" onClick={() => setForm('edit')}>Edit</button></Head>
      <p className="mb-4 text-slate-500"><a className="font-semibold text-brand" href={'tel:' + c.phone}>{c.phone}</a>{c.notes && ' · ' + c.notes} · Customer since {nice(c.created)}</p>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Total paid" value={rs(sum(orders, o => d.orderPaid(o.id)))} /><Stat label="Pending" red={pending > 0} value={rs(pending)} /><Stat label="Orders" value={orders.length} />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <button className="btn" onClick={() => setForm('order')}>New Order</button>
        <button className="btn2" disabled={pending <= 0} onClick={() => setForm('pay')}>Add Payment</button>
        <button className="btn2" onClick={() => setForm('measure')}>New Measurement</button>
      </div>
      <div className="card mb-4"><h2 className="font-bold">Orders</h2>{orders.map(o => <OrderRow key={o.id} o={o} hideName />)}{!orders.length && <Empty />}</div>
      <div className="card"><h2 className="mb-2 font-bold">Measurements (inches)</h2>
        {Object.keys(GARMENTS).filter(g => ms.some(m => m.garment === g)).map(g => {
          const [latest, ...old] = ms.filter(m => m.garment === g)
          return <div key={g} className="border-b border-slate-100 py-3 last:border-0">
            <div className="font-semibold">{g} <span className="text-sm font-normal text-slate-500">{nice(latest.date)} {latest.note}</span></div>
            <Values m={latest} />
            {old.length > 0 && <details className="mt-2"><summary className="cursor-pointer text-sm font-medium text-brand">See {old.length} older</summary>{old.map(m => <div key={m.id} className="mt-2 text-sm text-slate-500">{nice(m.date)} {m.note}<Values m={m} /></div>)}</details>}
          </div>
        })}
        {!ms.length && <Empty text="No measurements yet" />}
      </div>
      {form === 'edit' && <CustomerForm c={c} onClose={close} />}
      {form === 'order' && <OrderForm customerId={id} onClose={close} />}
      {form === 'pay' && <ReceivePayment customerId={id} onClose={close} />}
      {form === 'measure' && <Measure customerId={id} onClose={close} />}
    </>
  )
}

function OrderPage({ id }: { id: string }) {
  const [form, setForm] = useState('')
  const o = d.db.orders.find(x => x.id === id)
  if (!o) return <Empty text="Order not found" />
  const bal = d.orderBalance(id), close = () => setForm(''), disc = -d.balance('recv', e => e.orderId === id && e.kind === 'discount')
  const late = o.stage !== 'Delivered' && o.delivery < today()
  return (
    <>
      <Head title={`Order #${o.no}`} back={'customers/' + o.customerId}>{!o.voided && <><button className="btn2" onClick={() => setForm('edit')}>Edit</button><button className="btn2 !text-red-600" onClick={() => setForm('cancel')}>Cancel order</button></>}</Head>
      {o.voided && <p className="mb-4 rounded-xl bg-red-50 p-3 font-semibold text-red-700">This order was cancelled</p>}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Balance" red={bal > 0} value={rs(bal)} /><Stat label="Paid" value={rs(d.orderPaid(id))} /><Stat label="Total" value={rs(o.total)} sub={disc ? `Discount ${rs(disc)}` : ''} />
      </div>
      {!o.voided && <div className="card mb-4"><h2 className="mb-3 font-bold">Stage (tap to change)</h2>
        <div className="grid grid-cols-3 gap-2 md:grid-cols-6">{STAGES.map(s => <button key={s} aria-pressed={s === o.stage} className={`rounded-xl border py-3 text-sm font-semibold ${s === o.stage ? 'border-brand bg-brand text-white' : 'border-slate-200 text-slate-500'}`} onClick={() => s !== o.stage && attempt(() => d.editOrder(id, { stage: s }), 'Moved to ' + s)}>{s}</button>)}</div>
      </div>}
      <div className="card mb-4"><h2 className="font-bold">Details</h2>
        <Row title={d.customerName(o.customerId)} sub="Customer" onClick={() => go('customers/' + o.customerId)} />
        <Row title={o.garments.join(', ')} sub={o.fabric} />
        <Row title={<span className={late ? 'text-red-600' : ''}>Delivery {nice(o.delivery)}{late && ' (late)'}</span>} sub={`Ordered ${nice(o.date)} · Trial ${nice(o.trial)}`} />
        <Row title={d.employeeName(o.karigarId) || 'Not assigned'} sub="Karigar" />
        {o.photo && <img src={o.photo} alt="Reference" className="mt-3 max-h-72 rounded-xl" />}
      </div>
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Payments</h2>{bal > 0 && !o.voided && <span className="flex gap-2"><button className="btn2 !py-2" onClick={() => setForm('disc')}>Discount</button><button className="btn !py-2" onClick={() => setForm('pay')}>Add Payment</button></span>}</div>
        <Entries filter={e => e.orderId === id && e.kind !== 'sale'} />
      </div>
      {form === 'edit' && <OrderForm o={o} onClose={close} />}
      {form === 'pay' && <Form title="Add payment" onClose={close} fields={[F.amount(bal), F.money(), F.date(), F.note()]} save={v => d.payOrder(id, v.money, v.amount, { date: v.date, note: v.note })} />}
      {form === 'disc' && <Form title="Give discount" onClose={close} fields={[F.amount(), F.date(), F.note()]} save={v => d.discountOrder(id, v.amount, { date: v.date, note: v.note })} />}
      {form === 'cancel' && <Confirm text="Cancel this order?" onClose={close} yes={() => d.cancelOrder(id)} />}
    </>
  )
}

// ---- small pieces also used on other pages
const newest = <T extends { date: string }>(a: T[]) => a.map((x, i) => ({ x, i })).sort((p, q) => q.x.date.localeCompare(p.x.date) || q.i - p.i).map(p => p.x)

export function Confirm({ text, yes, onClose }: { text: string; yes: () => void; onClose: () => void }) {
  return <Popup title={text} onClose={onClose}>
    <p className="mb-4 text-slate-500">It will be marked as cancelled and stay in History.</p>
    <div className="grid grid-cols-2 gap-3"><button className="btn2" onClick={onClose}>No, keep it</button><button className="btn !bg-red-600" onClick={() => { attempt(yes, 'Cancelled'); onClose() }}>Yes, cancel</button></div>
  </Popup>
}
/** Money records, newest first, each with a Cancel option */
export function Entries({ filter, start, search }: { filter: (e: Entry) => boolean; start?: string; search?: boolean }) {
  const [id, setId] = useState('')
  const items = newest(d.db.entries.filter(filter))
  const line = (e: Entry) => {
    const n = d.flow(e), accs = e.lines.filter(l => d.isMoney(l.acc)).map(l => d.accName(l.acc)).join(', ')
    return <div key={e.id} className={e.voided ? 'line-through opacity-40' : ''}>
      <Row title={describe(e)} sub={[nice(e.date), accs, e.by].filter(Boolean).join(' · ')} right={<>
        {n ? <Amount n={n} /> : <span className="font-semibold">{rs(d.size(e))}</span>}
        {!e.voided && e.kind !== 'opening' && e.kind !== 'sale' && <button className="block w-full py-1 text-right text-xs text-slate-400 hover:text-red-600" onClick={() => setId(e.id)}>Cancel</button>}
      </>} />
    </div>
  }
  return <>
    {search ? <List items={items} start={start} date={e => e.date} text={e => `${describe(e)} ${e.by} ${d.size(e)}`} render={line} /> : items.length ? items.map(line) : <Empty />}
    {id && <Confirm text="Cancel this entry?" yes={() => d.voidEntry(id)} onClose={() => setId('')} />}
  </>
}
function CustomerForm({ c, onClose }: { c?: Customer; onClose: () => void }) {
  return <Form title={c ? 'Edit customer' : 'New customer'} onClose={onClose} fields={[
    { name: 'name', label: 'Name', value: c?.name }, { name: 'phone', label: 'Phone', type: 'tel', value: c?.phone }, { name: 'notes', label: 'Notes', optional: true, value: c?.notes },
  ]} save={v => { if (c) d.update('customers', c.id, v); else go('customers/' + d.insert('customers', { ...v, created: today() }).id) }} />
}
function Measure({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const [g, setG] = useState('')
  if (!g) return <Popup title="Which garment?" onClose={onClose}><div className="grid grid-cols-2 gap-3">{Object.keys(GARMENTS).map(x => <button key={x} className="btn2" onClick={() => setG(x)}>{x}</button>)}</div></Popup>
  const last = newest(d.db.measurements.filter(m => m.customerId === customerId && m.garment === g))[0]
  return <Form title={g + ' measurements'} onClose={onClose} fields={[...GARMENTS[g].map(n => ({ name: n, label: n, value: last?.values[n], optional: true })), F.note()]}
    save={({ note, ...values }) => {
      if (!Object.values(values).some(Boolean)) throw Error('Please enter at least one measurement')
      d.insert('measurements', { customerId, garment: g, date: today(), values, note })
    }} />
}
export function OrderForm({ o, customerId, onClose }: { o?: Order; customerId?: string; onClose: () => void }) {
  const t = today(), people = [...d.db.customers].sort((a, b) => a.name.localeCompare(b.name)).map(c => ({ id: c.id, name: `${c.name} (${c.phone})` }))
  return <Form title={o ? 'Edit order' : 'New order'} onClose={onClose} fields={[
    ...(o || customerId ? [] : [{ name: 'customerId', label: 'Customer', type: 'select' as const, options: people }]),
    F.garments(o?.garments), { name: 'fabric', label: 'Fabric details', optional: true, value: o?.fabric },
    { name: 'total', label: 'Total price (Rs)', type: 'amount', value: o?.total },
    ...(o ? [] : [{ name: 'advance', label: 'Advance received (Rs)', type: 'amount' as const, optional: true }, F.money('Advance went into')]),
    { name: 'date', label: 'Order date', type: 'date', value: o?.date || t }, { name: 'trial', label: 'Trial date', type: 'date', value: o?.trial || addDays(t, 10) }, { name: 'delivery', label: 'Delivery date', type: 'date', value: o?.delivery || addDays(t, 15) },
    { name: 'karigarId', label: 'Karigar', type: 'select', optional: true, options: [{ id: '', name: 'Not assigned' }, ...d.db.employees], value: o?.karigarId || '' },
    { name: 'photo', label: 'Reference photo', type: 'photo', optional: true, value: o?.photo },
  ]} save={({ advance, money, ...v }) => {
    if (v.delivery < v.date) throw Error('Delivery date cannot be before the order date')
    if (o) return d.editOrder(o.id, v)
    go('customers/order/' + d.addOrder({ customerId, ...v }, advance, money).id)
  }} />
}
export function ReceivePayment({ customerId, onClose }: { customerId?: string; onClose: () => void }) {
  const owing = d.db.customers.filter(c => d.customerBalance(c.id) > 0).sort((a, b) => a.name.localeCompare(b.name)).map(c => ({ id: c.id, name: `${c.name} (owes ${rs(d.customerBalance(c.id))})` }))
  return <Form title="Customer payment" onClose={onClose} fields={[
    ...(customerId ? [] : [{ name: 'who', label: 'Customer', type: 'select' as const, options: owing }]),
    F.amount(customerId ? d.customerBalance(customerId) : undefined), F.money(), F.date(), F.note(),
  ]} save={v => d.payCustomer(customerId || v.who, v.money, v.amount, { date: v.date, note: v.note })} />
}
