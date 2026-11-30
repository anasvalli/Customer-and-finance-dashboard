// PROTOTYPE assistant: simple word matching that runs offline (Roman Urdu + English).
// The real version replaces ask() with a Claude edge function that returns this same Reply shape.
// It never saves anything. It only returns proposed changes; the Confirm button runs them.
import { addDays, nice, range, rs, sum, today, weekStart, inRange } from './model'
import * as d from './db'

export type Change = { text: string; money?: string; canDiscount?: boolean; run: (money: string) => void }
export type Reply = { text: string; changes?: Change[]; choices?: { label: string; picks: Record<string, string> }[] }
type Person = { id: string; name: string; phone: string }

const CATS: [RegExp, string][] = [
  [/\b(lunch|khana|luch|launch)\b/, 'x-staff'], [/\b(chai|chay|tea)\b/, 'x-chai'], [/\b(rent|kiraya|kiraye)\b/, 'x-rent'],
  [/\b(bijli|electricity|electric|light)\b/, 'x-electricity'], [/\bgas\b/, 'x-gas'], [/\b(petrol|rickshaw|transport|bike|delivery charges)\b/, 'x-transport'],
  [/\b(repair|repairs|repairing|marammat)\b/, 'x-repairs'], [/\b(fabric|kapra|kapda|material|button|buttons|dhaga)\b/, 'x-fabric'],
]
const STAGE_WORDS: [RegExp, string][] = [
  [/\b(deliver|delivered|delivery ho|de diya)\b/, 'Delivered'], [/\b(ready|tayar|tayyar)\b/, 'Ready'], [/\btrial\b/, 'Trial'],
  [/\b(stitching|silai|stiching)\b/, 'Stitching'], [/\b(cutting|katai)\b/, 'Cutting'], [/\bmeasured\b/, 'Measured'],
]
const QUESTION = /kitn|kitt?na|\b(kya|kaun|kon|kis|how|what|who|which|batao|bata|dikhao|show|list)\b|\?/
const NO_NAME = /^(aaj|ka|ki|ke|ko|ne|se|kar|karo|kardo|do|diya|diye|dia|balance|advance|order|cash|bank|paid|from|the|for|and|aur|rupay|rupees|khana|total)$/

function amount(s: string) {
  const m = s.replace(/#\s*\d+|\border\s+(no\.?\s*)?\d{4}\b/g, ' ').match(/(\d[\d,]*(?:\.\d+)?)\s*(k|hazar|hazaar|thousand|lakh|lac)?\b/)
  if (!m) return 0
  return Math.round(+m[1].replace(/,/g, '') * (!m[2] ? 1 : /^la/.test(m[2]) ? 100000 : 1000))
}
function near(a: string, b: string): number { // 1 = same, 0.9 = one typo, 0 = different
  if (a === b) return 1
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return 0
  let i = 0, j = 0, miss = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue }
    if (++miss > 1) return 0
    if (a.length >= b.length) i++
    if (b.length >= a.length) j++
  }
  return miss + (a.length - i) + (b.length - j) <= 1 ? 0.9 : 0
}
function find<T extends Person>(list: T[], s: string): T[] {
  const words = s.replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !NO_NAME.test(w))
  const scored = list.map(p => ({ p, score: sum(p.name.toLowerCase().split(/[ -]/), n => Math.max(0, ...words.map(w => near(w, n)))) }))
  const best = Math.max(0, ...scored.map(x => x.score))
  return best ? scored.filter(x => x.score === best).map(x => x.p) : []
}
const day = (s: string) => /\b(kal|yesterday)\b/.test(s) ? addDays(today(), -1) : today()
const money = (s: string) => /jazz/.test(s) ? 'jazzcash' : /easy\s?pais/.test(s) ? 'easypaisa' : /\b(bank|online|transfer)\b/.test(s) ? 'bank' : 'cash'

class Ask extends Error { constructor(public reply: Reply) { super() } }

