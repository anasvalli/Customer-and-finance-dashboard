import { useState } from 'react'
import { AlertCircle, ArrowDownLeft, ArrowUpRight, Banknote, CalendarDays, PieChart, Scissors, Sparkles, Truck, Users } from 'lucide-react'
import { addDays, nice, rs, sum, today, weekStart } from '../model'
import * as d from '../db'
import { Actions, Hero, Row, go } from '../ui'
import { MoneyIn, MoneyOut, OrderForm, ReceivePayment } from '../forms'

export default function Home(_: { path: string[] }) {
  const [form, setForm] = useState('')
  const t = today(), w = weekStart(t), we = addDays(w, 6), close = () => setForm('')
  const flows = d.live().filter(e => e.date === t).map(e => d.flow(e, 'cash'))
  const open = d.openOrders(), late = open.filter(o => o.delivery < t).length, due = open.filter(o => o.delivery >= w && o.delivery <= we).length
  const pending = d.db.customers.map(c => d.customerBalance(c.id)).filter(x => x > 0)
  const big = (x: React.ReactNode, red?: boolean) => <span className={`text-lg font-bold ${red ? 'text-red-600' : ''}`}>{x}</span>
  const icon = (Icon: typeof Users, red?: boolean) => <span className={`icon ${red ? 'bg-red-50! text-red-600!' : ''}`}><Icon size={20} /></span>
  return (
    <>
      <p className="text-slate-500">{nice(t)}</p>
      <h1 className="mb-5 text-2xl font-bold md:text-3xl">Salam, {d.getUser()}</h1>
      <Hero label="Cash in the drawer" value={rs(d.balance('cash'))} onClick={() => go('accounts/Cashbook')}>
        <span className="flex items-center gap-2"><ArrowDownLeft size={18} className="text-emerald-400" /> In today <b className="num text-white">{rs(sum(flows, x => Math.max(x, 0)))}</b></span>
        <span className="flex items-center gap-2"><ArrowUpRight size={18} className="text-fuchsia-300" /> Out today <b className="num text-white">{rs(sum(flows, x => Math.max(-x, 0)))}</b></span>
      </Hero>
      <Actions items={[
        { name: 'Customer paid', icon: Banknote, on: () => setForm('pay') }, { name: 'New order', icon: Scissors, on: () => setForm('order') },
        { name: 'Money out', icon: ArrowUpRight, on: () => setForm('out') }, { name: 'Money in', icon: ArrowDownLeft, on: () => setForm('in') },
      ]} />
      <div className="card mb-5 py-2!">
        <Row left={icon(AlertCircle, late > 0)} title="Late orders" onClick={() => go('customers/orders/late')} right={big(late, late > 0)} />
        <Row left={icon(CalendarDays)} title="To deliver this week" onClick={() => go('customers/orders/week')} right={big(due)} />
        <Row left={icon(Users)} title="Customers owe you" onClick={() => go('customers/pending')} right={big(rs(sum(pending, x => x)))} />
        <Row left={icon(Truck)} title="You owe suppliers" onClick={() => go('accounts/Suppliers')} right={big(rs(sum(d.db.suppliers, s => d.supplierDue(s.id))))} />
        <Row left={icon(PieChart)} title="Spent this week" onClick={() => go('accounts/Spending')} right={big(rs(sum(d.spending(w, we), x => x.v)))} />
      </div>
      <button className="card flex w-full items-center gap-4 text-left transition hover:border-indigo-200" onClick={() => go('assistant')}>
        <span className="grid size-11 place-items-center rounded-full bg-gradient-to-br from-brand to-glow text-white shadow-glow"><Sparkles size={20} /></span>
        <span className="text-slate-500">Ask anything, or type “aaj lunch 1500”</span>
      </button>
      {form === 'in' && <MoneyIn onClose={close} />}
      {form === 'out' && <MoneyOut onClose={close} />}
      {form === 'pay' && <ReceivePayment onClose={close} />}
      {form === 'order' && <OrderForm onClose={close} />}
    </>
  )
}
