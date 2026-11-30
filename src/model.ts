// Types, fixed lists and small helpers. No app state in this file.
export type Line = { acc: string; amt: number } // amt: + = debit, - = credit. Lines of an entry always add up to 0.
export type Kind = 'opening' | 'sale' | 'payment' | 'discount' | 'expense' | 'income' | 'capital' | 'advance' | 'salary' | 'piece' | 'purchase' | 'suppay' | 'draw' | 'transfer'
export type Entry = {
  id: string; date: string; at: string; by: string; kind: Kind; note: string; lines: Line[]
  orderId?: string; employeeId?: string; supplierId?: string; voided?: string
  slip?: { period: string; gross: number; deducted: number; net: number }
}
export type Account = { id: string; name: string; type: 'asset' | 'liability' | 'equity' | 'income' | 'expense'; money?: boolean }
export type Customer = { id: string; name: string; phone: string; notes: string; created: string }
export type Measurement = { id: string; customerId: string; garment: string; date: string; values: Record<string, string>; note: string }
export type Order = {
  id: string; no: number; customerId: string; garments: string[]; fabric: string; photo?: string
  date: string; trial: string; delivery: string; karigarId: string; stage: string; total: number; voided?: string
}
export type Employee = { id: string; name: string; phone: string; type: 'monthly' | 'piece'; rate: number; role: string }
export type Supplier = { id: string; name: string; phone: string; notes: string }
export type CashCheck = { id: string; date: string; counted: number; system: number; note: string; by: string }
export type Audit = { id: string; at: string; by: string; action: 'Added' | 'Changed' | 'Cancelled'; what: string; label: string; old?: string; new?: string }
export type DB = {
  accounts: Account[]; customers: Customer[]; measurements: Measurement[]; orders: Order[]; employees: Employee[]
  suppliers: Supplier[]; entries: Entry[]; checks: CashCheck[]; audit: Audit[]
}

export const STAGES = ['Measured', 'Cutting', 'Stitching', 'Trial', 'Ready', 'Delivered']
export const GARMENTS: Record<string, string[]> = {
  Suit: ['Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve', 'Coat Length', 'Neck', 'Trouser Waist', 'Trouser Length', 'Thigh', 'Bottom'],
  Sherwani: ['Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve', 'Length', 'Neck', 'Armhole'],
  'Prince Coat': ['Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve', 'Length', 'Neck'],
  Kameez: ['Chest', 'Waist', 'Shoulder', 'Sleeve', 'Length', 'Neck', 'Ghera'],
  Shalwar: ['Waist', 'Hip', 'Length', 'Paincha', 'Asan'],
  Waistcoat: ['Chest', 'Waist', 'Shoulder', 'Length', 'Neck'],
}
export const KINDS: Record<Kind, string> = {
  opening: 'Starting balance', sale: 'Order booked', payment: 'Customer payment', discount: 'Discount', expense: 'Expense',
  income: 'Other money in', capital: 'Owner put money in', advance: 'Staff advance', salary: 'Salary paid', piece: 'Piece work',
  purchase: 'Purchase on credit', suppay: 'Supplier payment', draw: 'Taken home', transfer: 'Moved between accounts',
}
const acc = (id: string, name: string, type: Account['type'], money?: boolean): Account => ({ id, name, type, money })
export const ACCOUNTS: Account[] = [
  acc('cash', 'Cash', 'asset', true), acc('bank', 'Bank', 'asset', true),
  acc('jazzcash', 'JazzCash', 'asset', true), acc('easypaisa', 'Easypaisa', 'asset', true),
  acc('recv', 'Customers owe us', 'asset'), acc('adv', 'Staff advances', 'asset'),
  acc('sup', 'Owed to suppliers', 'liability'), acc('staff', 'Owed to staff', 'liability'),
  acc('capital', 'Owner money put in', 'equity'), acc('draw', 'Taken home by owner', 'equity'),
  acc('sales', 'Orders booked', 'income'), acc('other', 'Other income', 'income'),
  acc('disc', 'Discounts given', 'expense'), acc('wages', 'Salaries & Wages', 'expense'),
  ...['Staff Lunch', 'Chai', 'Fabric/Material', 'Rent', 'Electricity', 'Gas', 'Transport', 'Repairs', 'Misc']
    .map(n => acc('x-' + n.split(/[ /]/)[0].toLowerCase(), n, 'expense')),
]
// Every rupee that moves is one call to this: money goes TO one account FROM another.
export const move = (to: string, from: string, amt: number): Line[] => [{ acc: to, amt }, { acc: from, amt: -amt }]

export const uid = () => Math.random().toString(36).slice(2, 10)
export const rs = (n: number) => (n < 0 ? '-' : '') + 'Rs ' + Math.abs(Math.round(n)).toLocaleString('en-US')
export const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((t, x) => t + f(x), 0)

// Dates are plain 'YYYY-MM-DD' text in local time
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(new Date())
export const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d) }
export const nice = (s: string) => s ? new Date(s + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'
export const weekStart = (s: string) => addDays(s, -((new Date(s + 'T12:00').getDay() + 1) % 7)) // weeks run Saturday to Friday

export type Range = { name: string; from: string; to: string }
export const RANGES = ['Today', 'This Week', 'This Month', 'Last 30 Days', 'This Year', 'All', 'Custom']
export function range(name: string): Range {
  const t = today(), w = weekStart(t)
  if (name === 'Today') return { name, from: t, to: t }
  if (name === 'This Week') return { name, from: w, to: addDays(w, 6) }
  if (name === 'This Month') return { name, from: t.slice(0, 8) + '01', to: iso(new Date(+t.slice(0, 4), +t.slice(5, 7), 0)) }
  if (name === 'This Year') return { name, from: t.slice(0, 4) + '-01-01', to: t.slice(0, 4) + '-12-31' }
  if (name === 'Custom' || name === 'Last 30 Days') return { name, from: addDays(t, -30), to: t }
  return { name, from: '2000-01-01', to: '2099-12-31' }
}
export const inRange = (d: string, r: Range) => d >= r.from && d <= r.to
