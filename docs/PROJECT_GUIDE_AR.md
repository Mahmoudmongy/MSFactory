# دليل MSFactory — مرجع المشروع الحالي

**آخر مراجعة:** 26 نوفمبر 2026  
**المستودع:** Mahmoudmongy/MSFactory  
**فرع المصدر المعتمد:** main  
**آخر commit في Main عند بدء هذه المراجعة:** 55899008da46936625f123b7c9e5725db9a1f65a

> هذا الدليل هو مرجع الحالة الذي أعدّه فرع المراجعة audit/stability-performance-20261126. الإصلاحات والحواجز المذكورة فيه لا تصبح جزءًا من Main إلا بعد مراجعة ودمج PR هذا الفرع.

## 1. قواعد إدارة المشروع

1. Main هو مصدر الحقيقة الوحيد للكود المعتمد.
2. يبدأ كل عمل من أحدث Main، في فرع مستقل، ولا تعدّل Main مباشرة.
3. لا يُدمج PR قبل فحص قائمة الملفات والتغييرات واختبارات CI.
4. لا تُدمج تغييرات تصميم واسعة من PR16. هذا الـ PR ما زال مفتوحًا وغير مدمج.
5. PR18 الخاص بتجميع CSS وطبقات cascade مغلق وغير مدمج؛ لا يُعاد استخدامه تلقائيًا لأن تحويل القواعد الحالية إلى CSS Layers قد يغيّر أولوية القواعد وشكل الشاشات.
6. لا تُطبّق migrations على Supabase ولا تنشر إلى Cloudflare إلا بعد موافقة مستقلة وصريحة.
7. لا يُحذف كود قديم لمجرد أنه غير موجود في مسار النشر؛ بعضه ما زال مستخدمًا في الاختبارات أو كمرجع للهجرة.

## 2. حالة الفروع وطلبات الدمج

| العنصر | الحالة عند المراجعة |
|---|---|
| Main | المصدر المعتمد؛ آخر commit هو 55899008 |
| PR17 | مدمج |
| PR19 | مدمج؛ يتضمن إظهار الحسابات ذات النشاط الفعلي، سجل التدقيق، وصلاحيات الشاشة |
| PR20 | مدمج؛ يضيف فرض صلاحيات الشاشة في RLS وRPC |
| PR16 | مفتوح وغير مدمج؛ تغييرات إعادة تصميم الواجهة مستبعدة |
| PR18 | مغلق وغير مدمج؛ لا يُدمج دون اختبار بصري مستقل |
| PR3 وPR4 وPR6 وPR15 | طلبات قديمة ما زالت مفتوحة؛ لا تُدمج دون مقارنة جديدة مع Main |
| preview/msfactory-mainline-2026-11-23 | متأخر عن Main بـ41 commit عند المراجعة |

نجاح CI على PR20 لا يعني أن migration الخاصة به طُبقت على قاعدة Supabase الحقيقية. كما أن نجاح CI على Main لا يعني أن النشر إلى Cloudflare تم.

## 3. بنية التطبيق الفعلية

### واجهة المستخدم النشطة

