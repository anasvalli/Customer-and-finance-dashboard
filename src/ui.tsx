// Shared building blocks: navigation, popups, forms and searchable lists.
import { type ReactNode, useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Bus, Check, ChevronDown, ChevronRight, Coffee, Flame, Home, type LucideIcon, Package, Scissors, Search, Shapes, SlidersHorizontal, Users, Utensils, Wrench, X, Zap } from 'lucide-react'
import { GARMENTS, RANGES, type Range, inRange, range, rs, today } from './model'
import * as d from './db'

// ---- navigation: #/customers/c1 -> ['customers', 'c1']
export const go = (path: string) => { location.hash = '/' + path }
export function usePath() {
  const hash = useSyncExternalStore(cb => { addEventListener('hashchange', cb); return () => removeEventListener('hashchange', cb) }, () => location.hash)
  return hash.replace(/^#\//, '').split('/')
}

// ---- short message on screen
let show: (m: { text: string; bad?: boolean }) => void = () => {}
/** Run an action, then say it worked or say in plain words why not */
export function attempt(fn: () => void, ok = 'Saved') {
  try { fn(); show({ text: ok }); return true } catch (e) { show({ text: (e as Error).message, bad: true }); return false }
}
export function Toast() {
  const [m, set] = useState<{ text: string; bad?: boolean } | null>(null)
  show = set
  useEffect(() => { if (m) { const t = setTimeout(() => set(null), m.bad ? 5000 : 1800); return () => clearTimeout(t) } }, [m])
  return m && <div role="status" className={`fixed inset-x-4 top-4 z-50 mx-auto flex w-fit max-w-sm animate-rise items-center gap-2 rounded-full px-5 py-3 font-medium text-white shadow-lg ${m.bad ? 'bg-red-600' : 'bg-ink'}`}>{!m.bad && <Check size={18} className="text-emerald-400" />}{m.text}</div>
}

// ---- layout pieces
export function Head({ title, hint, back, children }: { title: string; hint?: string; back?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      {back !== undefined && <button aria-label="Back" className="round" onClick={() => go(back)}><ArrowLeft size={20} /></button>}
      <div className="mr-auto min-w-0"><h1 className="text-2xl font-bold break-words md:text-3xl">{title}</h1>{hint && <p className="text-slate-500">{hint}</p>}</div>
      {children}
    </div>
  )
}
/** One choice out of a few */
export const Seg = ({ items, value, onPick }: { items: string[]; value: string; onPick: (s: string) => void }) => (
  <div className="-mx-4 mb-4 overflow-x-auto px-4 md:mx-0 md:px-0 [scrollbar-width:none]">
    <div className="flex w-max min-w-full gap-1 rounded-2xl bg-slate-200/60 p-1 md:min-w-0">
      {items.map(i => <button key={i} aria-pressed={i === value} className={`min-h-10 flex-1 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition ${i === value ? 'bg-white text-brand shadow-soft' : 'text-slate-500'}`} onClick={() => onPick(i)}>{i}</button>)}
    </div>
  </div>
)
export const Empty = ({ text = 'Nothing here yet' }) => <p className="py-10 text-center text-slate-400">{text}</p>
const STAGE_COLOR: Record<string, string> = { Measured: 'bg-slate-100 text-slate-600', Cutting: 'bg-amber-50 text-amber-800', Stitching: 'bg-sky-50 text-sky-800', Trial: 'bg-purple-50 text-purple-800', Ready: 'bg-emerald-50 text-emerald-800', Delivered: 'bg-slate-100 text-slate-500' }
export const Stage = ({ s }: { s: string }) => <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STAGE_COLOR[s]}`}>{s}</span>
export const Stat = ({ label, value, red, sub }: { label: string; value: ReactNode; red?: boolean; sub?: ReactNode }) => (
  <div className="card"><div className="text-sm text-slate-500">{label}</div><div className={`num mt-1 text-xl font-bold md:text-2xl ${red ? 'text-red-600' : ''}`}>{value}</div>{sub && <div className="mt-1 text-sm text-slate-500">{sub}</div>}</div>
)
/** The dark main card: one big number per screen */
export function Hero({ label, value, children, onClick }: { label: string; value: ReactNode; children?: ReactNode; onClick?: () => void }) {
  return (
    <div role={onClick && 'button'} tabIndex={onClick && 0} onClick={onClick} onKeyDown={e => e.key === 'Enter' && onClick?.()} className={`night mb-5 rounded-[28px] p-6 pb-9 shadow-lg ${onClick ? 'cursor-pointer' : ''}`}>
      <div className="text-sm text-indigo-200">{label}</div>
      <div className="num mt-1 text-4xl font-bold md:text-5xl">{value}</div>
      {children && <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-indigo-100">{children}</div>}
      <div className="tape absolute inset-x-0 bottom-0 rotate-180 text-white/30" />
    </div>
  )
}
/** Round icon buttons, used for the main actions of a screen */
export const Actions = ({ items }: { items: { name: string; icon: LucideIcon; on: () => void; off?: boolean }[] }) => (
  <div className="mb-6 flex justify-around gap-2 md:justify-start md:gap-8">
    {items.map(({ name, icon: Icon, on, off }, i) => (
      <button key={name} disabled={off} onClick={on} className="group flex w-20 flex-col items-center gap-2 text-center text-sm font-medium text-slate-600 disabled:opacity-35">
        <span className={`grid size-15 place-items-center rounded-full transition group-hover:scale-105 group-active:scale-95 ${i ? 'bg-white text-brand shadow-soft' : 'bg-brand text-white shadow-glow'}`}><Icon size={24} /></span>{name}
      </button>
    ))}
  </div>
)
export const Avatar = ({ name }: { name: string }) => <span className="icon rounded-full! text-sm font-bold" aria-hidden>{name.split(' ').slice(0, 2).map(x => x[0]).join('')}</span>
export const Row = ({ title, sub, right, onClick, left }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; left?: ReactNode }) => (
  <div role={onClick && 'button'} tabIndex={onClick && 0} onClick={onClick} onKeyDown={e => e.key === 'Enter' && onClick?.()}
    className={`-mx-2 flex items-center gap-3 rounded-2xl px-2 py-3 transition ${onClick ? 'cursor-pointer hover:bg-slate-50' : ''}`}>
    {left}
    <div className="min-w-0 flex-1"><div className="font-semibold break-words">{title}</div>{sub && <div className="text-sm break-words text-slate-500">{sub}</div>}</div>
    {right && <div className="num shrink-0 text-right">{right}</div>}
    {onClick && <ChevronRight size={18} className="shrink-0 text-slate-300" />}
  </div>
)
/** Big menu option: icon, name, plain explanation */
export const Tile = ({ icon: Icon, name, sub, value, onClick }: { icon: LucideIcon; name: string; sub: string; value?: string; onClick: () => void }) => (
  <button onClick={onClick} className="card group flex w-full items-center gap-4 text-left transition hover:-translate-y-0.5 hover:border-indigo-200">
    <span className="icon size-13! transition group-hover:bg-brand group-hover:text-white"><Icon size={24} /></span>
    <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{name}</span><span className="block text-sm text-slate-500">{sub}</span>{value && <span className="num mt-1 block font-semibold text-brand">{value}</span>}</span>
    <ChevronRight className="shrink-0 text-slate-300" />
  </button>
)
export const Amount = ({ n }: { n: number }) => <span className={`font-semibold ${n < 0 ? 'text-slate-800' : 'text-emerald-600'}`}>{n < 0 ? '−' : '+'}{rs(Math.abs(n))}</span>
const CAT_ICON: Record<string, LucideIcon> = { wages: Users, 'x-staff': Utensils, 'x-chai': Coffee, 'x-fabric': Scissors, 'x-rent': Home, 'x-electricity': Zap, 'x-gas': Flame, 'x-transport': Bus, 'x-repairs': Wrench, 'x-misc': Package }
export const catIcon = (id: string) => CAT_ICON[id] || Shapes
export function EntryIcon({ n, cat }: { n: number; cat?: string }) {
  const Icon = cat ? catIcon(cat) : n < 0 ? ArrowUpRight : ArrowDownLeft
  return <span className={`icon ${n > 0 ? 'bg-emerald-50! text-emerald-600!' : 'bg-slate-100! text-slate-500!'}`}><Icon size={20} /></span>
}

// ---- popup
export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) })
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = '' } }, [])
  return createPortal(
    <div className="fixed inset-0 z-40 flex animate-fade items-end justify-center bg-ink/50 backdrop-blur-sm md:items-center md:p-6" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className="max-h-[92dvh] w-full max-w-md animate-sheet overflow-y-auto rounded-t-[28px] bg-white p-6 md:rounded-[28px]">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold">{title}</h2><button aria-label="Close" className="grid size-10 place-items-center rounded-full bg-slate-100 text-slate-500" onClick={onClose}><X size={18} /></button></div>
        {children}
      </div>
    </div>, document.body)
}

// ---- forms: describe the fields, get a finished popup. Long forms are split in steps.
export type Opt = { id: string; name: string; sub?: string }
export type Field = { name: string; label: string; type?: 'text' | 'tel' | 'amount' | 'date' | 'chips' | 'multi' | 'pick' | 'photo'; options?: Opt[]; value?: any; optional?: boolean; more?: boolean; step?: number; icons?: boolean; big?: boolean; zero?: boolean; half?: boolean }
export const F = {
  amount: (value?: number, label = 'How much?'): Field => ({ name: 'amount', label, type: 'amount', value, big: true }),
  money: (label = 'Into which account?', name = 'money', value = 'cash'): Field => ({ name, label, type: 'chips', options: d.moneyAccounts(), value }),
  date: (): Field => ({ name: 'date', label: 'Date', type: 'date', value: today(), more: true }),
  note: (): Field => ({ name: 'note', label: 'Note', optional: true, more: true }),
  garments: (value: string[] = []): Field => ({ name: 'garments', label: 'What are we making?', type: 'multi', options: Object.keys(GARMENTS).map(x => ({ id: x, name: x })), value }),
}
const comma = (x: any) => { const [a, b] = String(x ?? '').replace(/[^\d.]/g, '').split('.'); return a.replace(/\B(?=(\d{3})+$)/g, ',') + (b === undefined ? '' : '.' + b.slice(0, 2)) }

export function Form({ title, fields, save, onClose, button = 'Save' }: { title: string; fields: Field[]; save: (v: any) => void; onClose: () => void; button?: string }) {
  const [v, set] = useState<any>(() => Object.fromEntries(fields.map(f => [f.name, f.type === 'amount' ? comma(f.value) : f.value ?? (f.type === 'chips' ? f.options?.[0]?.id ?? '' : f.type === 'multi' ? [] : '')])))
  const [step, setStep] = useState(0), [more, setMore] = useState(false)
  const steps = Math.max(0, ...fields.map(f => f.step || 0)) + 1
  const put = (k: string, x: any) => set((o: any) => ({ ...o, [k]: x }))
  function problem(list: Field[]) {
    for (const f of list) {
      const x = v[f.name], n = Number(String(x).replace(/,/g, ''))
      if (f.type === 'amount' ? !Number.isFinite(n) || (!f.optional && (f.zero ? !x : n <= 0)) : !f.optional && (Array.isArray(x) ? !x.length : !String(x).trim()))
        return f.type === 'amount' ? 'Please enter an amount' : f.type === 'multi' || f.type === 'pick' ? 'Please choose one first' : `Please fill in: ${f.label}`
    }
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const last = step === steps - 1, bad = problem(last ? fields : fields.filter(f => (f.step || 0) === step))
    if (bad) return void attempt(() => { throw Error(bad) })
    if (!last) return setStep(step + 1)
    const out = { ...v }
    for (const f of fields) out[f.name] = f.type === 'amount' ? Number(v[f.name].replace(/,/g, '') || 0) : typeof v[f.name] === 'string' ? v[f.name].trim() : v[f.name]
    if (attempt(() => save(out))) onClose()
  }
  const now = fields.filter(f => (f.step || 0) === step), extra = now.filter(f => f.more)
  return (
    <Popup title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {steps > 1 && <div className="mb-5 flex gap-1.5" aria-label={`Step ${step + 1} of ${steps}`}>{[...Array(steps)].map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-slate-200'}`} />)}</div>}
        <div className="grid grid-cols-2 gap-x-3 gap-y-5">
          {now.filter(f => !f.more || more).map(f => <FieldBox key={f.name} f={f} value={v[f.name]} put={x => put(f.name, x)} />)}
        </div>
        {extra.length > 0 && !more && <button type="button" className="mt-4 flex items-center gap-1 py-2 text-sm font-medium text-slate-500" onClick={() => setMore(true)}><ChevronDown size={16} /> {extra.map(f => f.label).join(', ')}</button>}
        <div className="mt-6 flex gap-3">
          {step > 0 && <button type="button" className="btn2" onClick={() => setStep(step - 1)}>Back</button>}
          <button className="btn flex-1 text-lg">{step < steps - 1 ? 'Next' : button}</button>
        </div>
      </form>
    </Popup>
  )
}
function FieldBox({ f, value, put }: { f: Field; value: any; put: (x: any) => void }) {
  const label = <span className="mb-2 block text-sm font-medium text-slate-500">{f.label}{f.optional && !f.half && <span className="text-slate-400"> (optional)</span>}</span>
  const p = { className: 'input', value, 'aria-label': f.label, onChange: (e: any) => put(f.type === 'amount' ? comma(e.target.value) : e.target.value) }
  if (f.type === 'chips' || f.type === 'multi') {
    const on = (id: string) => f.type === 'multi' ? value.includes(id) : value === id
    const tap = (id: string) => put(f.type !== 'multi' ? id : on(id) ? value.filter((x: string) => x !== id) : [...value, id])
    return <div className="col-span-2" role="group" aria-label={f.label}>{label}<div className="flex flex-wrap gap-2">{f.options!.map(o => {
      const Icon = f.icons && catIcon(o.id)
      return <button type="button" key={o.id} aria-pressed={on(o.id)} className={`chip ${on(o.id) ? 'chip-on' : ''}`} onClick={() => tap(o.id)}>{Icon && <Icon size={16} />}{o.name}</button>
    })}</div></div>
  }
  if (f.type === 'pick') return <div className="col-span-2"><Picker f={f} value={value} put={put} /></div>
  if (f.type === 'amount' && f.big) return (
    <label className="col-span-2 block text-center">
      <span className="block text-sm font-medium text-slate-500">{f.label}</span>
      <span className="num flex items-center justify-center gap-2 border-b-2 border-slate-100 py-2 text-5xl font-bold focus-within:border-brand"><span className="text-2xl text-slate-400">Rs</span><input {...p} autoFocus={matchMedia('(pointer: fine)').matches} inputMode="decimal" placeholder="0" style={{ width: Math.max(1, value.length) + 0.5 + 'ch' }} className="max-w-full bg-transparent outline-none placeholder:text-slate-300" /></span>
    </label>
  )
  return (
    <label className={`block ${f.half ? '' : 'col-span-2'}`}>
      {label}
      {f.type === 'photo' ? <>
        {value && <img src={value} alt="Reference" className="mb-2 max-h-40 rounded-2xl" />}
        <input type="file" aria-label={f.label} accept="image/*" className="input" onChange={e => e.target.files?.[0] && shrink(e.target.files[0]).then(put, () => attempt(() => { throw Error('This photo could not be opened') }))} /></>
        : <input {...p} type={f.type === 'date' ? 'date' : f.type === 'tel' ? 'tel' : 'text'} inputMode={f.type === 'amount' ? 'decimal' : undefined} placeholder={f.type === 'amount' ? 'Rs 0' : ''} />}
    </label>
  )
}
/** Choose a person by typing part of the name */
function Picker({ f, value, put }: { f: Field; value: string; put: (x: string) => void }) {
  const [q, setQ] = useState(''), picked = f.options!.find(o => o.id === value)
  if (picked) return <div className="flex items-center gap-3 rounded-2xl bg-indigo-50 p-3"><Avatar name={picked.name} /><div className="flex-1"><div className="font-semibold">{picked.name}</div><div className="text-sm text-slate-500">{picked.sub}</div></div><button type="button" className="px-2 py-2 text-sm font-semibold text-brand" onClick={() => put('')}>Change</button></div>
  const found = f.options!.filter(o => `${o.name} ${o.sub}`.toLowerCase().includes(q.toLowerCase().trim()))
  return <>
    <div className="relative"><Search size={18} className="absolute top-[15px] left-4 text-slate-400" /><input aria-label={f.label} className="input pl-11!" placeholder={f.label} value={q} onChange={e => setQ(e.target.value)} /></div>
    <div className="mt-2 h-60 overflow-y-auto px-2">{found.map(o => <Row key={o.id} left={<Avatar name={o.name} />} title={o.name} sub={o.sub} onClick={() => put(o.id)} />)}{!found.length && <Empty text="No one found" />}</div>
  </>
}
async function shrink(file: File) {
  const img = await createImageBitmap(file), k = Math.min(1, 800 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = img.width * k; c.height = img.height * k
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.7)
}

