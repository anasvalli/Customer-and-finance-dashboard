// Every report is built here once. The screen and the PDF both show the same result.
import { type Entry, KINDS, type Range, inRange, nice, rs, sum, today } from './model'
import * as d from './db'

export type Section = { head: string[]; rows: string[][]; foot?: string[] }
export type Report = { title: string; period: string; sections: Section[] }

export const period = (r: Range) => r.name === 'All' ? 'All dates' : r.from === r.to ? nice(r.from) : `${nice(r.from)} to ${nice(r.to)}`
const total = (es: Entry[], acc: string) => sum(es, e => sum(e.lines, l => l.acc === acc ? l.amt : 0))
const within = (r: Range) => d.live().filter(e => inRange(e.date, r))

export const REPORTS: Record<string, (r: Range) => Section[]> = {
  'Profit & Loss'(r) {
    const es = within(r)
    const inc = d.db.accounts.filter(a => a.type === 'income').map(a => [a.name, -total(es, a.id)] as const)
    const exp = d.db.accounts.filter(a => a.type === 'expense').map(a => [a.name, total(es, a.id)] as const).filter(x => x[1])
    const i = sum(inc, x => x[1]), e = sum(exp, x => x[1])
    const rows = (a: (readonly [string, number])[]) => a.map(x => [x[0], rs(x[1])])
    return [
      { head: ['Money earned', 'Amount'], rows: rows(inc), foot: ['Total earned', rs(i)] },
      { head: ['Expenses', 'Amount'], rows: rows(exp), foot: ['Total expenses', rs(e)] },
      { head: ['Result', ''], rows: [], foot: [i >= e ? 'Profit' : 'Loss', rs(i - e)] },
    ]
  },
  'Balance Sheet'(r) {
    const es = d.live().filter(e => e.date <= r.to)
    const accs = (t: string, sign: number) => d.db.accounts.filter(a => a.type === t).map(a => [a.name, sign * total(es, a.id)] as const)
    const assets = accs('asset', 1), liab = accs('liability', -1)
    const profit = -sum(d.db.accounts.filter(a => a.type === 'income' || a.type === 'expense'), a => total(es, a.id))
    const equity = [...accs('equity', -1), ['Profit kept in business', profit] as const]
    const sec = (head: string, a: (readonly [string, number])[], foot: string) =>
      ({ head: [head, 'Amount'], rows: a.map(x => [x[0], rs(x[1])]), foot: [foot, rs(sum(a, x => x[1]))] })
    return [
      sec('What the shop has', assets, 'Total'), sec('What the shop owes', liab, 'Total'), sec("Owner's share", equity, 'Total'),
      { head: ['Check', ''], rows: [], foot: ['Owes + owner share', rs(sum(liab, x => x[1]) + sum(equity, x => x[1]))] },
    ]
  },
  Expenses(r) {
    const es = within(r), rows = d.expenseCats().map(a => [a.name, total(es, a.id)] as const).filter(x => x[1]).sort((a, b) => b[1] - a[1])
    const all = sum(rows, x => x[1])
    return [{ head: ['Category', 'Share', 'Amount'], rows: rows.map(x => [x[0], Math.round(x[1] / all * 100) + '%', rs(x[1])]), foot: ['Total', '', rs(all)] }]
  },
  Cashbook(r) {
    const es = within(r).filter(e => e.lines.some(l => d.isMoney(l.acc)))
    const bal = (acc: string, until: (x: string) => boolean) => total(d.live().filter(e => until(e.date)), acc)
    return [
      {
        head: ['Account', 'Opening', 'In', 'Out', 'Closing'],
        rows: d.moneyAccounts().map(a => {
          const f = es.map(e => d.flow(e, a.id)), open = bal(a.id, x => x < r.from)
          const i = sum(f, x => Math.max(x, 0)), o = -sum(f, x => Math.min(x, 0))
          return [a.name, ...[open, i, o, open + i - o].map(rs)]
        }),
      },
      {
        head: ['Date', 'What', 'Account', 'In', 'Out'],
        rows: es.flatMap(e => e.lines.filter(l => d.isMoney(l.acc)).map(l =>
          [nice(e.date), describe(e), d.accName(l.acc), l.amt > 0 ? rs(l.amt) : '', l.amt < 0 ? rs(-l.amt) : ''])),
      },
    ]
  },
  'Pending Payments'(r) {
    const rows = d.db.orders.filter(o => !o.voided && inRange(o.date, r)).map(o => ({ o, b: d.orderBalance(o.id) })).filter(x => x.b > 0).sort((a, b) => b.b - a.b)
    return [{
      head: ['Customer', 'Order', 'Total', 'Paid', 'Pending'],
      rows: rows.map(({ o, b }) => [d.customerName(o.customerId), `#${o.no} ${o.garments.join(', ')}`, rs(o.total), rs(d.orderPaid(o.id)), rs(b)]),
      foot: ['Total', '', '', '', rs(sum(rows, x => x.b))],
    }]
  },
  Salaries(r) {
    const es = within(r).filter(e => e.kind === 'salary' && e.slip)
    return [
      {
        head: ['Date', 'Name', 'Salary', 'Advance cut', 'Paid'],
        rows: es.map(e => [nice(e.date), d.employeeName(e.employeeId), rs(e.slip!.gross), rs(e.slip!.deducted), rs(e.slip!.net)]),
        foot: ['Total', '', rs(sum(es, e => e.slip!.gross)), rs(sum(es, e => e.slip!.deducted)), rs(sum(es, e => e.slip!.net))],
      },
      {
        head: ['Staff (today)', 'Type', 'Advance left', 'We owe'],
        rows: d.db.employees.map(s => [s.name, s.type === 'monthly' ? 'Monthly' : 'Per piece', rs(d.staffAdvance(s.id)), rs(d.staffDue(s.id))]),
      },
    ]
  },
}
/** Plain words for one money record */
export function describe(e: Entry) {
  const cat = e.kind === 'expense' ? d.accName(e.lines[0].acc) : KINDS[e.kind]
  return [cat, d.who(e), e.note !== cat && e.note].filter(Boolean).join(' · ')
}

