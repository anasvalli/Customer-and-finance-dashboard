import { useEffect, useRef, useState } from 'react'
import { Check, Send, Sparkles } from 'lucide-react'
import { type Change, type Reply, ask } from '../ai'
import { moneyAccounts, transaction } from '../db'
import { attempt } from '../ui'

type Msg = { me?: string; reply?: Reply; source?: string; done?: 'saved' | 'cancelled' }
let kept: Msg[] = [] // chat stays while the app is open
const TRY = ['Ali Khan ka balance 5000 kar do aur aaj lunch 1500', 'Aslam ko 3000 advance diya', 'Is mahine kitna kharcha hua?', 'Kaun se orders late hain?']

export default function Assistant(_: { path: string[] }) {
  const [msgs, set] = useState(kept), [text, setText] = useState(''), end = useRef<HTMLDivElement>(null)
  kept = msgs
  useEffect(() => { if (msgs.length) void end.current?.scrollIntoView({ block: 'end' }) }, [msgs])
  function send(s: string) {
    if (!s.trim()) return
    set([...msgs, { me: s }, { reply: ask(s), source: s }])
    setText('')
  }
  const finish = (i: number, done: Msg['done']) => msgs.map((x, j) => j === i ? { ...x, done } : x)
  return (
    <div className="pb-44 md:pb-24">
      {!msgs.length && <div className="mx-auto max-w-xl pt-4 text-center">
        <span className="relative mx-auto mb-6 grid size-24 place-items-center"><span className="absolute inset-0 animate-pulse rounded-full bg-gradient-to-br from-brand to-glow opacity-40 blur-xl" /><span className="relative grid size-20 place-items-center rounded-full bg-gradient-to-br from-brand to-glow text-white shadow-glow"><Sparkles size={34} /></span></span>
        <h1 className="text-3xl font-bold">Just tell me</h1>
        <p className="mx-auto mt-2 mb-8 max-w-sm text-slate-500">Roman Urdu or English. Nothing is saved until you press Confirm.</p>
        <div className="grid gap-2">{TRY.map(t => <button key={t} className="card p-4! text-left transition hover:border-indigo-200" onClick={() => send(t)}>{t}</button>)}</div>
        <p className="mt-4 text-sm text-slate-400">Demo version: understands simple sentences</p>
      </div>}
      {msgs.map((m, i) => m.me
        ? <div key={i} className="my-3 ml-auto w-fit max-w-[85%] animate-rise rounded-3xl rounded-br-lg bg-brand px-5 py-3 text-white">{m.me}</div>
        : <div key={i} className="card my-3 w-fit max-w-full animate-rise rounded-bl-lg! whitespace-pre-line md:max-w-[85%]">
          {m.reply!.text}
          {m.reply!.choices && !m.done && <div className="mt-4 grid gap-2">{m.reply!.choices.map(c => <button key={c.label} className="btn2" onClick={() => set([...finish(i, 'saved'), { me: c.label }, { reply: ask(m.source!, c.picks), source: m.source }])}>{c.label}</button>)}</div>}
          {m.reply!.changes && <Card changes={m.reply!.changes} done={m.done} onDone={x => set(finish(i, x))} />}
        </div>)}
      <div ref={end} className="h-2 scroll-mb-44 md:scroll-mb-28" />
      <form onSubmit={e => { e.preventDefault(); send(text) }} className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-20 p-3 md:bottom-4 md:left-64 md:px-10">
        <div className="mx-auto flex max-w-3xl gap-2 rounded-full border border-slate-100 bg-white p-2 shadow-lg"><input aria-label="Message" className="min-w-0 flex-1 bg-transparent px-4 outline-none" placeholder="Type here…" value={text} onChange={e => setText(e.target.value)} /><button aria-label="Send" className="btn size-12 rounded-full! p-0!"><Send size={20} /></button></div>
      </form>
    </div>
  )
}

function Card({ changes, done, onDone }: { changes: Change[]; done?: string; onDone: (d: 'saved' | 'cancelled') => void }) {
  const [money, setMoney] = useState(changes.map(c => c.money || ''))
  const confirm = () => { if (attempt(() => transaction(() => changes.forEach((c, i) => c.run(money[i]))))) onDone('saved') }
  return (
    <div className="mt-4">
      {changes.map((c, i) => <div key={i} className="mb-2 rounded-2xl bg-slate-50 p-4">
        <div className="font-semibold">{c.text}</div>
        {c.money && <select aria-label="Account" disabled={!!done} className="input mt-3 bg-white!" value={money[i]} onChange={e => setMoney(money.map((x, j) => j === i ? e.target.value : x))}>
          {moneyAccounts().map(a => <option key={a.id} value={a.id}>{c.canDiscount ? 'Payment received: ' : ''}{a.name}</option>)}
          {c.canDiscount && <option value="discount">Discount (no money received)</option>}
        </select>}
      </div>)}
      {done ? <div className={`mt-3 flex items-center gap-2 font-semibold ${done === 'saved' ? 'text-emerald-600' : 'text-slate-400'}`}>{done === 'saved' ? <><Check size={18} /> Saved</> : 'Cancelled, nothing was saved'}</div>
        : <div className="mt-3 grid grid-cols-2 gap-2"><button className="btn2" onClick={() => onDone('cancelled')}>Cancel</button><button className="btn" onClick={confirm}>Confirm</button></div>}
    </div>
  )
}