// ---- date filter + searchable list (used by every list in the app)
export function DateFilter({ value, onChange, line }: { line?: boolean; value: Range; onChange: (r: Range) => void }) {
  return (
    <div className={line ? '-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0' : 'flex flex-wrap gap-2'}>
      {(line ? ['Last 30 Days', ...RANGES.filter(r => r !== 'Last 30 Days')] : RANGES).map(r => <button key={r} aria-pressed={r === value.name} className={`chip min-h-10! ${r === value.name ? 'chip-on' : ''}`} onClick={() => onChange(range(r))}>{r === 'All' ? 'All dates' : r === 'Custom' ? 'Choose dates' : r}</button>)}
      {value.name === 'Custom' && <div className={`flex gap-2 ${line ? 'shrink-0' : 'w-full'}`}>
        <input aria-label="From" type="date" className="input min-w-0" value={value.from} onChange={e => e.target.value && onChange({ ...value, from: e.target.value })} />
        <input aria-label="To" type="date" className="input min-w-0" value={value.to} onChange={e => e.target.value && onChange({ ...value, to: e.target.value })} />
      </div>}
    </div>
  )
}
export function List<T>({ items, date, text, render, placeholder = 'Search' }: { items: T[]; date: (x: T) => string; text: (x: T) => string; render: (x: T) => ReactNode; placeholder?: string }) {
  const [q, setQ] = useState(''), [r, setR] = useState(range('All')), [max, setMax] = useState(15), [open, setOpen] = useState(false)
  const found = items.filter(x => inRange(date(x), r) && text(x).toLowerCase().includes(q.toLowerCase().trim()))
  return (
    <>
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1"><Search size={18} className="absolute top-[15px] left-4 text-slate-400" /><input aria-label="Search" className="input border-white! bg-white! pl-11! shadow-soft focus:border-brand!" placeholder={placeholder} value={q} onChange={e => setQ(e.target.value)} /></div>
        <button aria-label="Choose dates" aria-expanded={open} className={`round size-12! rounded-2xl! ${r.name !== 'All' ? 'bg-brand! text-white!' : ''}`} onClick={() => setOpen(!open)}><SlidersHorizontal size={18} /></button>
      </div>
      {open && <div className="card mb-3 animate-rise p-4!"><DateFilter value={r} onChange={setR} /></div>}
      <div className="card py-2!">
        {found.slice(0, max).map(render)}
        {!found.length && <Empty text={q || r.name !== 'All' ? 'Nothing found' : undefined} />}
        {found.length > max && <button className="w-full py-4 text-sm font-semibold text-brand" onClick={() => setMax(max + 30)}>Show more</button>}
      </div>
    </>
  )
}
