// Shared building blocks: navigation, popups, forms and searchable lists.
import { type ReactNode, useEffect, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, Search, X } from 'lucide-react'
import { GARMENTS, RANGES, type Range, inRange, range, rs, today } from './model'
import * as d from './db'

// ---- navigation: #/customers/c1 -> ['customers', 'c1']
export const go = (path: string) => { location.hash = '/' + path }
export function usePath() {
  const hash = useSyncExternalStore(cb => { addEventListener('hashchange', cb); return () => removeEventListener('hashchange', cb) }, () => location.hash)
  return hash.replace(/^#\//, '').split('/')
}

// ---- short message at the bottom
let show: (m: { text: string; bad?: boolean }) => void = () => {}
/** Run an action, then say it worked or say in plain words why not */
export function attempt(fn: () => void, ok = 'Saved') {
  try { fn(); show({ text: ok }); return true } catch (e) { show({ text: (e as Error).message, bad: true }); return false }
}
export function Toast() {
  const [m, set] = useState<{ text: string; bad?: boolean } | null>(null)
  show = set
  useEffect(() => { if (m) { const t = setTimeout(() => set(null), m.bad ? 5000 : 2000); return () => clearTimeout(t) } }, [m])
  return m && <div role="status" className={`fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-center font-medium text-white shadow-lg md:bottom-8 ${m.bad ? 'bg-red-600' : 'bg-slate-800'}`}>{m.text}</div>
}

// ---- layout pieces
export function Head({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {back !== undefined && <button aria-label="Back" className="-ml-2 rounded-full p-2 hover:bg-slate-100" onClick={() => go(back)}><ArrowLeft /></button>}
      <h1 className="mr-auto text-2xl font-bold">{title}</h1>
      {children}
    </div>
  )
}
export const Pills = ({ items, value, onPick }: { items: string[]; value: string; onPick: (s: string) => void }) => (
  <div className="mb-4 flex flex-wrap gap-2">
    {items.map(i => <button key={i} className={`pill ${i === value ? 'pill-on' : ''}`} onClick={() => onPick(i)}>{i}</button>)}
  </div>
)
export const Empty = ({ text = 'Nothing here' }) => <p className="py-8 text-center text-slate-400">{text}</p>
const STAGE_COLOR: Record<string, string> = { Measured: 'bg-slate-100 text-slate-600', Cutting: 'bg-amber-100 text-amber-800', Stitching: 'bg-blue-100 text-blue-800', Trial: 'bg-purple-100 text-purple-800', Ready: 'bg-green-100 text-green-800', Delivered: 'bg-slate-100 text-slate-400' }
export const Stage = ({ s }: { s: string }) => <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STAGE_COLOR[s]}`}>{s}</span>
export const Stat = ({ label, value, red, sub, onClick }: { label: string; value: ReactNode; red?: boolean; sub?: ReactNode; onClick?: () => void }) => (
  <button disabled={!onClick} onClick={onClick} className={`card w-full text-left ${onClick ? 'hover:border-brand' : ''} ${red ? '!border-red-200 !bg-red-50' : ''}`}>
    <div className={`text-sm ${red ? 'text-red-700' : 'text-slate-500'}`}>{label}</div>
    <div className={`mt-1 text-xl font-bold md:text-2xl ${red ? 'text-red-700' : ''}`}>{value}</div>
    {sub && <div className="mt-1 text-sm text-slate-500">{sub}</div>}
  </button>
)
export const Row = ({ title, sub, right, onClick }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void }) => (
  <div role={onClick && 'button'} tabIndex={onClick && 0} onClick={onClick} onKeyDown={e => e.key === 'Enter' && onClick?.()}
    className={`flex items-center gap-3 border-b border-slate-100 py-3 last:border-0 ${onClick ? 'cursor-pointer hover:bg-slate-50' : ''}`}>
    <div className="min-w-0 flex-1"><div className="font-semibold break-words">{title}</div>{sub && <div className="text-sm break-words text-slate-500">{sub}</div>}</div>
    {right && <div className="shrink-0 text-right">{right}</div>}
  </div>
)
export const Amount = ({ n }: { n: number }) => <span className={`font-semibold ${n < 0 ? 'text-red-600' : 'text-green-700'}`}>{n < 0 ? '−' : '+'}{rs(Math.abs(n))}</span>

// ---- popup
export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) })
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 md:items-center" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 md:rounded-3xl">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">{title}</h2><button aria-label="Close" className="rounded-full p-2 hover:bg-slate-100" onClick={onClose}><X /></button></div>
        {children}
      </div>
    </div>
  )
}

// ---- forms: describe the fields, get a finished popup
export type Opt = { id: string; name: string }
export type Field = { name: string; label: string; type?: 'text' | 'tel' | 'amount' | 'date' | 'select' | 'multi' | 'photo' | 'money'; options?: Opt[]; value?: any; optional?: boolean }
export const opts = (a: string[]): Opt[] => a.map(x => ({ id: x, name: x }))
export const F = {
  amount: (value?: number, label = 'Amount (Rs)'): Field => ({ name: 'amount', label, type: 'amount', value }),
  money: (label = 'Which account?'): Field => ({ name: 'money', label, type: 'money', value: 'cash' }),
  date: (): Field => ({ name: 'date', label: 'Date', type: 'date', value: today() }),
  note: (): Field => ({ name: 'note', label: 'Note', optional: true }),
  garments: (value: string[] = []): Field => ({ name: 'garments', label: 'Garments', type: 'multi', options: opts(Object.keys(GARMENTS)), value }),
}
export function Form({ title, fields, save, onClose, button = 'Save' }: { title: string; fields: Field[]; save: (v: any) => void; onClose: () => void; button?: string }) {
  const [v, set] = useState<any>(() => Object.fromEntries(fields.map(f => [f.name, f.value ?? (f.type === 'select' ? f.options?.[0]?.id ?? '' : f.type === 'multi' ? [] : '')])))
  const put = (k: string, x: any) => set((o: any) => ({ ...o, [k]: x }))
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const out = { ...v }
    for (const f of fields) {
      if (f.type === 'amount') out[f.name] = Number(String(v[f.name]).replace(/,/g, '') || 0)
      if (f.type === 'multi' && !v[f.name].length) return void attempt(() => { throw Error(`Choose ${f.label.toLowerCase()}`) })
      if (f.type === 'amount' && (!Number.isFinite(out[f.name]) || out[f.name] < 0 || (!f.optional && !out[f.name]))) return void attempt(() => { throw Error(`Please enter a correct ${f.label.replace(' (Rs)', '').toLowerCase()}`) })
      if (typeof out[f.name] === 'string') out[f.name] = out[f.name].trim()
    }
    if (attempt(() => save(out))) onClose()
  }
  return (
    <Popup title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {fields.map(f => {
          const Wrap = f.type === 'multi' ? 'div' : 'label'
          const p = { className: 'input', value: v[f.name], required: !f.optional, 'aria-label': f.label, onChange: (e: any) => put(f.name, e.target.value) }
          return (
            <Wrap key={f.name} className="block">
              <span className="mb-1 block text-sm font-medium text-slate-600">{f.label}{f.optional && <span className="text-slate-400"> (optional)</span>}</span>
              {f.type === 'select' || f.type === 'money' ? <select {...p}>{(f.options || d.moneyAccounts()).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
                : f.type === 'multi' ? (
                  <span className="flex flex-wrap gap-2">{f.options!.map(o => {
                    const on = v[f.name].includes(o.id)
                    return <button type="button" key={o.id} aria-pressed={on} className={`pill ${on ? 'pill-on' : ''}`} onClick={() => put(f.name, on ? v[f.name].filter((x: string) => x !== o.id) : [...v[f.name], o.id])}>{o.name}</button>
                  })}</span>)
                : f.type === 'photo' ? <>
                  {v[f.name] && <img src={v[f.name]} alt="Reference" className="mb-2 max-h-40 rounded-xl" />}
                  <input type="file" aria-label={f.label} accept="image/*" className="input" onChange={e => e.target.files?.[0] && shrink(e.target.files[0]).then(x => put(f.name, x))} /></>
                : <input {...p} type={f.type === 'date' ? 'date' : f.type === 'tel' ? 'tel' : 'text'} inputMode={f.type === 'amount' ? 'decimal' : undefined} placeholder={f.type === 'amount' ? '0' : ''} />}
            </Wrap>
          )
        })}
        <button className="btn w-full text-lg">{button}</button>
      </form>
    </Popup>
  )
}
async function shrink(file: File) {
  const img = await createImageBitmap(file), k = Math.min(1, 800 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = img.width * k; c.height = img.height * k
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.7)
}

// ---- date filter + searchable list (used by every list in the app)
export function DateFilter({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Date filter" className="input !w-auto" value={value.name} onChange={e => onChange(range(e.target.value))}>
        {RANGES.map(r => <option key={r} value={r}>{r === 'All' ? 'All dates' : r}</option>)}
      </select>
      {value.name === 'Custom' && <>
        <input aria-label="From" type="date" className="input !w-auto" value={value.from} onChange={e => e.target.value && onChange({ ...value, from: e.target.value })} />
        <input aria-label="To" type="date" className="input !w-auto" value={value.to} onChange={e => e.target.value && onChange({ ...value, to: e.target.value })} />
      </>}
    </div>
  )
}
export function List<T>({ items, date, text, render, start = 'All', extra }: { items: T[]; date: (x: T) => string; text: (x: T) => string; render: (x: T) => ReactNode; start?: string; extra?: ReactNode }) {
  const [q, setQ] = useState(''), [r, setR] = useState(range(start)), [max, setMax] = useState(30)
  const found = items.filter(x => inRange(date(x), r) && text(x).toLowerCase().includes(q.toLowerCase().trim()))
  return (
    <div className="card">
      <div className="mb-2 flex flex-wrap gap-2">
        <div className="relative min-w-40 flex-1"><Search size={18} className="absolute top-4 left-3 text-slate-400" /><input aria-label="Search" className="input !pl-10" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
        <DateFilter value={r} onChange={setR} />{extra}
      </div>
      {found.slice(0, max).map(render)}
      {!found.length && <Empty />}
      {found.length > max && <button className="btn2 mt-3 w-full" onClick={() => setMax(max + 50)}>Show more ({found.length - max})</button>}
    </div>
  )
}
