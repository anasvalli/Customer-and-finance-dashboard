// Run the app first (npm run preview), then: node test/ui.mjs [screenshot folder]
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const out = process.argv[2] || 'test-shots', url = 'http://localhost:4173'
const b = await chromium.launch({ channel: 'msedge' }), errors = []
for (const [name, w, h] of [['phone', 375, 812], ['laptop', 1280, 800]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true })).newPage()
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => errors.push(name + ' ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(name + ' ' + m.text()))
  const btn = n => p.getByRole('button', { name: n, exact: true }), dlg = p.getByRole('dialog'), box = l => dlg.getByLabel(l, { exact: true })
  const save = async (n = 'Save') => { await dlg.getByRole('button', { name: n, exact: true }).click(); await dlg.waitFor({ state: 'detached' }) }
  const shot = async n => {
    await p.waitForTimeout(150)
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert(wide <= 0, `${name} ${n} scrolls sideways by ${wide}`)
    await p.screenshot({ path: `${out}/${name}-${n}.png` })
  }
  const to = h => p.goto(url + '/#/' + h)
  await p.goto(url); await shot('login'); await btn('Owner').click(); await shot('home')
  // expense
  await btn('Money Out').click(); await box('Amount (Rs)').fill('0'); await dlg.getByRole('button', { name: 'Save' }).click(); await p.getByText('Please enter a correct').waitFor()
  await box('Amount (Rs)').fill('1,500'); await shot('form'); await save()
  // customer -> measurement -> order -> payment -> stage
  await to('customers'); await shot('customers'); await btn('New Customer').click(); await box('Name').fill('Test Customer'); await box('Phone').fill('0300-1234567'); await save()
  await btn('New Measurement').click(); await btn('Kameez').click(); await box('Chest').fill('41'); await save(); await p.getByText('41').waitFor()
  await btn('New Order').click(); await btn('Suit').click(); await box('Total price (Rs)').fill('40000'); await box('Advance received (Rs)').fill('15000'); await save()
  await p.getByText('Rs 25,000').first().waitFor(); await btn('Cutting').click()
  await btn('Add Payment').click(); await box('Amount (Rs)').fill('99999'); await dlg.getByRole('button', { name: 'Save' }).click(); await p.getByText('balance on this order is only').waitFor()
  await box('Amount (Rs)').fill('5000'); await save(); await p.getByText('Rs 20,000').first().waitFor(); await shot('order')
  await btn('Edit').click(); await box('Reference photo').setInputFiles('public/icon-192.png'); await dlg.getByAltText('Reference').waitFor(); await save()
  for (const h of ['customers/orders/late', 'customers/pending', 'accounts/Cashbook', 'accounts/Spending', 'accounts/Staff', 'accounts/Suppliers', 'accounts/Taken Home', 'accounts/Cash Check', 'audit']) { await to(h); await shot(h.replace(/\W/g, '-')) }
  await to('customers'); await p.getByRole('button', { name: /^Ali Khan/ }).click(); await p.getByText('See 1 older').click(); await shot('profile')
  await to('accounts/Suppliers'); await p.getByRole('button', { name: /^Jama Cloth/ }).click(); await btn('Bought on credit').click(); await box('Amount (Rs)').fill('7000'); await save()
  await btn('Pay supplier').click(); await box('Amount (Rs)').fill('2000'); await save(); await shot('supplier')
  await btn('Cancel').first().click(); await btn('Yes, cancel').click(); await p.getByText('Cancelled', { exact: true }).waitFor()
  await to('accounts/Staff'); await p.getByRole('button', { name: /^Shahid/ }).click(); await btn('Give advance').click(); await box('Amount (Rs)').fill('1000'); await save()
  await btn('Add piece work').click(); await save(); await shot('staff')
  await btn('Pay salary').click(); await dlg.getByRole('button', { name: /^Pay Rs/ }).click(); await dlg.waitFor({ state: 'detached' })
  const [slip] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'PDF' }).first().click()]); await slip.saveAs(`${out}/${name}-slip.pdf`)
  await to('accounts/Cash Check'); await p.getByLabel('Counted cash').fill('300000'); await btn('Save check').click()
  // reports
  await to('reports')
  for (const r of ['Profit & Loss', 'Balance Sheet', 'Expenses', 'Cashbook', 'Pending Payments', 'Salaries']) {
    await btn(r).click(); await shot('report-' + r.replace(/\W/g, ''))
    const [f] = await Promise.all([p.waitForEvent('download'), btn('Download PDF').click()]); await f.saveAs(`${out}/${name}-${r.replace(/\W/g, '')}.pdf`)
  }
  // assistant
  await to('assistant'); await p.getByLabel('Message').fill('Ali ka balance 5000 kar do aur aaj lunch 1500'); await btn('Send').click()
  await p.getByRole('button', { name: /^Ali Khan/ }).click(); await btn('Confirm').waitFor(); await shot('assistant'); await btn('Confirm').click(); await p.getByText('Saved').first().waitFor()
  await p.reload(); await to('customers/pending'); await p.getByLabel('Search').fill('Ali Khan'); await p.getByText('Rs 5,000', { exact: true }).waitFor()
  console.log(name, 'ok')
}
await b.close()
assert.deepEqual(errors, [])
console.log('UI checks passed')
