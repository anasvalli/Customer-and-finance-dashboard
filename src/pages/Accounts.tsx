import { useState } from 'react'
import { FileText } from 'lucide-react'
import { type Employee, type Supplier, addDays, nice, rs, sum, today, weekStart } from '../model'
import * as d from '../db'
import { type Field, Amount, Empty, F, Form, Head, List, Pills, Row, Stat, attempt, go } from '../ui'
import { downloadPdf } from '../reports'
import { Entries } from './Customers'

const TABS: Record<string, () => React.ReactNode> = { Cashbook, Spending, Staff, Suppliers, 'Taken Home': TakenHome, 'Cash Check': CashCheck }

export default function Accounts({ path }: { path: string[] }) {
  const [, raw, id] = path, tab = decodeURIComponent(raw || 'Cashbook')
  const [form, setForm] = useState('')
  if (tab === 'Staff' && id) return <StaffPage id={id} />
  if (tab === 'Suppliers' && id) return <SupplierPage id={id} />
  const Tab = TABS[tab] || Cashbook
  return (
    <>
      <Head title="Accounts"><button className="btn" onClick={() => setForm('in')}>Money In</button><button className="btn2" onClick={() => setForm('out')}>Money Out</button></Head>
      <Pills items={Object.keys(TABS)} value={tab} onPick={t => go('accounts/' + t)} />
      <Tab />
      {form === 'in' && <MoneyIn onClose={() => setForm('')} />}
      {form === 'out' && <MoneyOut onClose={() => setForm('')} />}
    </>
  )
}

export function MoneyIn({ onClose }: { onClose: () => void }) {
  return <Form title="Money In" onClose={onClose} fields={[
    { name: 'cat', label: 'What is it?', type: 'select', options: [{ id: 'other', name: 'Other income (alteration, etc.)' }, { id: 'capital', name: 'Owner put money in' }] },
    F.amount(), F.money('Goes into'), F.date(), F.note(),
  ]} save={v => d.addIncome(v.cat, v.money, v.amount, { date: v.date, note: v.note })} />
}
export function MoneyOut({ onClose, cat, amount }: { onClose: () => void; cat?: string; amount?: number }) {
  return <Form title="Money Out" onClose={onClose} fields={[
    { name: 'cat', label: 'What is it for?', type: 'select', value: cat, options: [...d.expenseCats().filter(a => a.id !== 'wages'), { id: 'draw', name: 'Taken home by owner' }] },
    F.amount(amount), F.money('Paid from'), F.date(), F.note(),
  ]} save={v => {
    const x = { date: v.date, note: v.note }
    if (v.cat === 'draw') d.addWithdrawal(v.money, v.amount, x); else d.addExpense(v.cat, v.money, v.amount, x)
  }} />
}

function Cashbook() {
  const [date, setDate] = useState(today()), [form, setForm] = useState(false)
  const es = d.live().filter(e => e.date === date)
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className="btn2" onClick={() => setDate(addDays(date, -1))}>‹ Day before</button>
        <input aria-label="Date" type="date" className="input !w-auto" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
        <button className="btn2" disabled={date >= today()} onClick={() => setDate(addDays(date, 1))}>Next day ›</button>
        <button className="btn2 md:ml-auto" onClick={() => setForm(true)}>Move money</button>
      </div>
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        {d.moneyAccounts().map(a => {
          const open = d.balance(a.id, e => e.date < date), f = es.map(e => d.flow(e, a.id))
          const i = sum(f, x => Math.max(x, 0)), o = sum(f, x => Math.max(-x, 0))
          return <div key={a.id} className="card">
            <div className="mb-2 font-bold">{a.name}</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
              {[['Opening', open, ''], ['In', i, 'text-green-700'], ['Out', o, 'text-red-600'], ['Closing', open + i - o, 'text-brand']].map(([n, v, c]) => <div key={n}><div className="text-xs text-slate-500">{n}</div><div className={`font-bold ${c}`}>{rs(v as number)}</div></div>)}
            </div>
          </div>
        })}
      </div>
      <h2 className="mb-2 font-bold">{nice(date)}</h2>
      <div className="card mb-6"><Entries filter={e => e.date === date && e.lines.some(l => d.isMoney(l.acc))} /></div>
      <h2 className="mb-2 font-bold">All money entries</h2>
      <Entries search filter={e => e.lines.some(l => d.isMoney(l.acc))} />
      {form && <Form title="Move money between accounts" onClose={() => setForm(false)} fields={[{ ...F.money('From'), name: 'from' }, { ...F.money('To'), name: 'to', value: 'bank' }, F.amount(), F.date(), F.note()]} save={v => d.addTransfer(v.from, v.to, v.amount, { date: v.date, note: v.note })} />}
    </>
  )
}

