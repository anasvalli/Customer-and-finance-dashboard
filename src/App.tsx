import { Bot, History, Home as HomeIcon, FileText, LogOut, Users, Wallet } from 'lucide-react'
import { getUser, setUser, useDb } from './db'
import { Toast, go, usePath } from './ui'
import Home from './pages/Home'
import Customers from './pages/Customers'
import Accounts from './pages/Accounts'
import Reports from './pages/Reports'
import Assistant from './pages/Assistant'
import Audit from './pages/Audit'

const TABS = [
  ['', 'Home', HomeIcon], ['customers', 'Customers', Users], ['accounts', 'Accounts', Wallet],
  ['reports', 'Reports', FileText], ['assistant', 'AI Assistant', Bot],
] as const

export default function App() {
  useDb()
  const path = usePath()
  if (!getUser()) return <Login />
  const Page = { customers: Customers, accounts: Accounts, reports: Reports, assistant: Assistant, audit: Audit }[path[0]] || Home
  return (
    <div className="md:pl-60">
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-60 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-4">
        <div className="mb-6 hidden px-3 pt-2 md:block"><Logo /></div>
        {TABS.map(([id, name, Icon]) => (
          <button key={id} onClick={() => go(id)} aria-current={path[0] === id ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-1 py-2 text-xs font-medium md:flex-none md:flex-row md:gap-3 md:rounded-xl md:px-3 md:py-3 md:text-base ${path[0] === id ? 'text-brand md:bg-indigo-50' : 'text-slate-500 hover:text-brand'}`}>
            <Icon size={22} /> {name}
          </button>
        ))}
      </nav>
      <div className="mx-auto max-w-5xl p-4 pb-28 md:p-8">
        <div className="mb-4 flex items-center justify-end gap-1 text-sm text-slate-500">
          <span className="mr-auto md:hidden"><Logo /></span>
          <button className="flex items-center gap-1 rounded-lg p-2 hover:bg-slate-100" onClick={() => go('audit')}><History size={18} /> History</button>
          <button className="flex items-center gap-1 rounded-lg p-2 hover:bg-slate-100" onClick={() => setUser('')}><LogOut size={18} /> {getUser()}</button>
        </div>
        <Page key={path.join('/')} path={path} />
      </div>
      <Toast />
    </div>
  )
}

const Logo = () => <span className="bg-gradient-to-r from-brand to-glow bg-clip-text text-xl font-extrabold text-transparent">Yahya-G</span>

function Login() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="card w-full max-w-sm !p-8 text-center">
        <Logo />
        <p className="mt-1 mb-8 text-slate-500">Shop Manager</p>
        <p className="mb-3 font-semibold">Who are you?</p>
        {['Owner', 'Dad'].map(n => <button key={n} className="btn mb-3 w-full text-lg" onClick={() => setUser(n)}>{n}</button>)}
        <p className="mt-3 text-xs text-slate-400">Demo version with sample data</p>
      </div>
    </div>
  )
}
