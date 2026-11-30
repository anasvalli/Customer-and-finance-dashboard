import { useState } from 'react'
import { ArrowLeftRight, BookOpen, ChevronLeft, ChevronRight, FileText, HandCoins, Home, PieChart, Plus, Scissors, ShoppingBag, Truck, Users, Wallet } from 'lucide-react'
import { type Employee, type Supplier, addDays, nice, rs, sum, today, weekStart } from '../model'
import * as d from '../db'
import { type Field, Actions, Amount, Avatar, Empty, F, Form, Head, Hero, List, Row, Seg, Stat, Tile, attempt, catIcon, go } from '../ui'
import { MoneyOut, StaffAdvance } from '../forms'
import { downloadPdf } from '../reports'
import { Entries } from './Customers'

const PAGES: Record<string, [() => React.ReactNode, string, typeof Home, () => string]> = {
  Cashbook: [Cashbook, 'All money in and out, day by day', BookOpen, () => rs(sum(d.moneyAccounts(), a => d.balance(a.id))) + ' in total'],
  Spending: [Spending, 'Where the money goes each week', PieChart, () => { const w = weekStart(today()); return rs(sum(d.spending(w, addDays(w, 6)), x => x.v)) + ' this week' }],
  Staff: [Staff, 'Salaries, advances and karigars', Users, () => rs(d.balance('adv')) + ' advances given'],
  Suppliers: [Suppliers, 'What you bought and still owe', Truck, () => rs(sum(d.db.suppliers, s => d.supplierDue(s.id))) + ' to pay'],
  'Taken Home': [TakenHome, 'Money the owner took home', Home, () => rs(d.balance('draw', e => e.date.startsWith(today().slice(0, 7)))) + ' this month'],
  'Cash Check': [CashCheck, 'Count the drawer at closing time', Wallet, () => ''],
}
export default function Accounts({ path }: { path: string[] }) {
  const [, raw, id] = path, page = PAGES[decodeURIComponent(raw || '')]
  if (raw === 'Staff' && id) return <StaffPage id={id} />
  if (raw === 'Suppliers' && id) return <SupplierPage id={id} />
  if (!page) return (
    <>
      <Head title="Accounts" hint="What do you want to see?" />
      <div className="grid gap-3 md:grid-cols-2">{Object.entries(PAGES).map(([name, [, sub, icon, value]]) => <Tile key={name} icon={icon} name={name} sub={sub} value={value()} onClick={() => go('accounts/' + name)} />)}</div>
    </>
  )
  const [Page, hint] = page
  return <><Head title={decodeURIComponent(raw)} hint={hint} back="accounts" /><Page /></>
}
const Stepper = ({ label, prev, next, children }: { label: string; prev: () => void; next?: () => void; children?: React.ReactNode }) => (
  <div className="mb-4 flex items-center gap-2"><button aria-label={label + ' before'} className="round" onClick={prev}><ChevronLeft size={20} /></button><div className="flex-1 text-center font-semibold">{children}</div><button aria-label={'Next ' + label} className="round disabled:opacity-30" disabled={!next} onClick={next}><ChevronRight size={20} /></button></div>
)

function Cashbook() {
  const [date, setDate] = useState(today()), [form, setForm] = useState(false), [tab, setTab] = useState('By day')
  const es = d.live().filter(e => e.date === date), hasMoney = (e: typeof es[number]) => e.lines.some(l => d.isMoney(l.acc))
  return (
    <>
      <Seg items={['By day', 'All entries']} value={tab} onPick={setTab} />
      {tab === 'All entries' ? <Entries search filter={hasMoney} /> : <>
        <Stepper label="Day" prev={() => setDate(addDays(date, -1))} next={date < today() ? () => setDate(addDays(date, 1)) : undefined}><input aria-label="Date" type="date" className="input w-auto! bg-white! text-center shadow-soft" value={date} onChange={e => e.target.value && setDate(e.target.value)} /></Stepper>
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          {d.moneyAccounts().map(a => {
            const open = d.balance(a.id, e => e.date < date), f = es.map(e => d.flow(e, a.id)), i = sum(f, x => Math.max(x, 0)), o = sum(f, x => Math.max(-x, 0))
            return <div key={a.id} className="card">
              <div className="flex items-baseline justify-between"><span className="font-semibold text-slate-500">{a.name}</span><b className="num text-xl">{rs(open + i - o)}</b></div>
              <div className="num mt-3 grid grid-cols-3 gap-2 text-sm">{[['Opening', rs(open), ''], ['In', rs(i), i ? 'text-emerald-600' : 'text-slate-400'], ['Out', rs(o), o ? 'text-red-600' : 'text-slate-400']].map(([n, v, c]) => <div key={n}><div className="text-xs text-slate-400">{n}</div><div className={`font-semibold ${c}`}>{v}</div></div>)}</div>
            </div>
          })}
        </div>
        <div className="card mb-4 py-2!"><Entries filter={e => e.date === date && hasMoney(e)} /></div>
        <button className="btn2 w-full" onClick={() => setForm(true)}><ArrowLeftRight size={18} /> Move money between accounts</button>
      </>}
      {form && <Form title="Move money" onClose={() => setForm(false)} fields={[F.amount(), F.money('From', 'from'), F.money('To', 'to', 'bank'), F.date(), F.note()]} save={v => d.addTransfer(v.from, v.to, v.amount, { date: v.date, note: v.note })} />}
    </>
  )
}

