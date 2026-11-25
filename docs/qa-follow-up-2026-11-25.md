# متابعة مراجعة الواجهة والصلاحيات — 2026-11-25

## ما تم التحقق منه
- فشل المعاينة كان بسبب تمرير سياسة CSP من GitHub Raw تمنع JavaScript وCSS؛ أزيلت السياسة غير المناسبة من Worker المعاينة، ووُضعت سياسة مقيّدة تسمح بملفات التطبيق واتصال مشروع الاختبار فقط.
- فُحصت شاشة تسجيل الدخول فعليًا بعرض 390px و1440px؛ لا يوجد تمرير أفقي، ونافذة استعادة كلمة المرور تفتح وتغلق.
- فُحصت عضوية المالك في مشروع MSFactory-Testing: ملف المستخدم والعضوية النشطة وصلاحية user:manage تعمل، وقراءة runtime_errors عبر RLS نجحت (لا توجد سجلات حالية).
- سياسات runtime_errors تقصر القراءة والتسوية على owner/admin، وتقيّد التسجيل بعضوية الشركة. أضيفت migrations للتحقق من الجدول وRPC وRLS وإعادة تحميل PostgREST schema cache، ثم حصر التحديث في resolved_at/resolved_note.

## مهام متابعة تتطلب جلسة/قرارًا إضافيًا
- [ ] استكمال اختبار الشاشات بعد تسجيل الدخول: العملاء والموردون والفواتير والمرتجعات وسندات القبض والصرف والمخزون والإنتاج والموظفون والتقارير، على الهاتف والكمبيوتر. المعاينة الحالية تعرض شاشة الدخول فقط في جلسة الاختبار غير المسجلة.
- [ ] إنشاء/توفير حساب عضو غير مدير في MSFactory-Testing لاختبار دوره الفعلي. المشروع يحتوي حاليًا على عضوية Owner نشطة واحدة فقط؛ اختُبر بدلًا منه JWT لمستخدم غير عضو، ورُفضت قراءته وتسجيله للأخطاء.
- [ ] حسم نموذج صلاحيات القراءة/الكتابة لكل شاشة. النموذج الحالي يحفظ صلاحية الكتابة كخيار عام للشاشات المختارة، بينما جداول RLS تمنح صلاحيات دقيقة حسب نوع العملية. لم يتم تغيير هذا التفسير أو توسيع صلاحيات الموظفين ضمنيًا. يلزم اعتماد ما إذا كانت المبيعات والمشتريات والمرتجعات والسندات صلاحيات منفصلة أم مجموعات مشتركة قبل ترحيل النموذج.
- [ ] تحديد علامات/شرطات الزينة الثلاث المقصودة في أعلى الواجهة قبل حذفها؛ لا توجد لقطة أو محددات دقيقة تسمح بتحديدها بأمان.

## حدود النشر والبيانات
- النشر الحالي على Worker المعاينة فقط، والاتصال موجّه إلى MSFactory-Testing.
- لم تُطبّق migrations على قاعدة الإنتاج، ولم تُكتب أو تُحذف أي بيانات إنتاجية.
- لا يُدمج هذا الفرع ولا يُنشر إلى الإنتاج دون موافقة مستقلة.


## PR 16 preview login CORS incident — 2026-11-25

- The PR-specific preview page at `https://msfactory-pr16-preview.mahmoud-mongi86.workers.dev` showed “Failed to send a request to the Edge Function”.
- Read-only logs from the isolated `MSFactory-Testing` Supabase project confirmed repeated `OPTIONS | 403` responses to `username-login-preview` at 11:26–11:35 UTC. The deployed function allowed only the shared Preview and Production Worker hosts, so the PR 16 preflight was rejected before password verification.
- The fix adds the exact PR 16 Worker host and its Cloudflare version-URL form to **username-login-preview only**. The legacy `username-login` function remains restricted to the shared Preview and Production hosts; no wildcard CORS is introduced.
- Regression coverage checks exact and versioned PR 16 origins, rejects lookalike/untrusted origins, and proves the legacy login endpoint does not gain the PR-specific origin.
- The test database contains `public.runtime_errors` with RLS enabled and owner/admin-only SELECT/UPDATE policies. Its active membership is `owner`; no non-admin membership exists, so an authenticated non-member subject was used for the denial test.
- No business rows or accounting balances were changed. Two migrations were applied only to MSFactory-Testing; no production migrations or resources were changed. The preview Edge Function was deployed after CI.


## Customer/supplier dialog save-scope defect — 2026-11-25

- Code inspection found that the new partner dialog is mounted under `document.body`, while `$` intentionally queries the active tab. The save/address handlers therefore looked in the wrong DOM root.
- The fix scopes partner save, governorate/city selection, and address extraction to the open dialog when present, while keeping the existing active-tab scope for edit forms and employee address fields.
- Closing a dirty new-partner dialog now asks before discarding input; successful save closes it without a second prompt and refreshes the existing screen.
- Added regression tests for dialog-root field access, city/address helpers, unsaved-close confirmation, and preservation of the edit-tab flow.


## Financial statement zero-balance precision — 2026-11-25

