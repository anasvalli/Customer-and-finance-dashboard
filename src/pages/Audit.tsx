import { useState } from 'react'
import { type Audit as A, iso } from '../model'
import { db, resetDemo } from '../db'
import { Head, List, Pills, Popup, Row, attempt } from '../ui'

const COLOR = { Added: 'text-green-700', Changed: 'text-amber-700', Cancelled: 'text-red-600' }

export default function Audit(_: { path: string[] }) {
  const [who, setWho] = useState('Everyone'), [act, setAct] = useState('All'), [open, setOpen] = useState<A | null>(null), [reset, setReset] = useState(false)
  const items = db.audit.filter(a => (who === 'Everyone' || a.by === who) && (act === 'All' || a.action === act))
  return (
    <>
      <Head title="History" back=""><button className="btn2" onClick={() => setReset(true)}>Reset demo</button></Head>
      <p className="mb-4 text-slate-500">Every change: who did it, when, and what it was before.</p>
      <Pills items={['Everyone', 'Owner', 'Dad']} value={who} onPick={setWho} />
      <Pills items={['All', 'Added', 'Changed', 'Cancelled']} value={act} onPick={setAct} />
      <List key={who + act} items={items} date={a => iso(new Date(a.at))} text={a => `${a.label} ${a.what} ${a.by} ${a.action}`} render={a =>
        <Row key={a.id} title={a.label} sub={`${a.by} · ${new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`} onClick={() => setOpen(a)}
          right={<><span className={`font-semibold ${COLOR[a.action]}`}>{a.action}</span><div className="text-xs text-slate-400">{a.what}</div></>} />} />
      {open && <Popup title={open.label} onClose={() => setOpen(null)}>
        {[['Before', open.old], ['After', open.new]].map(([n, v]) => v && <div key={n} className="mb-4"><b>{n}</b><div className="mt-1 rounded-xl bg-slate-50 p-3 text-sm">
          {Object.entries(JSON.parse(v)).map(([k, x]) => <div key={k} className="flex gap-3 py-1"><span className="w-24 shrink-0 text-slate-500">{k}</span><span className="min-w-0 break-all">{typeof x === 'object' ? JSON.stringify(x) : String(x)}</span></div>)}
        </div></div>)}
      </Popup>}
      {reset && <Popup title="Start the demo again?" onClose={() => setReset(false)}>
        <p className="mb-4">Everything you added in this demo will be replaced with fresh sample data.</p>
        <button className="btn w-full" onClick={() => { attempt(resetDemo, 'Fresh demo data loaded'); setReset(false) }}>Yes, start again</button>
      </Popup>}
    </>
  )
}
