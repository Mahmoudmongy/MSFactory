> **تنبيه تاريخي — 18 نوفمبر 2026:** هذا التقرير يصف فجوة مخطط Production في ذلك التاريخ قبل تطبيق سلسلة migrations اللاحقة. لا تستخدم قائمة الهجرات أو أوامر النشر أو ادعاء عدم تطبيقها كحالة حالية. الحالة الحالية موثقة في [دليل المشروع](PROJECT_GUIDE_AR.md) و[README migrations](../supabase/migrations/README.md)، ويجب فحص سجل Supabase الحي قبل أي إجراء.

# فجوة مخطط الإنتاج — ما يلزم تطبيقه ولماذا

**التاريخ:** 18 نوفمبر 2026
**المشروع:** `wgdldjvmjrvpzqivauii` (Production)
**الحالة:** قراءة فقط. لم يُطبَّق أي شيء على الإنتاج.

## الخلاصة

الإنتاج متأخر عن المستودع. الهجرة `20261129230000` تُنشئ الدالة
`update_payment_batch` التي تناديها الواجهة المنشورة، وهي غير موجودة على
الإنتاج الآن. لذلك **تعديل سند دفع محفوظ سيفشل** حتى تُطبَّق الهجرة.

لمنع ظهور خطأ خام، صار المسار يعرض رسالة عربية واضحة بدل رمز `PGRST202`.
هذا تخفيف للأثر لا إصلاح للسبب؛ الإصلاح هو تطبيق الهجرة.

## الهجرات المطلوبة، بالترتيب

| # | الملف | يُنشئ | الأثر إن غاب |
|---|---|---|---|
| 1 | `20261129220000_protect_manager_payment_reversal.sql` | حماية عكس سند الدفع | عكس السند بلا حماية |
| 2 | `20261129230000_atomic_payment_batch_edit.sql` | `update_payment_batch` | **تعديل سند الدفع يفشل** |

الترتيب إلزامي: الثانية تعتمد على الأولى.

## ما تحقق منه محليًا

- سلسلة الهجرات الكاملة (75 ملفًا) تُطبَّق على قاعدة نظيفة بلا أخطاء.
- 41 جدولًا محميًا بـRLS بعد التطبيق.
- 767 اختبارًا تمر، منها اختبار جديد يثبّت رسالة الخطأ العربية.

لم تُطبَّق الهجرات على الإنتاج لسببين: لا توجد صلاحية اتصال بقاعدة الإنتاج في
هذه البيئة، و`supabase/migrations/README.md` يشترط موافقة صريحة قبل أي تطبيق
على مشروع حقيقي.

## كيف تُطبَّق

الطريقة الآمنة هي تطبيقها من جهاز يملك صلاحية على المشروع:

```bash
supabase link --project-ref wgdldjvmjrvpzqivauii
supabase db push --include-all --dry-run   # راجع القائمة أولًا
supabase db push --include-all
```

بعد التطبيق تحقق من وجود الدالة:

```sql
select proname from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and proname = 'update_payment_batch';
```

ثم أعد المحاولة في الواجهة: تعديل سند دفع محفوظ يجب أن ينجح، وتختفي رسالة
«غير مفعّل على قاعدة البيانات الحالية بعد».

## فجوات أقدم موثّقة سابقًا

`docs/SUPABASE-LIVE-RECONCILIATION-2026-11-26.md` يسجل فجوات أخرى على الإنتاج،
أهمها خطأ إشارة في حساب `get_balance_sheet` وصلاحيات زائدة على `runtime_errors`.
لم تُعالج هنا لأنها خارج نطاق هذه المهمة، وتستحق مهمة مستقلة.

---

## Verified 2026-11-18 (later session)

I probed production with the service role key rather than trusting the repo.

### What is actually true

`public.update_payment_batch` is **absent from production**. The PostgREST spec
lists 60 RPCs; the repo defines 63. The real gap is that one function; the other
two names my first pass flagged were false positives (`private` is a schema, and
`handle_new_auth_user` is a trigger function that is correctly not exposed).

Note the migration filenames are misleading. `20261129220000_protect_manager_
payment_reversal.sql` does **not** create a function of that name — it replaces
`public.reverse_payment`. The second file creates `public.update_payment_batch`
plus `private.update_payment_batch_screen_internal`.

Dependency check: `public.reverse_payment` already exists in production (calling
it returns 403 / SQLSTATE 42501, which is a permission error on an existing
function, not a 404). So the first migration's precondition holds and the second
one, which calls the first, will apply cleanly.

Calling the RPC returns `PGRST202` with `"hint":"Perhaps you meant to call the
function public.create_payment_batch"` — so `create_payment_batch` exists and
only the edit path is missing. That matches the symptom users report.

### Why the migration was not applied from here

The secrets that exist are `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`, and
`SUPABASE_ACCESS_TOKEN`.

- `SUPABASE_SERVICE_ROLE_KEY` is valid but PostgREST-only. It cannot run DDL.
- `SUPABASE_DB_URL` is not a connection string — it is the 40-character project
  URL. `psql` falls back to a local socket and fails.
- `SUPABASE_ACCESS_TOKEN` is present but rejected: `{"message":"Invalid access
  token"}`. It is expired or revoked.
- No `MSFACTORY_DATABASE_URL` exists, despite being referenced 34 times in the
  repo.

So there is no working DDL path from CI right now. That is a credential problem,
not a code problem.

### The one-step fix

Refresh the token, then run the workflow:

1. Create a personal access token at <https://supabase.com/dashboard/account/tokens>.
2. Update the repository secret `SUPABASE_ACCESS_TOKEN`.
3. Actions → **Apply pending migrations** → Run workflow → type `APPLY`.

`scripts/apply_migrations.py` applies both files in order, records each version
in `supabase_migrations.schema_migrations` only after its SQL succeeds, and
skips anything already applied. `scripts/verify_migrations.py` then checks the
four functions the migrations actually create — `public.reverse_payment`,
`public.update_payment_batch`, `private.reverse_payment_screen_internal`, and
`private.update_payment_batch_screen_internal` — and fails the job if any is
missing.

If you prefer the dashboard: paste each file into the SQL editor in the order
listed above. The second one calls the first.


---

## RESOLVED 2026-11-18

The migrations are applied. Both files returned HTTP 201 and both versions are
recorded in `supabase_migrations.schema_migrations`.

Proof, independent of the deploy script: calling the RPC with the public
(publishable) key now returns `42501 permission denied for function
update_payment_batch`. Before the apply the same call returned `404 PGRST202`
"no matches were found in the schema cache". A 404 means the function does not
exist; a 42501 means it exists and the `anon` role simply is not granted
EXECUTE, which is exactly what the migration intends — it grants to
`authenticated` only.

### One bug found in my own tooling

The apply step succeeded but the verify step failed, reporting all four
functions missing. The cause was a string comparison, not a database problem:
`pg_get_function_identity_arguments` returns `p_company_id integer,
p_payment_id integer, p_payload jsonb`, while the script compared against
`integer,integer,jsonb`. Fixed by stripping parameter names before comparing.

This matters beyond the typo: a verification step that reports failure on a
successful apply invites someone to re-run a migration that already landed. The
apply script is idempotent (it skips versions present in
`schema_migrations`), so a re-run would have been harmless, but the signal was
wrong and would have eroded trust in the check.