export async function downloadPdf(rep: Report) {
  const [{ jsPDF }, { default: table }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  doc.setFont('helvetica', 'bold').setFontSize(22).setTextColor('#6366f1').text('Yahya-G', 14, 20)
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor('#64748b').text('Bespoke Tailoring, Karachi', 14, 26)
  doc.setFontSize(14).setTextColor('#1e293b').text(rep.title, 196, 19, { align: 'right' })
  doc.setFontSize(10).setTextColor('#64748b').text(rep.period, 196, 26, { align: 'right' })
  let y = 34
  for (const s of rep.sections) {
    const right = Object.fromEntries(s.head.map((_, i) => [i, { halign: i && [...s.rows, s.foot || []].some(r => r[i]?.includes('Rs')) ? 'right' as const : 'left' as const }]))
    table(doc, {
      startY: y, head: [s.head], body: s.rows, foot: s.foot && [s.foot], theme: 'plain', showFoot: 'lastPage', columnStyles: right,
      styles: { fontSize: 9.5, cellPadding: 2.5, lineColor: '#e2e8f0', lineWidth: { bottom: 0.2 } },
      headStyles: { textColor: '#6366f1', fontStyle: 'bold' }, footStyles: { fontStyle: 'bold', textColor: '#1e293b' },
      didParseCell: c => { if (c.section !== 'body') c.cell.styles.halign = right[c.column.index].halign },
    })
    y = (doc as any).lastAutoTable.finalY + 8
  }
  doc.setFontSize(8).setTextColor('#94a3b8').text(`Printed ${nice(today())}`, 14, 290)
  doc.save(`Yahya-G ${rep.title} ${today()}.pdf`)
}
