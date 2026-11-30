import { useEffect, useRef, useState } from 'react'
import { Check, Send, Sparkles } from 'lucide-react'
import { type Change, type Reply, ask } from '../ai'
import { moneyAccounts, transaction } from '../db'
import { attempt } from '../ui'

type Msg = { me?: string; reply?: Reply; source?: string; done?: 'saved' | 'cancelled' }
let kept: Msg[] = [] // chat stays while the app is open
const TRY = ['Ali Khan ka balance 5000 kar do aur aaj lunch 1500', 'Aslam ko 3000 advance diya', 'is mahine kitna kharcha hua?', 'Kaun se orders late hain?']

export default function Assistant(_: { path: string[] }) {
  const [msgs, set] = useState(kept), [text, setText] = useState(''), end = useRef<HTMLDivElement>(null)
  kept = msgs
  useEffect(() => { void end.current?.scrollIntoView({ block: 'end' }) }, [msgs])
  function send(s: string) {
    if (!s.trim()) return
    set([...msgs, { me: s }, { reply: ask(s), source: s }])
    setText('')
  }
  const finish = (i: number, done: Msg['done']) => msgs.map((x, j) => j === i ? { ...x, done } : x)
  return (
    <div className="pb-20">
      <h1 className="text-2xl font-bold">AI Assistant</h1>
      <p className="mb-4 text-sm text-slate-500">Type in Roman Urdu or English. Nothing is saved until you press Confirm. (Demo version: understands simple sentences.)</p>
      {!msgs.length && <div className="grid gap-3 md:grid-cols-2">{TRY.map(t => <button key={t} className="card flex items-center gap-3 text-left hover:border-brand" onClick={() => send(t)}><Sparkles size={18} className="shrink-0 text-glow" /> {t}</button>)}</div>}
      {msgs.map((m, i) => m.me
        ? <div key={i} className="my-3 ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-4 py-3 text-white">{m.me}</div>
        : <div key={i} className="card my-3 w-fit max-w-[95%] whitespace-pre-line md:max-w-[80%]">
          {m.reply!.text}
          {m.reply!.choices && !m.done && <div className="mt-3 grid gap-2">{m.reply!.choices.map(c => <button key={c.label} className="btn2" onClick={() => set([...finish(i, 'saved'), { me: c.label }, { reply: ask(m.source!, c.picks), source: m.source }])}>{c.label}</button>)}</div>}
          {m.reply!.changes && <Card changes={m.reply!.changes} done={m.done} onDone={x => set(finish(i, x))} />}
        </div>)}
      <div ref={end} className="h-4 scroll-mb-40" />
      <form onSubmit={e => { e.preventDefault(); send(text) }} className="fixed inset-x-0 bottom-16 z-20 border-t border-slate-200 bg-white p-3 md:bottom-0 md:left-60">
        <div className="mx-auto flex max-w-5xl gap-2"><input aria-label="Message" className="input" placeholder="Type here, e.g. lunch 1500" value={text} onChange={e => setText(e.target.value)} /><button aria-label="Send" className="btn"><Send size={20} /></button></div>
      </form>
    </div>
  )
}

function Card({ changes, done, onDone }: { changes: Change[]; done?: string; onDone: (d: 'saved' | 'cancelled') => void }) {
  const [money, setMoney] = useState(changes.map(c => c.money || ''))
  const confirm = () => { if (attempt(() => transaction(() => changes.forEach((c, i) => c.run(money[i]))))) onDone('saved') }
  return (
    <div className="mt-3 rounded-2xl border-2 border-indigo-100 bg-indigo-50/50 p-3">
      {changes.map((c, i) => <div key={i} className="mb-2 rounded-xl bg-white p-3">
        <div className="font-semibold">{c.text}</div>
        {c.money && <select aria-label="Account" disabled={!!done} className="input mt-2 !py-2" value={money[i]} onChange={e => setMoney(money.map((x, j) => j === i ? e.target.value : x))}>
          {moneyAccounts().map(a => <option key={a.id} value={a.id}>{c.canDiscount ? 'Payment received: ' : ''}{a.name}</option>)}
          {c.canDiscount && <option value="discount">Discount (no money received)</option>}
        </select>}
      </div>)}
      {done ? <div className={`flex items-center gap-2 font-semibold ${done === 'saved' ? 'text-green-700' : 'text-slate-400'}`}>{done === 'saved' ? <><Check size={18} /> Saved</> : 'Cancelled, nothing was saved'}</div>
        : <div className="grid grid-cols-2 gap-2"><button className="btn2" onClick={() => onDone('cancelled')}>Cancel</button><button className="btn" onClick={confirm}>Confirm</button></div>}
    </div>
  )
}
