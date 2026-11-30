// Run the app first (npm run preview), then: node test/ui.mjs [screenshot folder]
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const out = process.argv[2] || 'test-shots', url = 'http://localhost:4173'
const b = await chromium.launch({ channel: 'msedge' }), errors = []
for (const [name, w, h] of [['phone', 375, 812], ['laptop', 1280, 800]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true })).newPage()
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => errors.push(name + ' ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(name + ' ' + m.text()))
  const btn = n => p.getByRole('button', { name: n, exact: true }), starts = n => p.getByRole('button', { name: new RegExp('^' + n) }), dlg = p.getByRole('dialog')
  const tap = n => dlg.getByRole('button', { name: n, exact: true }).click(), box = l => dlg.getByLabel(l, { exact: true })
  const save = async (n = 'Save') => { await tap(n); await dlg.waitFor({ state: 'detached' }) }
  const toast = t => p.getByRole('status').getByText(t).waitFor()
  const shot = async n => {
    await p.waitForTimeout(600)
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert(wide <= 0, `${name} ${n} scrolls sideways by ${wide}`)
    await p.screenshot({ path: `${out}/${name}-${n}.png` })
  }
  const to = h => p.goto(url + '/#/' + h)
  const pdf = async (b, f) => { const [x] = await Promise.all([p.waitForEvent('download'), b.click()]); await x.saveAs(`${out}/${name}-${f}.pdf`) }
  const add = () => p.locator('button:visible', { hasText: /^\s*Add$/ }).click()

  await p.goto(url); await shot('login'); await btn('Owner').click()
  await shot('guide'); for (let i = 0; i < 4; i++) await tap('Next'); await save('Start'); await shot('home')
  // money out through + Add
  await add(); await shot('add'); await dlg.getByText('Money went out').click()
  await tap('Save'); await toast('Please enter an amount')
  await box('How much?').fill('1500'); assert.equal(await box('How much?').inputValue(), '1,500'); await tap('Chai'); await shot('form'); await save()
  // customer, measurement, order, payment, stage, photo, discount, edit
  await to('customers'); await shot('customers'); await add(); await dlg.getByText('New customer').click()
  await box('Name').fill('Test Customer'); await box('Phone').fill('0300-1234567'); await save()
  await btn('Measure').click(); await tap('Kameez'); await box('Chest').fill('41'); await shot('measure'); await save(); await btn('Measurements').click(); await p.getByText('41″').waitFor(); await btn('Orders').click()
  await btn('New order').click(); await tap('Next'); await toast('Please choose one first'); await tap('Suit'); await box('Fabric').fill('Navy wool'); await shot('order-form'); await tap('Next'); await tap('Next')
  await box('Total price').fill('40000'); await box('Advance received now').fill('15000'); await save('Save order')
  await p.getByText('Rs 25,000').first().waitFor(); await starts('Move to Cutting').click(); await btn('Stitching').click()
  await btn('Add payment').click(); await box('How much?').fill('99999'); await tap('Save'); await toast('balance on this order is only'); await box('How much?').fill('5000'); await save()
  await p.getByText('Rs 20,000').first().waitFor(); await btn('Give a discount').click(); await box('How much?').fill('1000'); await save(); await p.getByText('Rs 19,000').first().waitFor(); await shot('order')
  await btn('Edit').click(); await tap('Reference photo'); await box('Reference photo').setInputFiles('public/icon-192.png'); await dlg.getByAltText('Reference').waitFor(); await tap('Next'); await tap('Next'); await save(); await p.getByAltText('Reference').waitFor()
  await starts('Discount').click(); await tap('Cancel this entry'); await save('Yes, cancel'); await p.getByText('Rs 20,000').first().waitFor()
  // new order and payment from Home using the person search
  await to(''); await btn('New order').click(); await box('Search customer').fill('Bilal'); await dlg.getByText('Bilal Sheikh').click(); await tap('Next'); await tap('Sherwani'); await tap('Next'); await tap('Next'); await box('Total price').fill('90000'); await save('Save order'); await p.getByText('Rs 90,000').first().waitFor()
  await to(''); await btn('Customer paid').click(); await box('Who paid?').fill('bilal'); await dlg.getByText('Bilal Sheikh').click(); await tap('Next'); await box('How much?').fill('10000'); await save()
  for (const h of ['customers/orders/late', 'customers/pending', 'accounts', 'accounts/Cashbook', 'accounts/Spending', 'accounts/Staff', 'accounts/Suppliers', 'accounts/Taken Home', 'reports']) { await to(h); await shot(h.replace(/\W/g, '-')) }
  await to('customers'); await p.getByLabel('Search').fill('ali k'); await p.getByText('Ali Khan').click(); await btn('Measurements').click(); await p.getByText('Older measurements').click(); await shot('profile')
  await to('accounts/Suppliers'); await p.getByText('Jama Cloth Traders').click(); await btn('Bought on credit').click(); await box('How much?').fill('7000'); await box('What did you buy?').fill('Wool'); await save()
  await btn('Pay').click(); await box('How much?').fill('2000'); await save(); await shot('supplier')
  await to('accounts/Staff'); await p.getByText('Shahid Karigar').click(); await btn('Advance').click(); await box('How much?').fill('1000'); await save()
  await btn('Add work').click(); await save(); await shot('staff'); await btn('Pay salary').click(); await starts('Pay Rs').click(); await dlg.waitFor({ state: 'detached' }); await pdf(btn('PDF').first(), 'slip')
  await to('accounts/Cash Check'); await btn('I counted the cash').click(); await box('Cash in the drawer').fill('0'); await save(); await toast('short'); await shot('cashcheck')
  await to('accounts/Cashbook'); await btn('Move money between accounts').click(); await box('How much?').fill('5000'); await save(); await btn('All entries').click(); await btn('Choose dates').click(); await btn('This Week').click(); await shot('entries')
  await to('accounts/Spending'); await btn('New category').click(); await box('Category name').fill('Laundry'); await save(); await btn('Other').click(); await dlg.getByRole('button', { name: 'Laundry' }).waitFor(); await btn('Close').click()
  for (const r of ['Profit & Loss', 'Balance Sheet', 'Expenses', 'Cashbook', 'Pending Payments', 'Salaries']) { await to('reports'); await starts(r).click(); await shot('report-' + r.replace(/\W/g, '')); await pdf(btn('Download PDF'), r.replace(/\W/g, '')) }
  await to('assistant'); await shot('assistant-start'); await p.getByLabel('Message').fill('Ali ka balance 5000 kar do aur aaj lunch 1500'); await btn('Send').click()
  await starts('Ali Khan').click(); await btn('Confirm').waitFor(); await shot('assistant'); await btn('Confirm').click(); await p.getByText('Saved').first().waitFor()
  await p.reload(); await to('customers/pending'); await p.getByLabel('Search').fill('Ali Khan'); await p.getByText('Rs 5,000', { exact: true }).waitFor()
  await btn('Menu').click(); await dlg.getByText('History of changes').click(); await shot('history'); await starts('Customer payment').first().click(); await shot('history-open'); await btn('Close').click()
  await btn('Reset demo data').click(); await save('Yes, start again')
  console.log(name, 'ok')
}
await b.close()
assert.deepEqual(errors, [])
console.log('UI checks passed')
