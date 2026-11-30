import { useState } from 'react'
import { BookOpen, Clock, Download, PieChart, Scale, Search, TrendingUp, Users } from 'lucide-react'
import { nice, range, today } from '../model'
import { REPORTS, downloadPdf, period } from '../reports'
import { DateFilter, Empty, Head, Tile, attempt, go } from '../ui'

const MENU: Record<string, [string, typeof Clock]> = {
  'Profit & Loss': ['Are we making money?', TrendingUp], 'Balance Sheet': ['What do we have and owe?', Scale], Expenses: ['Where did the money go?', PieChart],
  Cashbook: ['Every rupee in and out', BookOpen], 'Pending Payments': ['Who still has to pay?', Clock], Salaries: ['What did staff get?', Users],
}
const isNum = (x?: string) => !!x && /^-?Rs /.test(x)

export default function Reports({ path }: { path: string[] }) {
  const name = decodeURIComponent(path[1] || '')
  if (!REPORTS[name]) return (
    <>
      <Head title="Reports" hint="What do you want to know?" />
      <div className="grid gap-3 md:grid-cols-2">{Object.entries(MENU).map(([n, [sub, icon]]) => <Tile key={n} icon={icon} name={n} sub={sub} onClick={() => go('reports/' + n)} />)}</div>
    </>
  )
  return <Report name={name} />
}

function Report({ name }: { name: string }) {
  const [r, setR] = useState(range(name === 'Pending Payments' ? 'All' : 'Last 30 Days')), [q, setQ] = useState('')
  const sections = REPORTS[name](r)
  const label = name === 'Balance Sheet' ? 'As on ' + nice(r.to < today() ? r.to : today()) : period(r)
  function pdf() { attempt(() => { void downloadPdf({ title: name, period: label, sections }) }, 'PDF downloaded') }
  return (
    <>
      <Head title={name} hint={MENU[name][0]} back="reports" />
      <div className="mb-4"><DateFilter line value={r} onChange={setR} /></div>
      <button className="btn mb-5 w-full md:w-auto" onClick={pdf}><Download size={20} /> Download PDF</button>
      <div className="card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4"><div><div className="font-bold text-brand">Yahya-G</div><div className="text-sm text-slate-500">{label}</div></div>
          <div className="relative w-full sm:w-52"><Search size={16} className="absolute top-4 left-4 text-slate-400" /><input aria-label="Search" className="input pl-10!" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} /></div></div>
        {sections.map((s, i) => {
          const rows = s.rows.filter(x => x.join(' ').toLowerCase().includes(q.toLowerCase().trim()))
          const right = s.head.map((_, j) => j > 0 && [...s.rows, s.foot || []].some(x => isNum(x[j])))
          const cell = (j: number) => `px-2 py-2.5 ${right[j] ? 'num text-right whitespace-nowrap' : 'text-left'}`
          return <div key={i} className="mb-6 overflow-x-auto last:mb-0">
            <table className="w-full text-sm">
              <thead><tr>{s.head.map((h, j) => <th key={j} className={`${cell(j)} font-medium text-slate-400`}>{h}</th>)}</tr></thead>
              <tbody>{rows.map((x, k) => <tr key={k} className="border-t border-slate-100">{x.map((c, j) => <td key={j} className={cell(j)}>{c}</td>)}</tr>)}</tbody>
              {s.foot && <tfoot><tr className="text-base font-bold">{s.foot.map((c, j) => <td key={j} className={`${cell(j)} bg-indigo-50 first:rounded-l-2xl first:pl-4 last:rounded-r-2xl last:pr-4`}>{c}</td>)}</tr></tfoot>}
            </table>
            {!rows.length && !s.foot && <Empty />}
          </div>
        })}
      </div>
    </>
  )
}