function Spending() {
  const [week, setWeek] = useState(weekStart(today())), [out, setOut] = useState(''), [cat, setCat] = useState(false), [tab, setTab] = useState('By week')
  const end = addDays(week, 6), rows = d.spending(week, end)
  const last = (id: string) => { const e = d.live().filter(x => x.kind === 'expense' && x.lines[0].acc === id).pop(); return e && d.size(e) }
  return (
    <>
      <Actions items={[['x-staff', 'Lunch'], ['x-chai', 'Chai'], ['x-transport', 'Transport'], ['x-misc', 'Other']].map(([id, name]) => ({ name, icon: catIcon(id), on: () => setOut(id) }))} />
      <Seg items={['By week', 'All expenses']} value={tab} onPick={setTab} />
      {tab === 'All expenses' ? <Entries search filter={e => e.kind === 'expense'} /> : <div className="card">
        <Stepper label="Week" prev={() => setWeek(addDays(week, -7))} next={end < today() ? () => setWeek(addDays(week, 7)) : undefined}><span className="text-sm text-slate-500">{nice(week).replace(/ \d{4}$/, '')} to {nice(end)}</span><div className="num text-3xl font-bold">{rs(sum(rows, x => x.v))}</div></Stepper>
        {rows.map(x => { const Icon = catIcon(x.id); return <div key={x.id} className="flex items-center gap-3 py-2"><span className="icon"><Icon size={20} /></span><div className="flex-1"><div className="num flex justify-between text-sm"><span className="font-medium">{x.name}</span><b>{rs(x.v)}</b></div><div className="mt-2 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand" style={{ width: x.v / rows[0].v * 100 + '%' }} /></div></div></div> })}
        {!rows.length && <Empty text="Nothing spent this week" />}
      </div>}
      <button className="mt-3 flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-slate-500 hover:text-brand" onClick={() => setCat(true)}><Plus size={16} /> New category</button>
      {out && <MoneyOut cat={out} amount={last(out)} onClose={() => setOut('')} />}
      {cat && <Form title="New category" onClose={() => setCat(false)} fields={[{ name: 'name', label: 'Category name' }]} save={v => {
        if (d.db.accounts.some(a => a.name.toLowerCase() === v.name.toLowerCase())) throw Error('This category is already there')
        d.insert('accounts', { name: v.name, type: 'expense' })
      }} />}
    </>
  )
}

