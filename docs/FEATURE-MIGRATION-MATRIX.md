# MSFactory feature migration matrix

This matrix is the acceptance ledger for the migration. A feature is **not complete** until its new Supabase path exists, its RLS/RPC behavior is tested, and its browser flow passes on a Cloudflare Preview deployment.

| Area / screen | Existing source | Target implementation | Status | Acceptance evidence still required |
|---|---|---|---|---|
| Sign in / sign out | `legacy/js/auth.js`, `legacy/js/supabase.js` | Supabase Auth `signInWithPassword`, `signOut`, PKCE session | Code switched; remote config pending | Real Auth user login/logout on Preview; session refresh and invalid-session behavior |
| Password reset / change | `legacy/js/change-password.js` | `resetPasswordForEmail` + `updateUser` | Code switched; SMTP/redirect config unverified | Delivered email, valid redirect, expired/reused link rejection |
| First company onboarding | `app/services/onboarding.py` | Auth profile trigger + `create_company()` SQL function | SQL template generated and RLS-tested in CI; not applied remotely | First signup with email confirmation, one-company guard, default chart/settings/warehouses |
| User profiles / memberships / roles | `app/db/models/identity.py`, `legacy/js/app.js` | `profiles`, `memberships`, role-based RLS; invitation RPCs | Profile mapping in schema; employee UI still uses legacy Edge Function/RPC | Add employee, accept invite, change role, deactivate member, last-owner protection |
| Employee contact details | `legacy/js/app.js` employee form | Company-scoped `employee_profiles` table | Not implemented | Phone/address/image persistence and company isolation |
| Dashboard / bootstrap | `legacy/js/read-bridge.js` | Direct Supabase reads under RLS | Read adapter written; depends on unapplied schema | Counts and balances match source data; unauthorized queries return no data |
| Chart of accounts | `app/db/models/accounting.py`, `app/services/onboarding.py` | `accounts` table + RLS | Schema and initial seed in template; CRUD adapter needs full field mapping | Create/edit/group hierarchy, account balance and cross-company FK tests |
| Fiscal periods | `app/services/accounting.py` | `fiscal_periods` + SQL period guards | Schema/RLS present; close/reopen RPC/UI path pending | Closed-period rejection and month boundary tests |
| Manual journal entries | `app/services/accounting.py`, `legacy/js/write-bridge.js` | Atomic `post_journal_entry()` / `reverse_journal_entry()` RPCs | Implemented; disposable PostgreSQL CI tests passed (403 tests, 88.44% coverage in run 44969463183) | Preview UI acceptance and remote Supabase role tests remain |
| Customers / suppliers | `app/db/models/operations.py`, `legacy/js/write-bridge.js` | `contacts` table | Read path + direct CRUD adapter present; field defaults and tests pending | Add/edit, customer/supplier/both, balances and company isolation |
| Sales / purchase invoices | `app/services/invoices.py`, `legacy/js/write-bridge.js` | `invoices` + `invoice_lines`; draft create/update/delete RPCs; later issue/reverse RPCs | Draft CRUD RPCs implemented in migration `202611220004_invoice_draft_rpcs.sql`; integration tests added; issue/post/reversal and stock/journal effects remain unimplemented | CI must prove idempotent create, edit rollback, totals, and viewer denial; then implement atomic issue/post/void with stock + ledger |
| Sales / purchase returns | `app/services/returns.py` | Atomic return RPCs with journal and stock reversal | Not implemented | Full/partial return, duplicate return prevention, stock/ledger reversal |
| Receipts / payments | `app/services/payments.py` | `payments` + allocations + atomic payment RPC | Read path present; write RPC pending | FIFO invoice allocation, overpayment, bank account, journal and rollback |
| Items / item groups / variants / units | `app/db/models/inventory.py` | `items`, `item_groups`, `item_variants`, `units_of_measure` | Read path + partial CRUD adapter; tenant-reference trigger in SQL template | Barcode uniqueness, variants, units, tax/account references |
| Warehouses / stock | `app/services/inventory.py` | Warehouses, movements, FIFO layers/consumptions, stock view | Read path + stock valuation view corrected; regression test added for 10 units split 6/4 across warehouses | Receipt/issue/transfer/damage RPCs, FIFO/weighted-average cost, negative stock rejection and rollback |
| Production work orders | `app/services/production.py` | `work_orders` + materials + production RPCs | Read path present; writes pending | Start/complete/cancel, material consumption, finished goods receipt and cost accounting |
| Manager.io import | `app/api/v1/imports.py`, legacy import screens | Import jobs/mappings + staged atomic import RPC | Tables/read path only | CSV/API import, field mapping, duplicate detection, error report and rollback |
| Reports | `app/api/v1/reports.py` | SQL views/functions over journal and operational tables | Not fully ported | Trial balance, P&L, balance sheet, aging, stock valuation parity |
| Audit trail | `app/db/models/accounting.py`, `legacy/js/audit-trail.js` | Append-only `audit_logs` written by RPCs | Read policy present; RPC audit writes pending | Every financial/master write records actor, action, entity and before/after data |
| Manager.io historical panel | `legacy/js/manager-history.js` | Map or separately migrate its legacy Manager-prefixed tables | Follow-up FU-001 | Resolve data source; no silent feature removal |
| PWA / mobile / RTL | `legacy/`, `static/`, service worker | Cloudflare Pages static build | Static build passes CI; Preview pending | Installability, offline shell, responsive flows and no API-server dependency |
| Cloudflare deployment | `cloudflare/wrangler.jsonc` | Cloudflare Pages Git integration (Free) | Container/DO config removed; Pages project not created | Preview URL, commit mapping, production branch and smoke tests |\n| Failed optimistic saves / write queue | `legacy/js/write-bridge.js`, FU-010 | Serialized queue + refresh from persisted Supabase state on write failure | Queue reconciliation implemented; Node regression tests added to CI; browser acceptance pending | Run `node --test scripts/test_write_bridge_queue.mjs`; then force an RLS/network failure in Preview and verify state rollback + queued-write blocking |

## Completion rule

- **Code switched** means source files now call the new service; it does not mean the feature has passed acceptance.
- **Schema/RLS generated and CI-tested** means a disposable local PostgreSQL integration test passed; it does not mean the remote Supabase project has been changed.
- **Preview accepted** requires the actual Cloudflare Pages Preview and the actual new Supabase project, with test accounts of different roles and companies.
- No feature is marked complete based on a successful build alone.
