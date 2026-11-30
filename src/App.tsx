import { useState } from 'react'
import { BarChart3, HelpCircle, History, Home as HomeIcon, LogOut, MousePointerClick, Plus, ShieldCheck, Sparkles, Users, Wallet } from 'lucide-react'
import { getUser, setUser, useDb } from './db'
import { Popup, Toast, go, usePath } from './ui'
import { AddMenu } from './forms'
import Home from './pages/Home'
import Customers from './pages/Customers'
import Accounts from './pages/Accounts'
import Reports from './pages/Reports'
import Assistant from './pages/Assistant'
import Audit from './pages/Audit'

const TABS = [
  ['', 'Home', HomeIcon], ['customers', 'Customers', Users], ['accounts', 'Accounts', Wallet],
  ['reports', 'Reports', BarChart3], ['assistant', 'AI Assistant', Sparkles],
] as const
const seen = { get: () => localStorage.getItem('yg-guide') === '1', set: () => localStorage.setItem('yg-guide', '1') }

export default function App() {
  useDb()
  const path = usePath(), [add, setAdd] = useState(false), [menu, setMenu] = useState(false), [guide, setGuide] = useState(!seen.get())
  if (!getUser()) return <Login />
  const Page = { customers: Customers, accounts: Accounts, reports: Reports, assistant: Assistant, audit: Audit }[path[0]] || Home
  const chat = path[0] === 'assistant'
  const item = (name: string, Icon: typeof Plus, on: () => void) => <button className="flex w-full items-center gap-4 rounded-2xl p-3 text-left font-semibold hover:bg-slate-50" onClick={() => { setMenu(false); on() }}><span className="icon"><Icon size={20} /></span>{name}</button>
  return (
    <div className="md:pl-64">
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-100 bg-white/90 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        {TABS.map(([id, name, Icon]) => <button key={id} onClick={() => go(id)} aria-current={path[0] === id ? 'page' : undefined} className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${path[0] === id ? 'text-brand' : 'text-slate-400'}`}><span className={`grid h-7 w-12 place-items-center rounded-full ${path[0] === id ? 'bg-indigo-50' : ''}`}><Icon size={21} /></span>{name}</button>)}
      </nav>
      <aside className="night fixed inset-y-0 left-0 hidden w-64 flex-col gap-1 p-5 md:flex">
        <div className="mt-2 mb-8 px-2"><Logo /></div>
        <button className="btn mb-5 w-full" onClick={() => setAdd(true)}><Plus size={20} /> Add</button>
        {TABS.map(([id, name, Icon]) => <button key={id} onClick={() => go(id)} aria-current={path[0] === id ? 'page' : undefined} className={`flex items-center gap-3 rounded-2xl px-4 py-3 font-medium transition ${path[0] === id ? 'bg-white/15 text-white' : 'text-indigo-200/80 hover:bg-white/5 hover:text-white'}`}><Icon size={20} /> {name}</button>)}
        <div className="tape absolute inset-x-0 bottom-0 rotate-180 text-white/25" />
      </aside>
      <main className={`mx-auto max-w-4xl px-4 md:p-10 ${chat ? '' : 'pb-28 md:pb-16'}`}>
        <div className="sticky top-0 z-20 -mx-4 mb-3 flex items-center gap-2 bg-[#f3f2fb]/85 px-4 py-3 backdrop-blur-xl md:fixed md:top-8 md:right-8 md:mx-0 md:mb-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          <span className="mr-auto md:hidden"><Logo dark /></span>
          <button className="btn min-h-11! rounded-full! py-2! md:hidden" onClick={() => setAdd(true)}><Plus size={20} /> Add</button>
          <button aria-label="Menu" className="grid size-11 place-items-center rounded-full bg-ink font-bold text-white" onClick={() => setMenu(true)}>{getUser()[0]}</button>
        </div>
        <div key={path.join('/')} className={chat ? '' : 'animate-rise'}><Page path={path} /></div>
      </main>
      {add && <AddMenu onClose={() => setAdd(false)} />}
      {menu && <Popup title={getUser()} onClose={() => setMenu(false)}>{item('History of changes', History, () => go('audit'))}{item('How to use the app', HelpCircle, () => setGuide(true))}{item('Switch user', LogOut, () => setUser(''))}</Popup>}
      {guide && <Guide onClose={() => { seen.set(); setGuide(false) }} />}
      <Toast />
    </div>
  )
}

const Logo = ({ dark }: { dark?: boolean }) => (
  <span className="inline-flex items-center gap-3"><span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-brand to-glow font-bold text-white shadow-glow">YG</span><span className={`text-lg font-semibold tracking-tight ${dark ? 'text-ink' : 'text-white'}`}>Yahya-G</span></span>
)

function Login() {
  return (
    <div className="night grid min-h-dvh place-items-center p-6">
      <div className="pointer-events-none absolute -top-40 right-0 size-96 animate-drift rounded-full bg-brand/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 size-96 animate-drift rounded-full bg-glow/30 blur-3xl" />
      <div className="relative w-full max-w-sm animate-rise text-center">
        <span className="mx-auto mb-6 grid size-20 place-items-center rounded-[26px] bg-gradient-to-br from-brand to-glow text-3xl font-bold shadow-glow">YG</span>
        <h1 className="text-5xl font-bold">Yahya-G</h1>
        <p className="mt-3 mb-12 text-indigo-200">Your whole shop, in one place.</p>
        <p className="mb-4 text-indigo-100">Who is using the app?</p>
        {['Owner', 'Dad'].map(n => <button key={n} className="mb-3 w-full rounded-2xl border border-white/15 bg-white/10 py-4 text-lg font-semibold backdrop-blur transition hover:bg-white hover:text-ink" onClick={() => setUser(n)}>{n}</button>)}
        <p className="mt-6 text-sm text-indigo-300">Demo with sample data</p>
      </div>
      <div className="tape absolute inset-x-0 bottom-0 rotate-180 text-white/30" />
    </div>
  )
}

const SLIDES = [
  [HomeIcon, 'Home shows your day', 'Your cash, late orders and who owes you. Tap anything to see more.'],
  [Plus, 'Press Add for everything', 'A payment, an order, lunch, an advance. One button, then it asks you simple questions.'],
  [MousePointerClick, 'Tap to open', 'Tap any customer, order or payment to open it. Made a mistake? Open it and press Cancel.'],
  [Sparkles, 'Or just type it', 'In AI Assistant write "aaj lunch 1500". It shows you the change first and saves only when you press Confirm.'],
  [ShieldCheck, 'Nothing gets lost', 'Every change stays in History, with who did it and when.'],
] as const
function Guide({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0), [Icon, title, text] = SLIDES[i], last = i === SLIDES.length - 1
  return <Popup title="How it works" onClose={onClose}>
    <div key={i} className="animate-rise text-center"><span className="mx-auto mb-5 grid size-20 place-items-center rounded-full bg-indigo-50 text-brand"><Icon size={34} /></span><h3 className="text-xl font-bold">{title}</h3><p className="mx-auto mt-2 min-h-18 max-w-xs text-slate-500">{text}</p></div>
    <div className="my-5 flex justify-center gap-2">{SLIDES.map((_, k) => <span key={k} className={`h-2 rounded-full transition-all ${k === i ? 'w-6 bg-brand' : 'w-2 bg-slate-200'}`} />)}</div>
    <div className="flex gap-3">{!last && <button className="btn2" onClick={onClose}>Skip</button>}<button className="btn flex-1" onClick={() => last ? onClose() : setI(i + 1)}>{last ? 'Start' : 'Next'}</button></div>
  </Popup>
}
