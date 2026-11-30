import { useState } from 'react'
import { ArrowRight, Banknote, Pencil, Phone, Ruler, Scissors } from 'lucide-react'
import { type Entry, GARMENTS, KINDS, type Measurement, type Order, STAGES, addDays, nice, rs, sum, today, weekStart } from '../model'
import * as d from '../db'
import { Actions, Amount, Avatar, Empty, EntryIcon, F, Form, Head, Hero, List, Popup, Row, Seg, Stage, Stat, attempt, go } from '../ui'
import { Confirm, CustomerForm, Measure, OrderForm, ReceivePayment } from '../forms'
import { describe } from '../reports'

export default function Customers({ path }: { path: string[] }) {
  const [, view, id] = path
  if (view === 'order') return <OrderPage id={id} />
  if (view && view !== 'orders' && view !== 'pending') return <Profile id={view} />
  const tab = view === 'orders' ? 'Orders' : view === 'pending' ? 'Owe you' : 'People'
  return (
    <>
      <Head title="Customers" hint={{ People: 'Tap a name to see everything about them', Orders: 'Tap an order to change its stage', 'Owe you': 'Biggest amount first' }[tab]} />
      <Seg items={['People', 'Orders', 'Owe you']} value={tab} onPick={t => go(t === 'People' ? 'customers' : t === 'Orders' ? 'customers/orders' : 'customers/pending')} />
      {tab === 'People' ? <People /> : tab === 'Orders' ? <Orders start={id} /> : <Pending />}
    </>
  )
}

function People() {
  return <List placeholder="Search name or phone" items={[...d.db.customers].sort((a, b) => a.name.localeCompare(b.name))} date={c => c.created} text={c => `${c.name} ${c.phone} ${c.notes}`} render={c => {
    const b = d.customerBalance(c.id)
    return <Row key={c.id} left={<Avatar name={c.name} />} title={c.name} sub={c.phone} onClick={() => go('customers/' + c.id)} right={b > 0 && <><div className="font-semibold">{rs(b)}</div><div className="text-xs text-slate-400">owes</div></>} />
  }} />
}
function Orders({ start }: { start?: string }) {
  const [f, setF] = useState(start === 'late' ? 'Late' : start === 'week' ? 'This week' : 'Open')
  const t = today(), w = weekStart(t)
  const items = d.db.orders.filter(o => {
    const open = o.stage !== 'Delivered'
    return !o.voided && (f === 'Delivered' ? !open : open && (f === 'Open' || (f === 'Late' ? o.delivery < t : o.delivery >= w && o.delivery <= addDays(w, 6))))
  }).sort((a, b) => f === 'Delivered' ? b.delivery.localeCompare(a.delivery) : a.delivery.localeCompare(b.delivery))
  return <>
    <Seg items={['Open', 'Late', 'This week', 'Delivered']} value={f} onPick={setF} />
    <List key={f} placeholder="Search name, order or stage" items={items} date={o => o.date} text={o => `${d.customerName(o.customerId)} ${o.no} ${o.garments} ${o.fabric} ${o.stage} ${d.employeeName(o.karigarId)}`} render={o => <OrderRow key={o.id} o={o} />} />
  </>
}
function OrderRow({ o, inProfile }: { o: Order; inProfile?: boolean }) {
  const late = o.stage !== 'Delivered' && o.delivery < today(), name = d.customerName(o.customerId), b = d.orderBalance(o.id)
  return <Row onClick={() => go('customers/order/' + o.id)} left={!inProfile && <Avatar name={name} />} title={inProfile ? o.garments.join(', ') : name}
    sub={<>{inProfile ? '#' + o.no : o.garments.join(', ')}<br /><span className={late ? 'font-semibold text-red-600' : ''}>{late ? 'Late since ' : 'Due '}{nice(o.delivery)}</span></>}
    right={<><Stage s={o.stage} />{b > 0 && <div className="mt-2 text-sm font-semibold">{rs(b)}</div>}</>} />
}
function Pending() {
  const rows = d.db.orders.filter(o => !o.voided).map(o => ({ o, b: d.orderBalance(o.id) })).filter(x => x.b > 0).sort((a, b) => b.b - a.b)
  return <>
    <Hero label="Customers owe you" value={rs(sum(rows, x => x.b))}>From {rows.length} orders</Hero>
    <List items={rows} date={x => x.o.date} text={x => `${d.customerName(x.o.customerId)} ${x.o.no}`} render={({ o, b }) =>
      <Row key={o.id} left={<Avatar name={d.customerName(o.customerId)} />} onClick={() => go('customers/order/' + o.id)} title={d.customerName(o.customerId)} sub={`${o.garments.join(', ')} · ${o.stage}`} right={<b>{rs(b)}</b>} />} />
  </>
}