function Spending() {
  const [week, setWeek] = useState(weekStart(today())), [out, setOut] = useState(''), [cat, setCat] = useState(false)
  const end = addDays(week, 6), rows = d.spending(week, end)
  const last = (id: string) => { const e = d.live().filter(x => x.kind === 'expense' && x.lines[0].acc === id).pop(); return e && d.size(e) }
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {[['x-staff', 'Lunch'], ['x-chai', 'Chai'], ['x-transport', 'Transport'], ['x-misc', 'Misc']].map(([id, n]) => <button key={id} className="btn" onClick={() => setOut(id)}>+ {n}</button>)}
        <button className="btn2" onClick={() => setCat(true)}>New category</button>
      </div>
      <div className="card mb-6">
        <div className="mb-3 flex items-center gap-2"><button aria-label="Week before" className="btn2 !py-2" onClick={() => setWeek(addDays(week, -7))}>‹</button><b className="flex-1 text-center">{nice(week)} to {nice(end)}</b><button aria-label="Next week" className="btn2 !py-2" disabled={end >= today()} onClick={() => setWeek(addDays(week, 7))}>›</button></div>
        <div className="mb-3 text-center text-3xl font-bold">{rs(sum(rows, x => x.v))}</div>
        {rows.map(x => <div key={x.id} className="mb-3"><div className="flex justify-between text-sm"><span>{x.name}</span><b>{rs(x.v)}</b></div><div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand" style={{ width: x.v / rows[0].v * 100 + '%' }} /></div></div>)}
        {!rows.length && <Empty text="Nothing spent this week" />}
      </div>
      <h2 className="mb-2 font-bold">All expenses</h2>
      <Entries search filter={e => e.kind === 'expense'} />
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
  { name: 'type', label: 'Paid', type: 'select', options: [{ id: 'monthly', name: 'Monthly salary' }, { id: 'piece', name: 'Per piece' }], value: s?.type }, { name: 'rate', label: 'Monthly salary or rate per piece (Rs)', type: 'amount', value: s?.rate },
]
function Staff() {
  const [form, setForm] = useState(false)
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3"><Stat label="Advances given" value={rs(d.balance('adv'))} /><Stat label="We owe karigars" value={rs(-d.balance('staff'))} /></div>
      <div className="card mb-6">
        {d.db.employees.map(s => {
          const adv = d.staffAdvance(s.id), due = d.staffDue(s.id)
          return <Row key={s.id} title={s.name} sub={`${s.role} · ${rs(s.rate)} ${s.type === 'monthly' ? 'a month' : 'a piece'}`} onClick={() => go('accounts/Staff/' + s.id)}
            right={<div className="text-sm">{adv > 0 && <div>Advance <b>{rs(adv)}</b></div>}{due > 0 && <div>We owe <b className="text-red-600">{rs(due)}</b></div>}</div>} />
        })}
        <button className="btn2 mt-3 w-full" onClick={() => setForm(true)}>Add staff</button>
      </div>
      <h2 className="mb-2 font-bold">Salaries and advances</h2>
      <Entries search filter={e => e.kind === 'salary' || e.kind === 'advance'} />
      {form && <Form title="Add staff" onClose={() => setForm(false)} fields={staffFields()} save={v => d.insert('employees', v)} />}
    </>
  )
}
const monthName = (m: string) => new Date(m + '-01T12:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
function StaffPage({ id }: { id: string }) {
  const [form, setForm] = useState('')
  const s = d.db.employees.find(x => x.id === id)
  if (!s) return <Empty />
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
      <Head title={s.name} back="accounts/Staff"><button className="btn2" onClick={() => setForm('edit')}>Edit</button></Head>
      <p className="mb-4 text-slate-500">{s.role} · {s.phone} · {rs(s.rate)} {monthly ? 'a month' : 'a piece'}</p>
      <div className="mb-4 grid grid-cols-2 gap-3"><Stat label="Advance taken" value={rs(d.staffAdvance(id))} /><Stat label={monthly ? `Salary, ${monthName(period)}` : 'Work to be paid'} value={pay.paid ? 'Paid' : rs(pay.gross)} sub={pay.gross > 0 && `After cutting advance: ${rs(pay.net)}`} /></div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <button className="btn" disabled={pay.gross <= 0} onClick={() => setForm('pay')}>Pay salary</button><button className="btn2" onClick={() => setForm('adv')}>Give advance</button>
        {!monthly && <button className="btn2" onClick={() => setForm('piece')}>Add piece work</button>}
      </div>
      <div className="card mb-6"><h2 className="font-bold">Salary slips</h2>
        {slips.map(e => <Row key={e.id} title={rs(e.slip!.net)} sub={`${nice(e.date)} · ${monthName(e.slip!.period)} · Advance cut ${rs(e.slip!.deducted)}`} right={<button className="btn2 !px-3 !py-2" onClick={() => pdf(e)}><FileText size={18} /> PDF</button>} />)}
        {!slips.length && <Empty />}
      </div>
      <h2 className="mb-2 font-bold">All records</h2>
      <Entries search filter={e => e.employeeId === id} />
      {form === 'edit' && <Form title="Edit staff" onClose={close} fields={staffFields(s)} save={v => d.update('employees', id, v)} />}
      {form === 'adv' && <Form title="Give advance (peshgi)" onClose={close} fields={[F.amount(), F.money('Paid from'), F.date(), F.note()]} save={v => d.addAdvance(id, v.money, v.amount, { date: v.date, note: v.note })} />}
      {form === 'piece' && <Form title="Add piece work" onClose={close} fields={[{ name: 'garment', label: 'Garment', type: 'select', options: F.garments().options }, { name: 'pieces', label: 'How many pieces', type: 'amount', value: 1 }, { name: 'rate', label: 'Rate per piece (Rs)', type: 'amount', value: s.rate }, F.date()]}
        save={v => d.addPiece(id, v.pieces * v.rate, { date: v.date, note: `${v.pieces} × ${v.garment}` })} />}
      {form === 'pay' && <Form title="Pay salary" button={`Pay ${rs(pay.net)}`} onClose={close} fields={[F.money('Paid from'), F.date()]} save={v => d.paySalary(id, period, v.money, { date: v.date })} />}
    </>
  )
}

const supFields = (s?: Supplier): Field[] => [{ name: 'name', label: 'Name', value: s?.name }, { name: 'phone', label: 'Phone', type: 'tel', optional: true, value: s?.phone }, { name: 'notes', label: 'Sells what?', optional: true, value: s?.notes }]
function Suppliers() {
  const [form, setForm] = useState(false)
  return (
    <>
      <div className="mb-4"><Stat label="We owe suppliers" value={rs(sum(d.db.suppliers, s => d.supplierDue(s.id)))} /></div>
      <div className="card mb-6">
        {d.db.suppliers.map(s => <Row key={s.id} title={s.name} sub={`${s.notes} · ${s.phone}`} right={<><b className="text-red-600">{rs(d.supplierDue(s.id))}</b><div className="text-xs text-slate-400">we owe</div></>} onClick={() => go('accounts/Suppliers/' + s.id)} />)}
        <button className="btn2 mt-3 w-full" onClick={() => setForm(true)}>Add supplier</button>
      </div>
      <h2 className="mb-2 font-bold">All records</h2>
      <Entries search filter={e => !!e.supplierId} />
      {form && <Form title="Add supplier" onClose={() => setForm(false)} fields={supFields()} save={v => d.insert('suppliers', v)} />}
    </>
  )
}
function SupplierPage({ id }: { id: string }) {
  const [form, setForm] = useState(''), close = () => setForm('')
  const s = d.db.suppliers.find(x => x.id === id)
  if (!s) return <Empty />
  const due = d.supplierDue(id)
  return (
    <>
      <Head title={s.name} back="accounts/Suppliers"><button className="btn2" onClick={() => setForm('edit')}>Edit</button></Head>
      <p className="mb-4 text-slate-500">{s.notes} · {s.phone}</p>
      <div className="mb-4"><Stat label="We owe" red={due > 0} value={rs(due)} /></div>
      <div className="mb-6 grid grid-cols-2 gap-3"><button className="btn" disabled={due <= 0} onClick={() => setForm('pay')}>Pay supplier</button><button className="btn2" onClick={() => setForm('buy')}>Bought on credit</button></div>
      <Entries search filter={e => e.supplierId === id} />
      {form === 'edit' && <Form title="Edit supplier" onClose={close} fields={supFields(s)} save={v => d.update('suppliers', id, v)} />}
      {form === 'pay' && <Form title="Pay supplier" onClose={close} fields={[F.amount(due), F.money('Paid from'), F.date(), F.note()]} save={v => d.paySupplier(id, v.money, v.amount, { date: v.date, note: v.note })} />}
      {form === 'buy' && <Form title="Bought on credit" onClose={close} fields={[F.amount(), F.date(), F.note()]} save={v => d.addPurchase(id, 'x-fabric', v.amount, { date: v.date, note: v.note })} />}
    </>
  )
}

function TakenHome() {
  const [form, setForm] = useState(false), m = today().slice(0, 7)
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3"><Stat label="Taken this month" value={rs(d.balance('draw', e => e.date.startsWith(m)))} /><Stat label="Taken in total" value={rs(d.balance('draw'))} /></div>
      <button className="btn mb-4 w-full" onClick={() => setForm(true)}>Take money home</button>
      <Entries search filter={e => e.kind === 'draw'} />
      {form && <Form title="Take money home" onClose={() => setForm(false)} fields={[F.amount(), F.money('Taken from'), F.date(), F.note()]} save={v => d.addWithdrawal(v.money, v.amount, { date: v.date, note: v.note })} />}
    </>
  )
}

