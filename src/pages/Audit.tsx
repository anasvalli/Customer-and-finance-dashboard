import { useState } from 'react'
import { type Audit as A, type Entry, KINDS, iso, nice, rs } from '../model'
import { accName, customerName, db, employeeName, resetDemo, size, isMoney } from '../db'
import { Head, List, Popup, Row, Seg, attempt } from '../ui'

const COLOR = { Added: 'text-emerald-600', Changed: 'text-amber-700', Cancelled: 'text-red-600' }

/** Turn a saved record into plain words */
function plain(json: string): [string, string][] {
  const o = JSON.parse(json) as Record<string, any>, out: [string, string][] = []
  for (const [k, v] of Object.entries(o)) {
    if (v === '' || v == null || ['id', 'at', 'slip', 'supplierId'].includes(k)) continue
    if (k === 'lines') { out.push(['Amount', rs(size(o as Entry))]); const m = (v as Entry['lines']).filter(l => isMoney(l.acc)).map(l => accName(l.acc)).join(', '); if (m) out.push(['Account', m]) }
    else if (k === 'kind') out.push(['What', KINDS[v as keyof typeof KINDS]])
    else if (k === 'customerId') out.push(['Customer', customerName(v)])
    else if (k === 'employeeId' || k === 'karigarId') out.push(['Staff', employeeName(v)])
    else if (k === 'orderId') out.push(['Order', '#' + (db.orders.find(x => x.id === v)?.no ?? '')])
    else if (k === 'voided') out.push(['Cancelled', 'Yes'])
    else if (k === 'values') Object.entries(v as object).forEach(([a, b]) => b && out.push([a, String(b)]))
    else out.push([k[0].toUpperCase() + k.slice(1), typeof v === 'number' && /total|rate|counted|system/.test(k) ? rs(v) : /^\d{4}-\d\d-\d\d$/.test(v) ? nice(v) : String(v)])
  }
  return out
}

export default function Audit(_: { path: string[] }) {
  const [who, setWho] = useState('Everyone'), [act, setAct] = useState('All'), [open, setOpen] = useState<A | null>(null), [reset, setReset] = useState(false)
  const items = db.audit.filter(a => (who === 'Everyone' || a.by === who) && (act === 'All' || a.action === act))
  return (
    <>
      <Head title="History" hint="Every change, who did it and when" back="" />
      <Seg items={['Everyone', 'Owner', 'Dad']} value={who} onPick={setWho} />
      <Seg items={['All', 'Added', 'Changed', 'Cancelled']} value={act} onPick={setAct} />
      <List key={who + act} items={items} date={a => iso(new Date(a.at))} text={a => `${a.label} ${a.what} ${a.by} ${a.action}`} render={a =>
        <Row key={a.id} title={a.label} sub={`${a.by} · ${new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`} onClick={() => setOpen(a)} right={<span className={`text-sm font-semibold ${COLOR[a.action]}`}>{a.action}</span>} />} />
      <button className="mt-4 w-full py-3 text-sm font-semibold text-slate-400 hover:text-brand" onClick={() => setReset(true)}>Reset demo data</button>
      {open && <Popup title={open.label} onClose={() => setOpen(null)}>
        {([['Before', open.old], ['After', open.new]] as const).map(([n, v]) => v && plain(v).length > 0 && <div key={n} className="mb-4"><div className="mb-2 text-sm font-semibold text-slate-400">{n}</div><div className="rounded-2xl bg-slate-50 px-4 py-2">
          {plain(v).map(([k, x]) => <div key={k} className="flex justify-between gap-4 py-2"><span className="text-slate-500">{k}</span><b className="min-w-0 text-right break-words">{x}</b></div>)}
        </div></div>)}
      </Popup>}
      {reset && <Popup title="Start the demo again?" onClose={() => setReset(false)}>
        <p className="mb-5 text-slate-500">Everything you added in this demo will be replaced with fresh sample data.</p>
        <button className="btn w-full" onClick={() => { attempt(resetDemo, 'Fresh demo data loaded'); setReset(false) }}>Yes, start again</button>
      </Popup>}
    </>
  )
}
