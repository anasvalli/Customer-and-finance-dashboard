import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Banknote, Scissors } from 'lucide-react'
import { addDays, nice, rs, sum, today, weekStart } from '../model'
import * as d from '../db'
import { Row, Stage, Stat, go } from '../ui'
import { MoneyIn, MoneyOut } from './Accounts'
import { OrderForm, ReceivePayment } from './Customers'

export default function Home(_: { path: string[] }) {
  const [form, setForm] = useState('')
  const t = today(), w = weekStart(t), we = addDays(w, 6)
  const todays = d.live().filter(e => e.date === t).map(e => d.flow(e, 'cash'))
  const open = d.openOrders().sort((a, b) => a.delivery.localeCompare(b.delivery))
  const due = open.filter(o => o.delivery >= w && o.delivery <= we), late = open.filter(o => o.delivery < t)
  const pending = d.db.customers.map(c => d.customerBalance(c.id)).filter(x => x > 0)
  const close = () => setForm('')
  const quick = [['in', 'Money In', ArrowDownLeft], ['out', 'Money Out', ArrowUpRight], ['pay', 'Customer Payment', Banknote], ['order', 'New Order', Scissors]] as const
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold">Assalam-o-Alaikum, {d.getUser()}</h1>
      <p className="mb-4 text-slate-500">{nice(t)}</p>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {quick.map(([id, name, Icon]) => <button key={id} className={id === 'in' ? 'btn' : 'btn2'} onClick={() => setForm(id)}><Icon size={20} /> {name}</button>)}
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Cash now" value={rs(d.balance('cash'))} onClick={() => go('accounts/Cashbook')}
          sub={<>Today in {rs(sum(todays, x => Math.max(x, 0)))}<br />Today out {rs(sum(todays, x => Math.max(-x, 0)))}</>} />
        <Stat label="Late orders" red={late.length > 0} value={late.length} sub={late.length ? 'Need attention' : 'All on time'} onClick={() => go('customers/orders/late')} />
        <Stat label="Due this week" value={due.length} sub="Saturday to Friday" onClick={() => go('customers/orders/week')} />
        <Stat label="Pending from customers" value={rs(sum(pending, x => x))} sub={`${pending.length} customers`} onClick={() => go('customers/pending')} />
        <Stat label="We owe suppliers" value={rs(sum(d.db.suppliers, s => d.supplierDue(s.id)))} onClick={() => go('accounts/Suppliers')} />
        <Stat label="Spent this week" value={rs(sum(d.spending(w, we), x => x.v))} sub="Saturday to Friday" onClick={() => go('accounts/Spending')} />
      </div>
      <div className="card">
        <h2 className="mb-1 font-bold">Next deliveries</h2>
        {open.slice(0, 8).map(o => <Row key={o.id} title={d.customerName(o.customerId)} onClick={() => go('customers/order/' + o.id)}
          sub={<span className={o.delivery < t ? 'font-semibold text-red-600' : ''}>#{o.no} {o.garments.join(', ')} · {o.delivery < t ? 'Late, was due ' : ''}{nice(o.delivery)}</span>} right={<Stage s={o.stage} />} />)}
      </div>
      {form === 'in' && <MoneyIn onClose={close} />}
      {form === 'out' && <MoneyOut onClose={close} />}
      {form === 'pay' && <ReceivePayment onClose={close} />}
      {form === 'order' && <OrderForm onClose={close} />}
    </>
  )
}