- **legacy/index.html**: نقطة دخول التطبيق بعد المصادقة.
- **legacy/auth.html**: تسجيل الدخول.
- **legacy/change-password.html**: تغيير كلمة المرور.
- **legacy/**: ملفات PWA النشطة التي ينسخها build إلى /app.
- **preview.html**: ملف مرجعي/تجريبي خارج حزمة النشر؛ لا يُعامل كنقطة دخول الإنتاج.

### ملفات CSS وترتيبها

يحمّل index.html الملفات بهذا الترتيب:

1. legacy/css/fonts.css
2. legacy/css/style.css
3. legacy/css/preview-ui.css
4. legacy/css/dashboard.css
5. legacy/css/tables.css

ترتيب التحميل جزء من السلوك الحالي؛ بعض الملفات اللاحقة تحتوي قواعد overrides للقواعد السابقة. لا تغيّر الترتيب، ولا تنقل القواعد إلى @layer، ولا تحذف selectors متكررة قبل تثبيت لقطات مرجعية واختبارات مقارنة على الشاشات الرئيسية والموبايل.

### ملفات JavaScript الأساسية

- **app.js**: منطق الواجهة القديم والشاشات الأساسية.
- **preview-ui.js**: طبقة إضافات/تعديلات واجهة فوق التطبيق الأساسي.
- **dashboard.js**: renderer وسلوك لوحة المعلومات.
- **auth-bootstrap.js**: استعادة الجلسة وتهيئة سياق المستخدم.
- **supabase.js**: عميل Supabase، سياق الشركة، وقراءة bootstrap.
- **database-first.js**: تحميل الحالة من قاعدة البيانات وتركيب write bridge.
- **read-bridge.js**: تحويل بيانات Supabase إلى نموذج الحالة الذي تستخدمه الشاشات.
- **write-bridge.js**: ربط دوال الحفظ القديمة بعمليات Supabase.
- **write-bridge-queue.mjs**: ترتيب عمليات الكتابة في طابور داخل الذاكرة؛ ليس طابورًا دائمًا يعمل دون اتصال.
- **legacy/vendor/supabase-js.mjs**: نسخة مجمعة محلية من Supabase JS، والإصدار المقفل في cloudflare/package-lock.json هو 2.119.2؛ يُعاد توليدها عبر scripts/vendor_supabase.sh عند تحديث الحزمة.
- **manager-history.js** و**manager-local-import.js**: شاشة استيراد Manager.io وسجلها؛ التحميل الأولي يقرأ metadata فقط، ويجلب payload عند فتح التفاصيل أو عند البحث النصي، ثم يرسم HTML عند الحاجة.
- **audit-trail.js** و**error-tracker.js** و**error-log-panel.js** و**lifecycle.js**: سجل التدقيق، تتبع الأخطاء، لوحة الأخطاء، ودورة حياة التطبيق.

### بقية المستودع

- **app/**: كود FastAPI/الخدمات القديم؛ لا يدخل في حزمة Cloudflare Static Assets الحالية، لكنه ما زال مستخدمًا في اختبارات Python وبعض مسارات التحقق، لذلك لا يُحذف دون مراجعة مستقلة.
- **supabase/migrations/**: ملفات migrations الموجودة في المستودع.
- **supabase/migration-recovery/** و**migration-legacy-2026-11-24/**: سجلات/نسخ استرداد تاريخية؛ ليست بديلًا عن migration chain النشطة.
- **cloudflare/**: إعدادات Wrangler وحزم النشر. الملف cloudflare/worker.js هو مسار Container/ Durable Object قديم غير مشار إليه في إعدادات Wrangler الحالية التي تنشر Static Assets؛ لا يُحذف ولا يُستخدم للنشر دون مراجعة منفصلة.
- **scripts/** و**tests/**: البناء والتحقق والاختبارات.

## 4. مسار بدء التشغيل وحفظ البيانات

1. auth-bootstrap يستعيد جلسة Supabase ويتحقق من سياق العضوية والشركة.
2. database-first ينتظر نجاح المصادقة ثم يستدعي hydrateLegacyState.
3. supabase.js ينفذ RPC باسم factory_load_bootstrap.
4. read-bridge يحول المجموعات المسترجعة إلى مصفوفات الحالة التي تستخدمها الشاشات.
5. write-bridge يركّب wrappers لدوال الحفظ القديمة، ويستخدم طابورًا متسلسلًا داخل الذاكرة.
6. نجاح الكتابة لا يعيد تحميل كل بيانات الشركة؛ إعادة التحميل الكاملة مخصصة للمزامنة الصريحة أو استرداد حالة فشل الكتابة.

مهم: BOOTSTRAP_PAGE_SIZE في supabase.js يخص قراءات الجداول المباشرة فقط. RPC factory_load_bootstrap يعيد حاليًا مجموعات الشركة في JSON واحد دون pagination لكل مجموعة. راجع تقرير الأداء.

## 5. بيئات Supabase

| البيئة | المشروع | Project Ref | الاستخدام |
|---|---|---|---|
| الإنتاج | MSFactory | wgdldjvmjrvpzqivauii | قاعدة المشروع الفعلية |
| الاختبار | MSFactory-Testing | lwdoxnetioqtgmkloygp | بيئة اختبار منفصلة |

ملف legacy/api-config.js في Main وفرع preview كان يشير إلى مشروع الاختبار lwdoxnetioqtgmkloygp. لذلك لا يجوز نشر الحزمة نفسها إلى Production دون إعداد إنتاج مستقل ومتحقق منه.

### حالة migrations عند المراجعة

- مجلد supabase/migrations في Main يحتوي 73 ملف SQL.
- سجل MSFactory Production يحتوي 66 migration.
- سجل MSFactory-Testing يحتوي 70 migration.
- توجد فروق مهمة موثقة في [تقرير مطابقة Supabase الفعلي](SUPABASE-LIVE-RECONCILIATION-2026-11-26.md).
- migration صلاحيات الشاشة 20261125233000_backend_screen_permissions غير مطبقة على المشروعين؛ الدالة private.has_screen_access غير موجودة ولا توجد سياسات تستخدمها.
- Production لا يحتوي migration إصلاح أرباح الميزانية 20261125080000، وتعريف الدالة الحي ما زال يستخدم صيغة خاطئة لإشارة المصروفات مقارنة ببيئة الاختبار.
- تعريف view stock_on_hand في المشروعين لا يستخدم حتى الآن تقييم FIFO الموزع حسب المخزن كما في migration المحلية 202611240004.
- بعض آثار migrations غير المسجلة موجودة فعليًا؛ مثال: search_path لدوال استيراد Manager.io فارغ في المشروعين رغم غياب migration 20261125003000 من السجل.
- لا تستخدم db push ولا تطبق أي migration يدويًا قبل مطابقة schema والوظائف والسياسات والأرصدة، والحصول على موافقة صريحة للبيئة المستهدفة.

## 6. Cloudflare والنشر

- لم يتم تأكيد Cloudflare Account ID الخاص بـMSFactory بعد. اتصال Cloudflare المتاح في هذه الجلسة يعرض حسابًا يحتوي على Workers الخاصة بـGarment Factory فقط، ولا يعرض Worker باسم MSFactory؛ لذلك لا يجوز اعتباره حساب MSFactory.
- اسم Worker المعاينة في الإعدادات: msfactory-static-preview.
- اسم Worker الإنتاج في الإعدادات: msfactory.
- فرع المراجعة يطلب متغير GitHub Repository Variable باسم `MSFACTORY_CLOUDFLARE_ACCOUNT_ID` ليحمل رقم الحساب الذي يؤكده مالك الحساب، ثم يقارن به نتيجة `wrangler whoami`. لا يوضع رقم غير متحقق منه في ملفات المشروع.
- بناء التطبيق يتم عبر npm run build، ويخرج الملفات إلى dist ثم ينشرها Wrangler.
- Workflow الإنتاج يدوي ويتطلب تأكيد YES، وكان يسمح بفرع preview القديم.
- فرع preview كان متأخرًا عن Main بـ41 commit، كما أن إعداد Supabase الذي ينسخه build كان إعداد الاختبار.

فرع المراجعة الحالي يضيف حواجز تمنع النشر من فرع لا يحتوي أحدث Main، وتمنع نشر إعداد مشروع الاختبار إلى Worker الإنتاج. هذه الحواجز لا تنفذ أي نشر بحد ذاتها.

## 7. الاختبارات

- `tests/test_mobile_first_load_weight.py`: ميزانية التحميل الأولي، تطابق مفاتيح Cache، تغطية static module graph، وحواجز نشر Preview/Production.
- `tests/test_ui_ux_contract.py`: عقود الواجهة وصلاحيات الشاشة والتحقق من lazy rendering في سجل Manager History.

- آخر CI مسجل على Main بعد دمج PR20 كان ناجحًا.
- عند مراجعة PR، يجب أن يطابق CI أحدث head commit حرفيًا؛ أي نتيجة من commit سابق بعد force-push أو تحديث الفرع لا تُعد قبولًا للنسخة الحالية.
- آخر CI ناجح على فرع المراجعة قبل تحسين تحميل payload سجل 564 اختبار Python ناجحًا وتغطية 87.72%، إضافة إلى اختبارات PostgreSQL وRLS وDeno وفحوص الواجهة والبناء. يجب انتظار CI الخاص بآخر commit بعد كل تحديث.
- الاختبارات الحالية لا تعادل اختبارًا بصريًا شاملًا على متصفح حقيقي لكل الشاشات.
- يوجد تسجيل لقياسات بدء التشغيل في console تحت [MSFactory startup]، ويشمل sessionRestoreMs وauthAndContextMs وbootstrapRpcMs وemployeeDocumentSigningMs وlegacyMappingMs وdataReadAndMappingMs.

## 8. ما لا يجوز تغييره دون مراجعة مستقلة

- ترتيب ملفات CSS أو تحويلها إلى cascade layers.
- شكل الأزرار، الألوان، الخطوط، المسافات، RTL أو ترتيب الشاشات.
- صلاحية الحذف؛ تظل مستقلة عن صلاحية التعديل.
- قواعد المحاسبة، ترحيل الفواتير، عكس القيود، وتكلفة المخزون.
- سياسات RLS أو صلاحيات RPC.
- اتصال الإنتاج بقاعدة Supabase.
- إعدادات Cloudflare أو نشر Worker.

## 9. المراجع الحالية

- [تقرير تدقيق الأداء والواجهة](UI-PERFORMANCE-AUDIT-2026-11-26.md)
- [تقرير مطابقة Supabase الفعلي](SUPABASE-LIVE-RECONCILIATION-2026-11-26.md)
- [Cloudflare README](../cloudflare/README.md)
- [دليل migrations النشطة](../supabase/migrations/README.md)
- [مصفوفة الترحيل التاريخية](FEATURE-MIGRATION-MATRIX.md)