export function ask(message: string, picks: Record<string, string> = {}): Reply {
  if (/[؀-ۿ]/.test(message)) return { text: 'Urdu writing will work with the full AI version. In this demo please type in Roman Urdu or English.' }
  const texts: string[] = [], changes: Change[] = []
  try {
    const parts = message.toLowerCase().split(/\s+(?:aur|and|phir|then|or)\s+|,(?!\d)|[\n;&+]|\.(?=\s)/).map(x => x.trim()).filter(Boolean)
    for (const s of parts) {
      const r = one(s, picks)
      if (typeof r === 'string') texts.push(r); else changes.push(r)
    }
  } catch (e) { if (e instanceof Ask) return e.reply; throw e }
  if (changes.length) texts.push('Please check and confirm:')
  return { text: texts.join('\n') || 'Please type a message.', changes: changes.length ? changes : undefined }

  /** Exactly one person, or ask which one */
  function only<T extends Person>(list: T[], s: string, kind: string): T | undefined {
    const m = find(list, s)
    if (m.length < 2) return m[0]
    const chosen = m.find(p => p.id === picks[s + kind])
    if (chosen) return chosen
    throw new Ask({
      text: `I found ${m.length} people with this name. Which one?`,
      choices: m.map(p => ({ label: `${p.name} (${p.phone})`, picks: { ...picks, [s + kind]: p.id } })),
    })
  }

  function one(s: string, _p: Record<string, string>): string | Change {
    const { customers, employees, suppliers } = d.db
    const amt = amount(s), date = day(s), m = money(s)
    const when = date === today() ? 'today' : nice(date)

    if (QUESTION.test(s)) return answer(s)

    // ---- order stage: "Bilal ka order ready kar do", "order 1050 delivered"
    const stage = STAGE_WORDS.find(([r]) => r.test(s))?.[1]
    if (stage && !(amt && !/order|#/.test(s))) {
      const no = s.match(/(?:#|order\s+(?:no\.?\s*)?)\s*(\d{4})/)?.[1]
      let list = d.openOrders()
      if (no) list = list.filter(o => o.no === +no)
      else {
        const c = only(customers, s, 'c')
        if (!c) return 'Whose order? Please write the customer name or order number.'
        list = list.filter(o => o.customerId === c.id)
      }
      const o = list.length > 1 ? list.find(x => x.id === picks[s + 'o']) : list[0]
      if (list.length > 1 && !o) throw new Ask({ text: 'Which order?', choices: list.map(x => ({ label: `#${x.no} ${x.garments.join(', ')} (${x.stage})`, picks: { ...picks, [s + 'o']: x.id } })) })
      if (!o) return 'I could not find an open order for that.'
      return { text: `${d.customerName(o.customerId)}, order #${o.no}: ${o.stage} → ${stage}`, run: () => d.editOrder(o.id, { stage }) }
    }

    if (!amt && !/\bbalance\b.*\b(zero|clear|khatam)\b/.test(s)) return /^(salam|assalam|hello|hi|hey)/.test(s) ? 'Walaikum assalam! Tell me what to write down, or ask me anything about the shop.' : `I did not understand "${s}". Try: "lunch 1500" or "Ali Khan ne 5000 diye".`

    // ---- set a customer's balance
    if (/\b(balance|balence|blance|baqi|baki|bakaya)\b/.test(s)) {
      const c = only(customers, s, 'c')
      if (!c) return 'Which customer? I could not find that name.'
      const now = d.customerBalance(c.id)
      if (amt >= now) return `${c.name}'s balance is ${rs(now)}. I can only lower it. To raise it, change the order total.`
      return {
        text: `${c.name}: balance ${rs(now)} → ${rs(amt)} (${rs(now - amt)} less)`, money: m, canDiscount: true,
        run: x => { if (d.customerBalance(c.id) !== now) throw Error('The balance changed. Please ask again.'); d.payCustomer(c.id, x, now - amt, { date, note: 'From assistant' }) },
      }
    }
    // ---- money taken home
    if (/\b(ghar|withdraw|withdrawal|taken home|home)\b/.test(s)) return { text: `Taken home: ${rs(amt)}, ${when}`, money: m, run: x => d.addWithdrawal(x, amt, { date }) }

    // ---- suppliers
    const sup = find(suppliers, s)
    if (sup.length && Math.max(...sup.map(p => p.name.toLowerCase().split(/[ -]/).filter(w => s.includes(w)).length)) && !/\b(fabric|kapra|button|buttons)\b/.test(s) || /\b(udhaar|udhar|supplier)\b/.test(s)) {
      const p = only(suppliers, s, 's')
      if (!p) return 'Which supplier? I could not find that name.'
      if (/\b(udhaar|udhar|credit|liya|bought|purchase)\b/.test(s)) return { text: `Bought on credit from ${p.name}: ${rs(amt)}, ${when}`, run: () => d.addPurchase(p.id, 'x-fabric', amt, { date }) }
      if (amt > d.supplierDue(p.id)) return `We only owe ${p.name} ${rs(d.supplierDue(p.id))}.`
      return { text: `Paid to ${p.name}: ${rs(amt)}, ${when}`, money: m, run: x => d.paySupplier(p.id, x, amt, { date }) }
    }
    // ---- expenses
    const cat = CATS.find(([r]) => r.test(s))?.[1]
    if (cat) return expense(cat)

    // ---- staff advance or customer payment
    const fromCustomer = /\bne\b|\b(received|recieved|mila|mile|aaye|aaya|jama|from)\b|\bpaid\b(?!\s+to)/.test(s)
    const adv = /\b(advance|advence|advanc|peshgi)\b/.test(s)
    if (fromCustomer) {
      const c = only(customers, s, 'c')
      if (c) {
        const now = d.customerBalance(c.id)
        if (amt > now) return `${c.name} only owes ${rs(now)}, so I cannot add ${rs(amt)}.`
        return { text: `Payment from ${c.name}: ${rs(amt)}, ${when} (balance ${rs(now)} → ${rs(now - amt)})`, money: m, run: x => d.payCustomer(c.id, x, amt, { date, note: 'From assistant' }) }
      }
    }
    if (adv || /\b(ko|gave|give|to)\b/.test(s)) {
      const e = only(employees, s, 'e')
      if (e) return { text: `Advance to ${e.name}: ${rs(amt)}, ${when}`, money: m, run: x => d.addAdvance(e.id, x, amt, { date, note: 'Peshgi' }) }
      if (adv) return 'Which staff member? I could not find that name.'
    }
    if (/\b(money in|aaya|aaye|income|alteration)\b/.test(s)) return { text: `Money in: ${rs(amt)}, ${when}`, money: m, run: x => d.addIncome('other', x, amt, { date, note: s }) }
    const c = only(customers, s, 'c') // "Ali Khan 5000"
    if (c) {
      const now = d.customerBalance(c.id)
      if (amt > now) return `${c.name} only owes ${rs(now)}, so I cannot add ${rs(amt)}.`
      return { text: `Payment from ${c.name}: ${rs(amt)}, ${when} (balance ${rs(now)} → ${rs(now - amt)})`, money: m, run: x => d.payCustomer(c.id, x, amt, { date, note: 'From assistant' }) }
    }
    if (/\b(kharcha|kharch|expense|spent|money out)\b/.test(s)) return expense('x-misc')
    return `I did not understand "${s}". Try: "lunch 1500" or "Ali Khan ne 5000 diye".`

    function expense(id: string): Change {
      return { text: `Expense: ${d.accName(id)}, ${rs(amt)}, ${when}`, money: m, run: x => d.addExpense(id, x, amt, { date, note: 'From assistant' }) }
    }
  }

  function answer(s: string): string {
    const r = /aaj|today/.test(s) ? range('Today') : /haft|week/.test(s) ? range('This Week') : /sal\b|saal|year/.test(s) ? range('This Year') : range('This Month')
    const label = r.name.toLowerCase(), es = d.live().filter(e => inRange(e.date, r))
    const spent = (id: string) => sum(es, e => sum(e.lines, l => l.acc === id ? l.amt : 0))
    const pending = () => d.db.customers.map(c => ({ c, b: d.customerBalance(c.id) })).filter(x => x.b > 0).sort((a, b) => b.b - a.b)

    if (/late|der\b|deri/.test(s)) {
      const l = d.openOrders().filter(o => o.delivery < today())
      return l.length ? `${l.length} late orders:\n` + l.map(o => `• #${o.no} ${d.customerName(o.customerId)}, due ${nice(o.delivery)} (${o.stage})`).join('\n') : 'No late orders.'
    }
    if (/supplier/.test(s)) return 'We owe suppliers ' + rs(sum(d.db.suppliers, p => d.supplierDue(p.id))) + ':\n' + d.db.suppliers.map(p => `• ${p.name}: ${rs(d.supplierDue(p.id))}`).join('\n')
    if (/profit|munafa|faida/.test(s)) {
      const inc = -(spent('sales') + spent('other')), out = sum(d.db.accounts.filter(a => a.type === 'expense'), a => spent(a.id))
      return `Profit ${label}: ${rs(inc - out)} (income ${rs(inc)}, expenses ${rs(out)}).`
    }
    if (/khar[cs]h|spen[dt]|expense/.test(s)) {
      const rows = d.expenseCats().map(a => ({ n: a.name, v: spent(a.id) })).filter(x => x.v).sort((a, b) => b.v - a.v)
      return `Spent ${label}: ${rs(sum(rows, x => x.v))}\n` + rows.slice(0, 5).map(x => `• ${x.n}: ${rs(x.v)}`).join('\n')
    }
    const cat = CATS.find(([x]) => x.test(s))?.[1]
    if (cat) return `${d.accName(cat)} ${label}: ${rs(spent(cat))}`
    if (/order|deliver/.test(s) && /haft|week|due/.test(s)) {
      const w = weekStart(today()), l = d.openOrders().filter(o => o.delivery >= w && o.delivery <= addDays(w, 6))
      return `${l.length} orders due this week:\n` + l.map(o => `• #${o.no} ${d.customerName(o.customerId)}, ${nice(o.delivery)} (${o.stage})`).join('\n')
    }
    if (/advance|peshgi/.test(s)) {
      const e = only(d.db.employees, s, 'e')
      return e ? `${e.name} has ${rs(d.staffAdvance(e.id))} advance.` : 'Staff advances:\n' + d.db.employees.filter(x => d.staffAdvance(x.id)).map(x => `• ${x.name}: ${rs(d.staffAdvance(x.id))}`).join('\n')
    }
    const c = only(d.db.customers, s, 'c')
    if (c) {
      const os = d.ordersOf(c.id)
      return `${c.name} owes ${rs(d.customerBalance(c.id))}.\n` + os.map(o => `• #${o.no} ${o.garments.join(', ')}: ${o.stage}, balance ${rs(d.orderBalance(o.id))}`).join('\n')
    }
    if (/pending|baqi|baki|balance|udhaar|owe|lena/.test(s) && !/cash|bank/.test(s)) {
      const p = pending()
      return `Customers owe us ${rs(sum(p, x => x.b))}. Biggest:\n` + p.slice(0, 5).map(x => `• ${x.c.name}: ${rs(x.b)}`).join('\n')
    }
    if (/cash|bank|paisa|paise|money|balance/.test(s)) return d.moneyAccounts().map(a => `• ${a.name}: ${rs(d.balance(a.id))}`).join('\n')
    return 'I can answer about spending, profit, pending payments, late orders, cash, suppliers and any customer.'
  }
}
