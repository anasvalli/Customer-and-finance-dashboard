import { useState } from 'react'
import { Download } from 'lucide-react'
import { nice, range, today } from '../model'
import { REPORTS, downloadPdf, period } from '../reports'
import { DateFilter, Empty, Head, Pills, attempt } from '../ui'

const isNum = (x?: string) => !!x && /^-?Rs /.test(x)

export default function Reports(_: { path: string[] }) {
  const [name, setName] = useState('Profit & Loss'), [r, setR] = useState(range('Last 30 Days')), [q, setQ] = useState('')
  const sections = REPORTS[name](r)
  const label = name === 'Balance Sheet' ? 'As on ' + nice(r.to < today() ? r.to : today()) : period(r)
  function pdf() { attempt(() => { void downloadPdf({ title: name, period: label, sections }) }, 'PDF downloaded') }
  return (
    <>
      <Head title="Reports"><button className="btn" onClick={pdf}><Download size={20} /> Download PDF</button></Head>
      <Pills items={Object.keys(REPORTS)} value={name} onPick={n => { setName(n); if (n === 'Pending Payments') setR(range('All')) }} />
      <div className="mb-4 flex flex-wrap gap-2"><DateFilter value={r} onChange={setR} /><input aria-label="Search" className="input !w-auto min-w-40 flex-1" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="card !p-5">
        <div className="mb-4 border-b border-slate-100 pb-3"><div className="text-xl font-extrabold text-brand">Yahya-G</div><div className="font-semibold">{name}</div><div className="text-sm text-slate-500">{label}</div></div>
        {sections.map((s, i) => {
          const rows = s.rows.filter(x => x.join(' ').toLowerCase().includes(q.toLowerCase()))
          const right = s.head.map((_, j) => j > 0 && [...s.rows, s.foot || []].some(x => isNum(x[j])))
          const cell = (j: number) => `px-2 py-2 ${right[j] ? 'text-right whitespace-nowrap' : 'text-left'}`
          return <div key={i} className="mb-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr>{s.head.map((h, j) => <th key={j} className={`${cell(j)} font-semibold text-brand`}>{h}</th>)}</tr></thead>
              <tbody>{rows.map((x, k) => <tr key={k} className="border-t border-slate-100">{x.map((c, j) => <td key={j} className={cell(j)}>{c}</td>)}</tr>)}</tbody>
              {s.foot && <tfoot><tr className="border-t-2 border-slate-200 text-base font-bold">{s.foot.map((c, j) => <td key={j} className={cell(j)}>{c}</td>)}</tr></tfoot>}
            </table>
            {!rows.length && !s.foot && <Empty />}
          </div>
        })}
      </div>
    </>
  )
}