- The previous `0.005` display threshold could hide a non-zero ledger balance that rounds to `0.00`, and could hide a net-zero account that still had movements in the selected period.
- Added a visibility-only predicate that checks the raw ledger balance and the actual debit/credit rows in the requested date range. The balance sheet checks activity through its as-of date; the income statement checks activity within its period.
- Cash and retained-earnings summary lines now remain visible when underlying cash or income/expense accounts have movements, even if their displayed total rounds to zero.
- No journal lines, account balances, or posting logic were changed; only the financial-statement row visibility changed. Regression assertions cover the raw-activity path and the absence of the old `0.005` cutoff.


## Employee permission select-all safety — 2026-11-25

- The employee form's `تحديد الكل` handler previously selected every `.pm` checkbox, including the separate global `edit` and `del` controls. This could grant write/delete rights while the owner intended only to select visible screens.
- The handler now targets only `.employee-screen-permissions .pm`; global edit/delete flags remain unchanged and independently controlled.
- Added regression tests proving select-all cannot toggle either global permission.
- The existing global read/write model remains unchanged pending an explicit decision on whether write should include delete and whether permissions should be independent per screen.


## Production layout and filter-bar consistency — 2026-11-25

- Production order code mode and description now share one RTL row with a 1:2 width split; the row stacks on narrow screens and preserves the existing cm, cd, and pdsc field IDs and save logic.
- Period shortcuts now appear before the date-range toggle and clear action in the requested order. The date toggle no longer injects decorative chevrons, and its minimum width is reduced.
- The table-local search is labeled بحث داخل الجدول to distinguish it from the screen-level search. Existing duplicate-export suppression remains intact: a table toolbar does not add Excel when the screen already exposes export.
- The production distribution grid already uses a low-contrast theme-derived header color; no accounting or inventory logic was changed.


## Floating searchable dropdowns — 2026-11-25

- Searchable select lists now use viewport-fixed positioning, calculate whether to open above or below the field, constrain their height to available screen space, and reposition on scroll/resize. This prevents clipping by horizontally scrollable cards and other overflow containers.
- The new customer/supplier dialog now runs the same searchable-select enhancer for governorate and city fields; the underlying native select values remain the source of truth for save logic.
- Added regression assertions for fixed positioning, scroll/resize tracking, and enhancement inside the partner dialog.

- City selects are re-enhanced after the governorate change populates their options, so long city lists remain searchable in both page forms and the partner dialog.


## Final verification — 2026-11-25

- CI run 45614140161 passed: 558 tests passed, coverage 87.72% (required minimum 80%). The run includes Python regression tests, JavaScript checks, Supabase Edge Function type checks, migration validation, and Cloudflare Worker build/config validation.
- Preview deployment run 45614131453 completed successfully and deployed the isolated PR 16 Preview Worker: https://msfactory-pr16-preview.mahmoud-mongi86.workers.dev/app/auth.html
- Deployed username-login-preview version 2 to MSFactory-Testing with verify_jwt=false and the exact PR 16 origin allowlist. The production username-login function and production Worker were not changed.
- Applied only these two migrations to MSFactory-Testing: 20261125140000_refresh_runtime_error_schema_cache and 20261125150000_runtime_error_least_privilege. The former verified the table, RPC, RLS, and admin-only read policy before notifying PostgREST to reload its schema; the latter revoked direct authenticated INSERT/UPDATE and retained only resolved_at/resolved_note updates.
- Post-migration SQL probes: owner logging/read/resolve succeeded; an authenticated non-member could neither log nor read runtime errors. Temporary probes were wrapped in transactions and rolled back; residual probe rows = 0.
- The PR 16 login tab still displays the error from its earlier pre-deployment request. The read-only browser connection cannot reload or submit the login form, and no MSFactory password was supplied; the live post-deployment preflight/login therefore remains unverified. The user can refresh the preview link to perform that final interactive check.
- The Garment Factory reference app was inspected in its existing authenticated browser session. No form was saved and no operational data was changed.
- PR 16 remains open as a draft and has not been merged. No production database, Worker, or Edge Function was modified.


## Employee permission decision — 2026-11-25

- The user confirmed that delete remains a separate permission, not bundled into Read/Write.
- The employee form now offers mutually exclusive Read-only / Read-Write checkboxes for each screen. Selecting all grants Read-only by default; templates map their existing screen sets to Read or Read-Write according to their former edit flag.
- The separate delete checkbox is persisted independently. In the current authorization contract, delete remains effective only when the employee also has Write access on the active screen, preserving the existing least-privilege requirement.
- The screen access map is stored as `screen_access` alongside the legacy selected list and is restored for both local and cloud employee records.
- **Security limitation to resolve before treating per-screen authorization as a server-enforced boundary:** current Supabase `membership_permissions` and RLS/RPC permissions aggregate multiple UI screens into shared resource permissions (for example sale/purchase/returns/payments share invoice/payment capabilities). The UI now enforces the exact screen map, but a malicious direct API caller may still reach another screen in the same aggregated resource group if that group has Write. A follow-up backend/RLS split by document subtype is required for strict server-side per-screen isolation. No extra backend grants were added beyond the existing aggregate model.
