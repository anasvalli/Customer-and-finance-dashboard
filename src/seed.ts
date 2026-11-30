// Demo data: a realistic Karachi shop, always built around today's date.
import { ACCOUNTS, type DB, type Entry, GARMENTS, KINDS, type Kind, type Line, STAGES, addDays, iso, move, rs, sum, today, weekStart } from './model'

export function makeSeed(): DB {
  let s = 7, n = 0
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
  const int = (a: number, b: number) => Math.floor(a + rnd() * (b - a + 1))
  const pick = <T,>(a: T[]) => a[int(0, a.length - 1)]
  const id = (p: string) => p + ++n
  const t = today(), start = addDays(t, -90)
  const db: DB = { accounts: structuredClone(ACCOUNTS), customers: [], measurements: [], orders: [], employees: [], suppliers: [], entries: [], checks: [], audit: [] }
  const post = (date: string, kind: Kind, lines: Line[], x: Partial<Entry> = {}) => {
    if (date <= t) db.entries.push({ id: id('e'), date, at: date + 'T07:00:00.000Z', by: rnd() < 0.7 ? 'Owner' : 'Dad', kind, note: '', lines, ...x })
  }
  const anyMoney = () => pick(['cash', 'cash', 'cash', 'bank', 'bank', 'jazzcash', 'easypaisa'])
  const phone = () => `03${int(0, 4)}${int(0, 9)}-${int(1000000, 9999999)}`

  post(start, 'opening', move('cash', 'capital', 250000))
  post(start, 'opening', move('bank', 'capital', 600000))
  post(start, 'opening', move('jazzcash', 'capital', 30000))
  post(start, 'opening', move('easypaisa', 'capital', 20000))

  // ---- staff and suppliers
  const staff: [string, 'monthly' | 'piece', number, string][] = [
    ['Aslam Ansari', 'monthly', 55000, 'Master cutter'], ['Yousuf Memon', 'monthly', 42000, 'Shop manager'],
    ['Waqas Ahmed', 'monthly', 35000, 'Salesman'], ['Nadeem Masih', 'monthly', 30000, 'Helper'],
    ['Ustad Rafiq', 'piece', 6000, 'Sherwani karigar'], ['Shahid Karigar', 'piece', 4500, 'Suit karigar'],
    ['Ghulam Nabi', 'piece', 4000, 'Coat karigar'], ['Iqbal Hussain', 'piece', 1200, 'Kameez karigar'],
  ]
  db.employees = staff.map(([name, type, rate, role]) => ({ id: id('s'), name, type, rate, role, phone: phone() }))
  db.suppliers = [['Gul Fabrics', 'Suiting and lawn'], ['Jama Cloth Traders', 'Wool and jamawar'], ['Bolton Market Buttons', 'Buttons, zips, thread'], ['Al-Noor Lining House', 'Lining and fusing']]
    .map(([name, notes]) => ({ id: id('p'), name, notes, phone: phone() }))

  // ---- customers and measurements
  const names = ['Ali Khan', 'Ali Raza', 'Ahmed Siddiqui', 'Bilal Sheikh', 'Usman Ghani', 'Hamza Malik', 'Omar Farooqui', 'Hassan Mirza', 'Hussain Shah', 'Zain Abbasi',
    'Fahad Rizvi', 'Saad Qureshi', 'Kamran Yousufzai', 'Imran Baig', 'Faisal Motiwala', 'Danish Ahmed', 'Taha Memon', 'Rizwan Dar', 'Shahzaib Lodhi', 'Salman Butt',
    'Junaid Khan', 'Asad Zaidi', 'Moiz Dadabhoy', 'Haris Jamil', 'Adnan Siddiq', 'Yasir Kazmi', 'Nabeel Zafar', 'Waleed Chaudhry', 'Talha Younus', 'Sarmad Khosa',
    'Arsalan Naseer', 'Shoaib Anwar', 'Farhan Saleem', 'Mohsin Abbas', 'Kashif Nisar', 'Tariq Javed', 'Babar Hayat', 'Rehan Tufail', 'Owais Paracha', 'Zubair Tabani']
  const base: Record<string, number> = { Chest: 40, Waist: 34, Hip: 40, Shoulder: 18, Sleeve: 24, 'Coat Length': 30, Length: 40, Neck: 15, 'Trouser Waist': 34, 'Trouser Length': 40, Thigh: 24, Bottom: 15, Armhole: 19, Ghera: 24, Paincha: 8, Asan: 14 }
  names.forEach((name, i) => {
    const c = { id: id('c'), name, phone: phone(), notes: pick(['', '', 'Likes slim fit', 'Wedding customer', 'Old customer of Abba', 'Call before trial', 'Prefers JazzCash', 'Loose fitting']), created: addDays(start, -int(0, 500)) }
    db.customers.push(c)
    const fit = int(-2, 4)
    const take = (garment: string, date: string) => db.measurements.push({ id: id('m'), customerId: c.id, garment, date, note: '',
      values: Object.fromEntries(GARMENTS[garment].map(f => [f, String(base[f] + (base[f] > 20 ? fit : 0) + int(0, 2) / 2)])) })
    const g = i % 3 ? ['Suit', 'Kameez', 'Shalwar'] : ['Sherwani', 'Suit', 'Prince Coat']
    g.forEach(x => take(x, addDays(t, -int(30, 88))))
    if (i % 2 || !i) take(g[0], addDays(t, -int(200, 400))) // older measurement kept as history
  })

  // ---- orders, payments and karigar work
  const price: Record<string, () => number> = { Suit: () => int(25, 60) * 1000, Sherwani: () => int(45, 150) * 1000, 'Prince Coat': () => int(25, 55) * 1000, Kameez: () => int(8, 16) * 500, Shalwar: () => int(3, 5) * 500, Waistcoat: () => int(8, 15) * 1000 }
  const piece: Record<string, [number, number]> = { Suit: [5, 4500], Sherwani: [4, 6000], 'Prince Coat': [6, 4000], Kameez: [7, 1200], Shalwar: [7, 600], Waistcoat: [6, 1500] }
  const sets = [['Suit'], ['Suit'], ['Sherwani'], ['Prince Coat'], ['Kameez', 'Shalwar'], ['Suit', 'Waistcoat'], ['Sherwani', 'Shalwar'], ['Kameez', 'Shalwar', 'Waistcoat']]
  const fabrics = ['Navy tropical wool', 'Black Italian wool', 'Off-white jamawar', 'Charcoal pinstripe', 'Maroon velvet', 'White wash n wear', 'Golden raw silk', 'Grey tweed', 'Cream boski']
  for (let i = 0; i < 60; i++) {
    const demo = i === 48 // Ali Khan: 45,000 suit with 15,000 left, used in the AI demo
    const date = addDays(t, demo ? -20 : -88 + Math.floor(i * 88 / 60))
    const garments = demo ? ['Suit'] : pick(sets), total = demo ? 45000 : sum(garments, g => price[g]())
    const late = [40, 43, 45, 47].includes(i)
    const delivery = late ? addDays(t, -int(1, 4)) : addDays(date, demo ? 22 : int(14, 24))
    const progress = (Date.parse(t) - Date.parse(date)) / (Date.parse(delivery) - Date.parse(date))
    const stage = demo ? 'Ready' : late ? pick(['Stitching', 'Trial', 'Ready']) : progress > 1 ? 'Delivered' : STAGES[Math.min(4, Math.floor(progress * 5))]
    const customer = demo ? db.customers[0] : i < 39 ? db.customers[i + 1] : db.customers[int(2, 39)]
    const [k] = piece[garments[0]]
    const o = { id: id('o'), no: 1001 + i, customerId: customer.id, garments, fabric: pick(fabrics), date, trial: addDays(delivery, -5), delivery, karigarId: db.employees[k].id, stage, total }
    db.orders.push(o)
    post(date, 'sale', move('recv', 'sales', total), { orderId: o.id })
    const pay = (d: string, amt: number, note: string) => amt > 0 && post(d, 'payment', move(anyMoney(), 'recv', amt), { orderId: o.id, note })
    const adv = demo ? 20000 : Math.round(total * pick([0.3, 0.4, 0.5]) / 500) * 500
    pay(date, adv, 'Advance')
    const second = demo ? 10000 : Math.round(total * 0.2 / 500) * 500
    if (progress > 0.7) pay(addDays(date, 10), second, 'Second payment')
    if (stage === 'Delivered') pay(delivery, total - adv - second - (i % 6 === 0 ? Math.round(total * 0.15 / 500) * 500 : 0), 'On delivery')
    if (stage !== 'Measured' && stage !== 'Cutting') for (const g of garments) {
      const [e, rate] = piece[g], d = addDays(date, 8)
      post(d > t ? t : d, 'piece', move('wages', 'staff', rate), { employeeId: db.employees[e].id, note: `${g}, order #${o.no}` })
    }
  }

  // ---- daily life: lunch, chai and other spending
  const spend = (d: string, cat: string, lo: number, hi: number, note = '', money = 'cash') => post(d, 'expense', move(cat, money, int(lo / 50, hi / 50) * 50), { note })
  for (let d = start; d <= t; d = addDays(d, 1)) {
    const day = new Date(d + 'T12:00').getDay(), dom = +d.slice(8)
    if (dom === 5) post(d, 'expense', move('x-rent', 'bank', 120000), { note: 'Shop rent' })
    if (dom === 12) spend(d, 'x-electricity', 32000, 48000, 'K-Electric bill', 'bank')
    if (dom === 14) spend(d, 'x-gas', 4000, 7000, 'SSGC bill', 'bank')
    if (day === 0) continue // closed on Sunday
    spend(d, 'x-staff', 1200, 1900, 'Lunch'); spend(d, 'x-chai', 400, 700, 'Chai')
    if (rnd() < 0.3) spend(d, 'x-transport', 300, 1500, pick(['Rickshaw', 'Petrol', 'Delivery rider']))
    if (rnd() < 0.08) spend(d, 'x-repairs', 1500, 6000, pick(['Machine repair', 'AC service', 'Iron repair']))
    if (rnd() < 0.15) spend(d, 'x-misc', 200, 1500, pick(['Stationery', 'Cleaning', 'Packing bags']))
    if (day === 6 && rnd() < 0.7) post(d, 'draw', move('draw', pick(['cash', 'bank']), int(4, 9) * 5000), { note: 'Home' })
    if (rnd() < 0.06) post(d, 'income', move('cash', 'other', int(2, 8) * 500), { note: 'Alteration' })
  }

  // ---- supplier purchases and payments
  db.suppliers.forEach((p, i) => {
    let owed = 0
    for (let k = 0; k < 4; k++) {
      const d = addDays(t, -80 + k * 22 + i * 2), amt = int(i === 2 ? 8 : 20, i === 2 ? 20 : 60) * 1000
      post(d, 'purchase', move('x-fabric', 'sup', amt), { supplierId: p.id, note: p.notes }); owed += amt
      if (k < 3) { const part = Math.round(owed * 0.7 / 1000) * 1000; post(addDays(d, 12), 'suppay', move('sup', 'bank', part), { supplierId: p.id }); owed -= part }
    }
  })

  // ---- salaries (advance is taken off automatically)
  db.employees.forEach((e, i) => {
    let adv = 0, last = addDays(start, -1)
    const give = (d: string, amt: number) => { if (d >= start && d <= t) { post(d, 'advance', move('adv', 'cash', amt), { employeeId: e.id, note: 'Peshgi' }); adv += amt } }
    const pay = (d: string, period: string, gross: number, acc: string, money: string) => {
      const deducted = Math.min(adv, gross), net = gross - deducted; adv -= deducted
      post(d, 'salary', [{ acc, amt: gross }, { acc: money, amt: -net }, { acc: 'adv', amt: -deducted }].filter(l => l.amt), { employeeId: e.id, slip: { period, gross, deducted, net } })
    }
    if (e.type === 'monthly') for (let m = 0; m < 5; m++) {
      const first = iso(new Date(+start.slice(0, 4), +start.slice(5, 7) + m, 1)); if (first >= t) break
      if (i < 3) give(addDays(first, -10), int(2, 6) * 1000)
      pay(first, addDays(first, -1).slice(0, 7), e.rate, 'wages', 'bank')
    } else for (let d = addDays(weekStart(start), 13); d < addDays(t, -6); d = addDays(d, 14)) {
      if (i < 6) give(addDays(d, -4), 3000)
      const gross = sum(db.entries.filter(x => x.kind === 'piece' && x.employeeId === e.id && x.date > last && x.date <= d), x => x.lines[0].amt)
      if (gross) pay(d, d.slice(0, 7), gross, 'staff', 'cash')
      last = d
    }
    if (i === 0) give(addDays(t, -4), 5000)
    if (i === 5) give(addDays(t, -3), 4000)
  })

  // keep the cash drawer realistic: move spare cash to the bank, or bring some back
  const byDate = (a: Entry, b: Entry) => a.date.localeCompare(b.date)
  let cash = 0, bank = 0
  for (const e of [...db.entries].sort(byDate)) {
    for (const l of e.lines) { if (l.acc === 'cash') cash += l.amt; if (l.acc === 'bank') bank += l.amt }
    const amt = cash > 400000 ? 250000 : cash < 60000 && bank > 150000 ? -80000 : 0
    if (amt) { post(e.date, 'transfer', amt > 0 ? move('bank', 'cash', amt) : move('cash', 'bank', -amt)); cash -= amt; bank += amt }
  }
  db.entries.sort(byDate)

  for (let k = 5; k >= 1; k--) {
    const date = addDays(t, -k), system = sum(db.entries.filter(e => e.date <= date), e => sum(e.lines, l => l.acc === 'cash' ? l.amt : 0))
    db.checks.push({ id: id('k'), date, system, counted: system - (k === 3 ? 200 : 0), note: k === 3 ? 'Chai not written' : '', by: 'Owner' })
  }
  db.audit = db.entries.slice(-120).reverse().map(e => ({ id: id('a'), at: e.at, by: e.by, action: 'Added' as const, what: 'Money', label: `${KINDS[e.kind]} ${rs(sum(e.lines, l => Math.max(l.amt, 0)))} ${e.note}`, new: JSON.stringify(e) }))
  return db
}
