# Full version: plan and database

Every rupee is stored in one place (journal entries). Balances and reports are calculated from it, so they cannot disagree.

## Steps
1. Supabase project, 2 logins, access rules, audit log triggers
2. Move the prototype's saving (`src/db.ts`) to Supabase, photos to private Storage
3. Claude edge function (claude-haiku-4-5) replacing `src/ai.ts`. It only returns proposals; Confirm saves.
4. Daily backup workflow, deploy to Vercel, test 10+ assistant messages

## Tables
| Table | Holds |
|---|---|
| profiles | The only 2 people allowed in |
| customers | name, phone, notes, created, voided |
| measurements | customer, garment, values, note, date (new rows only, never overwritten) |
| orders | customer, garments, fabric, photo, dates, karigar, stage, total, voided |
| employees | name, phone, monthly or per piece, rate |
| suppliers | name, phone, notes |
| accounts | Cash, Bank, JazzCash, Easypaisa, categories |
| journal_entries | date, kind, note, linked order / employee / supplier, who, voided |
| journal_lines | entry, account, debit, credit (must balance) |
| piece_work | karigar, order, garment, pieces, rate, date |
| cash_checks | date, counted, system, note |
| audit_log | who, when, table, action, old, new (filled by triggers) |
| chat_messages | user, message, proposal, status |

## Rules
- Balance = total - paid - discount. Never typed in.
- An order counts as income when it is booked (to be confirmed with the owner).
- Staff advance is not an expense; it is cut from the next salary.
- Fabric is an expense when bought. No stock tracking.
- Financial records are cancelled, never deleted.
- Monthly salary is recorded when paid; per-piece work is owed as soon as it is added.

## Needed for the full version
- OK to create a Supabase project
- Anthropic API key (added in Supabase secrets by you)
- Database connection string as a GitHub secret (for backups)
