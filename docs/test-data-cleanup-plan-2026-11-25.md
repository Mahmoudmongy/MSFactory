# Test-data cleanup plan — 2026-11-25

> **لقطة تاريخية مؤرخة.** هذه الوثيقة تحفظ نتيجة الفحص في تاريخها ولا تمثل حالة الفروع أو إعدادات النشر أو سجلات Supabase الحالية. راجع [دليل المشروع الحالي](PROJECT_GUIDE_AR.md) و[تقرير الأداء](UI-PERFORMANCE-AUDIT-2026-11-26.md) قبل اتخاذ أي قرار تنفيذي.


## Scope and safety status

The owner confirmed that the current database contents are test data, not official business records. This document is a cleanup plan only. **No business rows, Auth users, Storage objects, or company records have been deleted.**

Target Supabase project: `wgdldjvmjrvpzqivauii`. The owning Supabase organization is on the **Free** plan; no automatic daily database backup or PITR restore point should be assumed.

The recommended outcome is a clean company workspace while preserving the existing login identity. The single `auth.users` row and its `public.profiles` row should remain. The test company and its membership should be cleared, then the owner should create a fresh company through the application's normal onboarding flow.

## Live inventory snapshot

### Identity and company

| Resource | Rows | Treatment |
| --- | ---: | --- |
| `auth.users` | 1 | Preserve |
| `public.profiles` | 1 | Preserve; profile has no FK to `companies` |
| `public.companies` | 1 | Test company; clear |
| `public.memberships` | 1 | Test owner membership; clear and recreate through onboarding |
| `public.membership_permissions` | 0 | Clear with business tables |
| `public.employee_profiles` | 0 | Clear with business tables |

The existing membership is the sole active owner membership. The profile-to-Auth relationship is independent of the company row, so the login identity can be retained while the company is recreated.

### Transaction and ledger data

| Table | Rows |
| --- | ---: |
| `invoices` | 256 |
| `invoice_lines` | 347 |
| `payments` | 561 |
| `payment_allocations` | 654 |
| `journal_entries` | 964 |
| `journal_lines` | 2,663 |
| `stock_movements` | 444 |
| `stock_layers` | 169 |
| `work_orders` | 28 |
| `work_order_materials` | 59 |
| `work_order_outputs` | 28 |
| `work_order_costs` | 0 |
| `stock_consumptions` | 0 |
| `stock_damage_events` | 0 |

### Master and configuration data

| Table | Rows |
| --- | ---: |
| `accounts` | 49 |
| `contacts` | 37 |
| `items` | 71 |
| `item_variants` | 25 |
| `item_groups` | 0 |
| `warehouses` | 6 |
| `units_of_measure` | 8 |
| `tax_codes` | 6 |
| `company_settings` | 10 |
| `fiscal_periods` | 1 |
| `sequences` | 6 |

### Manager import and operational history

| Table | Rows |
| --- | ---: |
| `import_jobs` | 4 |
| `import_mappings` | 0 |
| `manager_import_staging` | 3,780 |
| `manager_import_postings` | 3,070 |
| `manager_import_item_master` | 68 |
| `manager_import_account_maps` | 28 |
| `manager_import_contact_master` | 0 |
| `manager_import_source_files` | 2 |
| `audit_logs` | 37 |
| `idempotency_keys` | 6 |
| `runtime_errors` | 0 |

### Storage

| Private bucket | Objects | Treatment |
| --- | ---: | --- |
| `manager-import-source` | 2 | Back up if needed, then delete through Storage API/Dashboard |
| `employee-documents` | 0 | Keep bucket; no objects to delete |

Storage object bytes are not included in a Postgres database backup. Do not delete rows directly from `storage.objects`; remove the two objects through the Storage API or Supabase Dashboard so the object store and metadata stay consistent.

## Recommended reset procedure

1. **Verify a recoverable backup first.** Check Supabase Dashboard → Database → Backups. Pro, Team, and Enterprise projects receive daily database backups; Free projects should create a logical export with `supabase db dump` and store it outside Supabase. If the project has no usable backup, do not start the reset.
2. **Back up Storage separately.** Export the two objects in `manager-import-source` if they may be needed for audit, then record their paths and remove them using Storage API/Dashboard after the database reset is approved.
3. **Preserve identity.** Keep the one `auth.users` row and its `public.profiles` row. Do not delete Auth users, sessions, or the profile.
4. **Clear the test company workspace.** The public schema currently contains 41 application tables. A reviewed maintenance script can truncate every `public` table except `public.profiles`, using `RESTART IDENTITY CASCADE` in one transaction. This removes the company, membership, transactions, masters, imports, audit rows, idempotency keys, and sequences while leaving the login profile and all database schema/migrations intact. The script must have a hard confirmation guard and assert the audited one-user/one-profile/one-company/one-owner snapshot before running.
5. **Recreate the company through the application.** After the reset, the existing user signs in and should see the no-company onboarding flow. The `create_company` RPC seeds the standard chart of accounts, company settings, warehouses, units, tax codes, and document sequences. Do not hand-insert those records in SQL.
6. **Post-reset verification.** Confirm the same Auth user can sign in; one profile remains; exactly one new company and owner membership exist; default master/configuration rows were created; transaction/import tables are empty; the two Storage objects are gone; and no orphan rows remain.

### Why the company should be recreated instead of only deleting invoices

The test data includes 964 journal entries, 2,663 journal lines, 3,780 import-staging rows, 3,070 import postings, 256 invoices, 561 payments, and related stock/work-order rows. Deleting only invoices would leave imported, accounting, stock, audit, and sequence history behind. Recreating the company through the supported RPC is the cleanest way to regenerate its defaults without manually rebuilding the chart of accounts and settings.

## Git history is a separate cleanup track

The checked-out working tree and current migration copies are sanitized, but earlier Git commits/PR refs still contain historical Manager-import contact data. Removing database rows does not remove Git objects, old PR diffs, cached views, or workflow artifacts. A complete history purge requires a verified mirror backup, rewriting every affected branch/ref, force-pushing coordinated updates, and asking GitHub Support to purge cached PR views/artifacts where applicable. This has not been done; it is a separate high-impact operation and should be scheduled after the current PR is accepted.

## Explicit approval gate

Do not execute the database reset or rewrite Git history as part of normal CI/deployment. The owner must explicitly authorize the destructive reset after reviewing the verified dump and confirming that the existing company, transactions, import files, and all historical test records can be discarded. Supabase Auth leaked-password protection is also not available on the current Free plan; it requires a Pro-tier upgrade.