function CashCheck() {
  const [n, setN] = useState(''), [note, setNote] = useState('')
  const system = d.balance('cash', e => e.date <= today()), counted = Number(n.replace(/,/g, '')), diff = counted - system
  const ok = n.trim() !== '' && counted >= 0
  return (
    <>
      <div className="card mb-6">
        <h2 className="mb-3 font-bold">Count the cash in the drawer</h2>
        <input aria-label="Counted cash" className="input mb-3 !text-2xl" inputMode="decimal" placeholder="How much is there?" value={n} onChange={e => setN(e.target.value)} />
        <div className="mb-3 grid grid-cols-2 gap-3"><Stat label="App says" value={rs(system)} /><Stat label="Difference" red={ok && diff !== 0} value={!ok ? '-' : diff === 0 ? 'Match' : diff > 0 ? `${rs(diff)} extra` : `${rs(-diff)} short`} /></div>
        <input aria-label="Note" className="input mb-3" placeholder="Note (optional)" value={note} onChange={e => setNote(e.target.value)} />
        <button className="btn w-full" disabled={!ok} onClick={() => { if (attempt(() => d.insert('checks', { date: today(), counted, system, note, by: d.getUser() }))) { setN(''); setNote('') } }}>Save check</button>
      </div>
      <h2 className="mb-2 font-bold">Past checks</h2>
      <List items={[...d.db.checks].reverse()} date={c => c.date} text={c => `${c.note} ${c.by} ${nice(c.date)}`} render={c =>
        <Row key={c.id} title={nice(c.date)} sub={`Counted ${rs(c.counted)} · App ${rs(c.system)} · ${c.by}${c.note && ' · ' + c.note}`} right={c.counted === c.system ? <span className="font-semibold text-green-700">Match</span> : <Amount n={c.counted - c.system} />} />} />
    </>
  )
}