const staffFields = (s?: Employee): Field[] => [
  { name: 'name', label: 'Name', value: s?.name }, { name: 'phone', label: 'Phone', type: 'tel', optional: true, value: s?.phone }, { name: 'role', label: 'Work', optional: true, value: s?.role },
  { name: 'type', label: 'How is this person paid?', type: 'chips', options: [{ id: 'monthly', name: 'Monthly salary' }, { id: 'piece', name: 'Per piece' }], value: s?.type }, { name: 'rate', label: 'Monthly salary, or rate for one piece', type: 'amount', value: s?.rate },
]
function Staff() {
  const [form, setForm] = useState(false), [tab, setTab] = useState('People')
  return (
    <>
      <Seg items={['People', 'All payments']} value={tab} onPick={setTab} />
      {tab === 'All payments' ? <Entries search filter={e => e.kind === 'salary' || e.kind === 'advance'} /> : <>
        <div className="mb-4 grid grid-cols-2 gap-3"><Stat label="Advances given" value={rs(d.balance('adv'))} /><Stat label="You owe karigars" value={rs(-d.balance('staff'))} /></div>
        <List placeholder="Search staff" items={d.db.employees} date={() => today()} text={s => `${s.name} ${s.role}`} render={s => {
          const adv = d.staffAdvance(s.id), due = d.staffDue(s.id)
          return <Row key={s.id} left={<Avatar name={s.name} />} title={s.name} sub={s.role} onClick={() => go('accounts/Staff/' + s.id)} right={<div className="text-sm">{due > 0 && <div>Owe <b>{rs(due)}</b></div>}{adv > 0 && <div className="text-slate-500">Advance {rs(adv)}</div>}</div>} />
        }} />
        <button className="btn2 mt-4 w-full" onClick={() => setForm(true)}><Plus size={18} /> Add staff</button>
      </>}
      {form && <Form title="Add staff" onClose={() => setForm(false)} fields={staffFields()} save={v => d.insert('employees', v)} />}
    </>
  )
}
const monthName = (m: string) => new Date(m + '-01T12:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
function StaffPage({ id }: { id: string }) {
  const [form, setForm] = useState(''), [tab, setTab] = useState('Salary slips')
  const s = d.db.employees.find(x => x.id === id)
  if (!s) return <Empty text="Not found" />
  const monthly = s.type === 'monthly', close = () => setForm(''), now = today().slice(0, 7)
  const before = addDays(now + '-01', -1).slice(0, 7)
  const period = monthly && !d.salaryDue(id, before).paid ? before : now // last month first, then this month
  const pay = d.salaryDue(id, period)
  const slips = d.live().filter(e => e.kind === 'salary' && e.employeeId === id).reverse()
  const pdf = (e: typeof slips[number]) => downloadPdf({
    title: 'Salary Slip', period: monthName(e.slip!.period), sections: [{
      head: [s.name, s.role], rows: [['Date paid', nice(e.date)], [monthly ? 'Monthly salary' : 'Piece work', rs(e.slip!.gross)], ['Advance cut', rs(e.slip!.deducted)]], foot: ['Amount paid', rs(e.slip!.net)],
    }],
  })
  return (
    <>
      <Head title={s.name} hint={`${s.role} · ${rs(s.rate)} ${monthly ? 'a month' : 'a piece'}`} back="accounts/Staff"><button className="btn2" onClick={() => setForm('edit')}>Edit</button></Head>
      <Hero label={pay.paid ? monthName(period) : monthly ? `To pay for ${monthName(period)}` : 'To pay for finished work'} value={pay.paid ? 'Paid' : rs(pay.net)}>
        {!pay.paid && <><span>{monthly ? 'Salary' : 'Work'} <b className="num text-white">{rs(pay.gross)}</b></span><span>Advance cut <b className="num text-white">{rs(pay.deducted)}</b></span></>}
        {pay.paid && <span>Advance taken <b className="num text-white">{rs(d.staffAdvance(id))}</b></span>}
      </Hero>
      <Actions items={[{ name: 'Pay salary', icon: Wallet, on: () => setForm('pay'), off: pay.gross <= 0 }, { name: 'Advance', icon: HandCoins, on: () => setForm('adv') }, ...(monthly ? [] : [{ name: 'Add work', icon: Scissors, on: () => setForm('piece') }])]} />
      <Seg items={['Salary slips', 'All records']} value={tab} onPick={setTab} />
      {tab === 'All records' ? <Entries search own filter={e => e.employeeId === id} /> : <div className="card py-2!">
        {slips.map(e => <Row key={e.id} title={rs(e.slip!.net)} sub={`${monthName(e.slip!.period)} · paid ${nice(e.date)}${e.slip!.deducted ? ` · advance cut ${rs(e.slip!.deducted)}` : ''}`} right={<button className="chip" onClick={() => pdf(e)}><FileText size={16} /> PDF</button>} />)}
        {!slips.length && <Empty text="No salary paid yet" />}
      </div>}
      {form === 'edit' && <Form title="Edit staff" onClose={close} fields={staffFields(s)} save={v => d.update('employees', id, v)} />}
      {form === 'adv' && <StaffAdvance id={id} onClose={close} />}
      {form === 'piece' && <Form title="Add finished work" onClose={close} fields={[{ name: 'garment', label: 'What did they make?', type: 'chips', options: F.garments().options }, { name: 'pieces', label: 'How many?', type: 'amount', value: 1, half: true }, { name: 'rate', label: 'Rate for one', type: 'amount', value: s.rate, half: true }, F.date()]}
        save={v => d.addPiece(id, v.pieces * v.rate, { date: v.date, note: `${v.pieces} × ${v.garment}` })} />}
      {form === 'pay' && <Form title="Pay salary" button={`Pay ${rs(pay.net)}`} onClose={close} fields={[F.money('Paid from'), F.date()]} save={v => d.paySalary(id, period, v.money, { date: v.date })} />}
    </>
  )
}

const supFields = (s?: Supplier): Field[] => [{ name: 'name', label: 'Name', value: s?.name }, { name: 'phone', label: 'Phone', type: 'tel', optional: true, value: s?.phone }, { name: 'notes', label: 'Sells what?', optional: true, value: s?.notes }]
function Suppliers() {
  const [form, setForm] = useState(false), [tab, setTab] = useState('Suppliers')
  return (
    <>
      <Hero label="You owe suppliers" value={rs(sum(d.db.suppliers, s => d.supplierDue(s.id)))} />
      <Seg items={['Suppliers', 'All records']} value={tab} onPick={setTab} />
      {tab === 'All records' ? <Entries search filter={e => !!e.supplierId} /> : <>
        <List placeholder="Search supplier" items={d.db.suppliers} date={() => today()} text={s => `${s.name} ${s.notes}`} render={s => <Row key={s.id} left={<Avatar name={s.name} />} title={s.name} sub={s.notes} right={<b>{rs(d.supplierDue(s.id))}</b>} onClick={() => go('accounts/Suppliers/' + s.id)} />} />
        <button className="btn2 mt-4 w-full" onClick={() => setForm(true)}><Plus size={18} /> Add supplier</button>
      </>}
      {form && <Form title="Add supplier" onClose={() => setForm(false)} fields={supFields()} save={v => d.insert('suppliers', v)} />}
    </>
  )
}
function SupplierPage({ id }: { id: string }) {
  const [form, setForm] = useState(''), close = () => setForm('')
  const s = d.db.suppliers.find(x => x.id === id)
  if (!s) return <Empty text="Not found" />
  const due = d.supplierDue(id)
  return (
    <>
      <Head title={s.name} hint={[s.notes, s.phone].filter(Boolean).join(' · ')} back="accounts/Suppliers"><button className="btn2" onClick={() => setForm('edit')}>Edit</button></Head>
      <Hero label="You owe" value={rs(due)} />
      <Actions items={[{ name: 'Pay', icon: Wallet, on: () => setForm('pay'), off: due <= 0 }, { name: 'Bought on credit', icon: ShoppingBag, on: () => setForm('buy') }]} />
      <Entries search own filter={e => e.supplierId === id} />
      {form === 'edit' && <Form title="Edit supplier" onClose={close} fields={supFields(s)} save={v => d.update('suppliers', id, v)} />}
      {form === 'pay' && <Form title="Pay supplier" onClose={close} fields={[F.amount(due), F.money('Paid from'), F.date(), F.note()]} save={v => d.paySupplier(id, v.money, v.amount, { date: v.date, note: v.note })} />}
      {form === 'buy' && <Form title="Bought on credit" onClose={close} fields={[F.amount(), { ...F.note(), label: 'What did you buy?', more: false }, F.date()]} save={v => d.addPurchase(id, 'x-fabric', v.amount, { date: v.date, note: v.note })} />}
    </>
  )
}

function TakenHome() {
  const [form, setForm] = useState(false), m = today().slice(0, 7)
  return (
    <>
      <Hero label="Taken home this month" value={rs(d.balance('draw', e => e.date.startsWith(m)))}>In total {rs(d.balance('draw'))}</Hero>
      <button className="btn mb-5 w-full" onClick={() => setForm(true)}>Take money home</button>
      <Entries search own filter={e => e.kind === 'draw'} />
      {form && <Form title="Take money home" onClose={() => setForm(false)} fields={[F.amount(), F.money('Taken from'), F.date(), F.note()]} save={v => d.addWithdrawal(v.money, v.amount, { date: v.date, note: v.note })} />}
    </>
  )
}

function CashCheck() {
  const [form, setForm] = useState(false)
  const system = d.balance('cash', e => e.date <= today())
  return (
    <>
      <Hero label="The app says the drawer has" value={rs(system)}>Count the cash and compare</Hero>
      <button className="btn mb-5 w-full" onClick={() => setForm(true)}>I counted the cash</button>
      <List items={[...d.db.checks].reverse()} date={c => c.date} text={c => `${c.note} ${c.by} ${nice(c.date)}`} render={c => {
        const diff = c.counted - c.system
        return <Row key={c.id} title={nice(c.date)} sub={`Counted ${rs(c.counted)}${c.note && ' · ' + c.note}`} right={diff ? <><Amount n={diff} /><div className="text-xs text-slate-400">{diff < 0 ? 'short' : 'extra'}</div></> : <span className="font-semibold text-emerald-600">Match</span>} />
      }} />
      {form && <Form title="How much did you count?" onClose={() => setForm(false)} fields={[{ ...F.amount(undefined, 'Cash in the drawer'), zero: true }, F.note()]} save={v => {
        d.insert('checks', { date: today(), counted: v.amount, system, note: v.note, by: d.getUser() })
        const diff = v.amount - system
        setTimeout(() => attempt(() => {}, diff === 0 ? 'Perfect, it matches' : `${rs(Math.abs(diff))} ${diff < 0 ? 'short' : 'extra'}`))
      }} />}
    </>
  )
}
