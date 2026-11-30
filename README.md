# Yahya-G Shop Manager (clickable prototype)

Internal app for the shop: customers, orders, money, reports and an assistant. All data is sample data.

## Open it
- **On this PC:** double-click **Start App.bat**. Keep the black window open while using the app.
- **On the phone or to share a link:** go to vercel.com, choose Add New > Project, import this GitHub repo and press Deploy. No settings needed. Open the link on the phone and choose "Add to Home screen".

Choose **Owner** or **Dad** to enter. There is no password in the prototype.

## 2-minute demo
1. **Home:** cash, late orders in red, pending money.
2. Tap **Late orders**, open one and change its stage.
3. **Customers > Ali Khan:** measurements (see the older one) and his Rs 15,000 balance.
4. **AI Assistant:** type `Ali ka balance 5000 kar do aur aaj lunch 1500`. It asks which Ali, shows a card, and saves only on **Confirm**.
5. **Reports:** Profit & Loss, then **Download PDF**.
6. **History:** every change, with who did it. **Reset demo** starts again with fresh data.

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
| `src/ui.tsx`, `src/pages/` | Screens |

The plan and database design for the full version are in [PLAN.md](PLAN.md).