const newest = <T extends { date: string }>(a: T[]) => a.map((x, i) => ({ x, i })).sort((p, q) => q.x.date.localeCompare(p.x.date) || q.i - p.i).map(p => p.x)
const Values = ({ m }: { m: Measurement }) => (
  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
    {Object.entries(m.values).filter(x => x[1]).map(([k, v]) => <div key={k} className="rounded-2xl bg-slate-50 p-3 text-center"><div className="num text-lg font-bold">{v}″</div><div className="text-xs text-slate-500">{k}</div></div>)}
  </div>
)
function Profile({ id }: { id: string }) {
  const [form, setForm] = useState(''), [tab, setTab] = useState('Orders')
  const c = d.db.customers.find(x => x.id === id)
  if (!c) return <Empty text="Customer not found" />
  const orders = [...d.ordersOf(id)].reverse(), ms = newest(d.db.measurements.filter(m => m.customerId === id))
  const close = () => setForm(''), pending = d.customerBalance(id)
  return (
    <>
      <Head title={c.name} hint={c.notes || 'Customer since ' + nice(c.created)} back="customers">
        <a aria-label="Call" className="round" href={'tel:' + c.phone}><Phone size={18} /></a><button aria-label="Edit" className="round" onClick={() => setForm('edit')}><Pencil size={18} /></button>
      </Head>
      <div className="mb-6 grid grid-cols-2 gap-3"><Stat label="Owes" red={pending > 0} value={rs(pending)} /><Stat label="Paid so far" value={rs(sum(orders, o => d.orderPaid(o.id)))} /></div>
      <Actions items={[
        { name: 'Payment', icon: Banknote, on: () => setForm('pay'), off: pending <= 0 }, { name: 'New order', icon: Scissors, on: () => setForm('order') }, { name: 'Measure', icon: Ruler, on: () => setForm('measure') },
      ]} />
      <Seg items={['Orders', 'Measurements', 'Details']} value={tab} onPick={setTab} />
      {tab === 'Orders' && <div className="card py-2!">{orders.map(o => <OrderRow key={o.id} o={o} inProfile />)}{!orders.length && <Empty text="No orders yet" />}</div>}
      {tab === 'Details' && <div className="card py-2!"><Row title={c.phone} sub="Phone" /><Row title={c.notes || '-'} sub="Notes" /><Row title={nice(c.created)} sub="Customer since" /></div>}
      {tab === 'Measurements' && <>
        {Object.keys(GARMENTS).filter(g => ms.some(m => m.garment === g)).map(g => {
          const [latest, ...old] = ms.filter(m => m.garment === g)
          return <div key={g} className="card mb-3">
            <div className="flex items-baseline justify-between"><b className="text-lg">{g}</b><span className="text-sm text-slate-500">{nice(latest.date)}</span></div>
            {latest.note && <p className="text-sm text-slate-500">{latest.note}</p>}
            <Values m={latest} />
            {old.length > 0 && <details className="mt-3"><summary className="py-1 text-sm font-semibold text-brand">Older measurements ({old.length})</summary>{old.map(m => <div key={m.id} className="mt-2 text-sm text-slate-500">{nice(m.date)} {m.note}<Values m={m} /></div>)}</details>}
          </div>
        })}
        {!ms.length && <div className="card"><Empty text="No measurements yet. Press Measure above." /></div>}
      </>}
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
  const late = o.stage !== 'Delivered' && o.delivery < today(), at = STAGES.indexOf(o.stage), next = STAGES[at + 1]
  const set = (s: string) => attempt(() => d.editOrder(id, { stage: s }), 'Moved to ' + s)
  return (
    <>
      <Head title={d.customerName(o.customerId)} hint={`${o.garments.join(', ')} · Order #${o.no}`} back={'customers/' + o.customerId}>{!o.voided && <button aria-label="Edit" className="round" onClick={() => setForm('edit')}><Pencil size={18} /></button>}</Head>
      {o.voided ? <p className="mb-4 rounded-2xl bg-red-50 p-4 font-semibold text-red-700">This order was cancelled</p> : <>
        <div className="card mb-5">
          <div className="mb-4 flex items-center justify-between"><b>Stage</b><span className={`text-sm ${late ? 'font-semibold text-red-600' : 'text-slate-500'}`}>{late ? 'Late, was due ' : 'Due '}{nice(o.delivery)}</span></div>
          <div className="relative grid grid-cols-6">
            <div className="tape absolute inset-x-[8.3%] top-2.5 text-slate-300" /><div className="absolute top-2 left-[8.3%] h-1 rounded-full bg-brand transition-all duration-500" style={{ width: at / 5 * 83.4 + '%' }} />
            {STAGES.map((s, i) => <button key={s} aria-pressed={i === at} onClick={() => i !== at && set(s)} className={`relative flex flex-col items-center gap-2 pb-1 text-[11px] font-semibold md:text-sm ${i === at ? 'text-brand' : i < at ? 'text-slate-600' : 'text-slate-400'}`}><span className={`size-5 rounded-full border-4 transition ${i === at ? 'scale-125 border-brand bg-white' : i < at ? 'border-brand bg-brand' : 'border-slate-200 bg-white'}`} />{s}</button>)}
          </div>
          {next && <button className="btn mt-5 w-full" onClick={() => set(next)}>Move to {next} <ArrowRight size={18} /></button>}
        </div>
      </>}
      <div className="card mb-5">
        <div className="flex items-end justify-between gap-3"><div><div className="text-sm text-slate-500">Still to pay</div><div className={`num text-3xl font-bold ${bal > 0 ? '' : 'text-emerald-600'}`}>{bal > 0 ? rs(bal) : 'All paid'}</div></div>{bal > 0 && !o.voided && <button className="btn" onClick={() => setForm('pay')}>Add payment</button>}</div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-2 rounded-full bg-emerald-500" style={{ width: (o.total - bal) / o.total * 100 + '%' }} /></div>
        <div className="num mt-2 flex justify-between text-sm text-slate-500"><span>Paid {rs(d.orderPaid(id))}{disc > 0 && `, discount ${rs(disc)}`}</span><span className="whitespace-nowrap">Total {rs(o.total)}</span></div>
        <div className="mt-3"><Entries filter={e => e.orderId === id && e.kind !== 'sale'} own /></div>
        {bal > 0 && !o.voided && <button className="py-2 text-sm font-semibold text-slate-500 hover:text-brand" onClick={() => setForm('disc')}>Give a discount</button>}
      </div>
      <div className="card py-2!">
        <Row title={o.fabric || '-'} sub="Fabric" /><Row title={d.employeeName(o.karigarId) || 'Not decided'} sub="Karigar" /><Row title={nice(o.trial)} sub="Trial" /><Row title={nice(o.date)} sub="Order date" />
        {o.photo && <img src={o.photo} alt="Reference" className="mb-3 max-h-72 rounded-2xl" />}
      </div>
      {!o.voided && <button className="mt-4 w-full py-3 text-sm font-semibold text-slate-400 hover:text-red-600" onClick={() => setForm('cancel')}>Cancel this order</button>}
      {form === 'edit' && <OrderForm o={o} onClose={close} />}
      {form === 'pay' && <Form title="Add payment" onClose={close} fields={[F.amount(bal), F.money(), F.date(), F.note()]} save={v => d.payOrder(id, v.money, v.amount, { date: v.date, note: v.note })} />}
      {form === 'disc' && <Form title="Give discount" onClose={close} fields={[F.amount(), F.date(), F.note()]} save={v => d.discountOrder(id, v.amount, { date: v.date, note: v.note })} />}
      {form === 'cancel' && <Confirm text="Cancel this order?" onClose={close} yes={() => d.cancelOrder(id)} />}
    </>
  )
}

/** Money records, newest first. Tap one for details or to cancel it. (used on every page) */
export function Entries({ filter, search, own }: { filter: (e: Entry) => boolean; search?: boolean; own?: boolean }) {
  const [id, setId] = useState(''), [sure, setSure] = useState(false)
  const items = newest(d.db.entries.filter(filter)), one = items.find(e => e.id === id)
  const accs = (e: Entry) => e.lines.filter(l => d.isMoney(l.acc)).map(l => d.accName(l.acc)).join(', ')
  const name = (e: Entry) => e.kind === 'expense' ? d.accName(e.lines[0].acc) : own ? KINDS[e.kind] : d.who(e) || KINDS[e.kind]
  const value = (e: Entry) => { const n = d.flow(e); return n ? <Amount n={n} /> : <span className="font-semibold">{rs(d.size(e))}</span> }
  const line = (e: Entry) => <div key={e.id} className={e.voided ? 'line-through opacity-40' : ''}>
    <Row left={<EntryIcon n={d.flow(e)} cat={e.kind === 'expense' ? e.lines[0].acc : undefined} />} title={name(e)} sub={[name(e) !== KINDS[e.kind] && e.kind !== 'expense' && KINDS[e.kind], nice(e.date), accs(e)].filter(Boolean).join(' · ')} right={value(e)} onClick={() => setId(e.id)} />
  </div>
  const close = () => { setId(''); setSure(false) }
  return <>
    {search ? <List items={items} date={e => e.date} text={e => `${describe(e)} ${e.by} ${d.size(e)}`} render={line} /> : items.length ? items.map(line) : <Empty />}
    {one && !sure && <Popup title={name(one)} onClose={close}>
      <div className="num mb-4 text-4xl font-bold">{value(one)}</div>
      {[['What', KINDS[one.kind]], ['Date', nice(one.date)], ['Account', accs(one)], ['Note', one.note], ['Written by', one.by], ['Status', one.voided ? 'Cancelled' : '']].map(([k, v]) => v && <div key={k} className="flex justify-between gap-4 border-b border-slate-100 py-3"><span className="text-slate-500">{k}</span><b className="text-right">{v}</b></div>)}
      {!one.voided && one.kind !== 'opening' && one.kind !== 'sale' && <button className="btn2 mt-5 w-full text-red-600!" onClick={() => setSure(true)}>Cancel this entry</button>}
    </Popup>}
    {one && sure && <Confirm text="Cancel this entry?" yes={() => d.voidEntry(id)} onClose={close} />}
  </>
}
