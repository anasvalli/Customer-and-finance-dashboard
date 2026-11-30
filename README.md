# Yahya-G Shop Manager (clickable prototype)

Internal app for the shop: customers, orders, money, reports and an assistant. All data is sample data.

## Open it
- **On this PC:** double-click **Start App.bat**. Keep the black window open while using the app.
- **On the phone or to share a link:** go to vercel.com, choose Add New > Project, import this GitHub repo and press Deploy. No settings needed. Open the link on the phone and choose "Add to Home screen".

Choose **Owner** or **Dad** to enter. There is no password in the prototype.

## 2-minute demo
1. **Home:** cash in the drawer, late orders in red, who owes you. The **+ Add** button does everything.
2. Tap **Late orders**, open one and press the big **Move to ...** button.
3. **Customers > Ali Khan > Measurements** (see the older one) and the Rs 15,000 he owes.
4. **AI Assistant:** type `Ali ka balance 5000 kar do aur aaj lunch 1500`. It asks which Ali, shows a card, and saves only on **Confirm**.
5. **Reports:** Profit & Loss, then **Download PDF**.
6. Round button (top right) **> History of changes**: who did what. **Reset demo data** is at the bottom of that page.

## What is real and what is not yet
| Works now | Comes in the full version |
|---|---|
| All screens, forms, balances, reports, PDFs, history, install on phone | Supabase: real logins, shared data between phone and laptop, backups |
| Assistant: simple Roman Urdu and English sentences, with Confirm | Real Claude AI, including Urdu writing |

Data is saved **only in the browser being used**. A phone and a laptop do not share it yet. Do not enter real shop records.

## For developers
`npm install`, `npm run dev`. Tests: `npm test` (money rules and assistant), and with `npm run preview` running, `node test/ui.mjs`.

| File | Job |
|---|---|
| `src/model.ts` | Types, lists, dates |
| `src/db.ts` | Saving and reading data, all money rules |
| `src/seed.ts` | Demo data |
| `src/reports.ts` | Reports and PDF |
| `src/ai.ts` | Prototype assistant (no API) |
| `src/forms.tsx` | Every form and the Add menu |
| `src/ui.tsx`, `src/pages/` | Design pieces and screens |

The plan and database design for the full version are in [PLAN.md](PLAN.md).
