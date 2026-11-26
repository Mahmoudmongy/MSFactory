# دليل MSFactory — مرجع المشروع الحالي

**آخر مراجعة:** 26 نوفمبر 2026  
**المستودع:** Mahmoudmongy/MSFactory  
**فرع المصدر المعتمد:** main  
**آخر commit في Main بعد دمج الإصلاحات:** a0434faa7f84b6142b17aa293efa9b172452168c

> **تحديث الحالة — 26 نوفمبر 2026:** تم دمج PR #21 و#24 و#25 و#26 و#27 في Main. أُغلق PR #22 و#23 باعتبارهما نسختين قديمتين مستبدلتين. آخر Main هو `a0434faa7f84b6142b17aa293efa9b172452168c`. الأقسام والجداول أدناه تحتفظ أيضًا بلقطة التدقيق الأصلية عند commit `55899008`؛ أي حالة موسومة بأنها «عند المراجعة» هي حالة تاريخية وليست قائمة الفروع الحية.
>
> CI للنسخة المدمجة عبر PR #27: **575 اختبارًا ناجحًا، وتغطية 87.72%**، مع نجاح بناء Static Assets وفحوص ES Modules وPostgreSQL/RLS على قاعدة مؤقتة. لم تُطبّق أي migrations على Supabase الحية، ولم تُعدّل بياناتها، ولم يحدث نشر إلى Cloudflare أو Production.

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
| Main | المصدر المعتمد؛ آخر commit هو `a0434faa7f84b6142b17aa293efa9b172452168c` |
| PR17 | مدمج |
| PR19 | مدمج؛ يتضمن إظهار الحسابات ذات النشاط الفعلي، سجل التدقيق، وصلاحيات الشاشة |
| PR20 | مدمج؛ يضيف فرض صلاحيات الشاشة في RLS وRPC |
| PR21 | مدمج؛ تحسين الاستقرار وPWA وقيود النشر والتوثيق |
| PR24 | مدمج؛ حصر سجل التدقيق في المالك والمدير |
| PR25 | مدمج؛ إصلاح توقيت تسجيل لوحة المعلومات في القائمة الجانبية |
| PR26 | مدمج؛ توحيد قائمة شاشات صلاحيات الموظف مع عقد قاعدة البيانات |
| PR27 | مدمج؛ حفظ ظهور الشاشات على مستوى الشركة وتطبيق صلاحيات الكتابة |
| PR31 | مفتوح كمسودة؛ إزالة واجهة المعاينة القديمة، الحفاظ على ترتيب Main وهوية MSFactory، ونقل الشاشات إلى وحدات UI منفصلة؛ لم يُدمج ولم يُنشر |
| PR22 وPR23 | مغلقان كنسخ قديمة مستبدلة بعد إعادة التطبيق والدمج عبر PR27 |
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
- **preview.html وpreview-ui.js وpreview-ui.css**: أصول واجهة المعاينة القديمة؛ أزيلت من فرع PR31، ولا تُستخدم كنقطة دخول أو ضمن Service Worker.

### ملفات CSS وترتيبها

يحمّل index.html الملفات بهذا الترتيب:

1. legacy/css/fonts.css
2. legacy/css/style.css
3. legacy/css/screens/dashboard.css
4. legacy/css/tables.css
5. legacy/css/msfactory-rebuild.css
6. legacy/css/dialogs.css

ترتيب التحميل جزء من السلوك الحالي؛ msfactory-rebuild.css يُحمّل بعد ملفات الأساس والجداول ليحتوي overrides ومكونات UI النشطة. preview-ui.css أزيل. لا تنقل القواعد إلى @layer أو تحذف selectors متكررة أخرى قبل تثبيت لقطات مرجعية واختبارات مقارنة على الشاشات الرئيسية والموبايل.

### ملفات JavaScript الأساسية

- **app.js**: runtime التطبيق، الحالة المشتركة، وظائف النماذج والعمليات، وربط الشاشات؛ لا يُعامل كملف شاشة مستقل.
- **ui/sidebar.js**: renderer القائمة الجانبية الأساسية في Main وترتيب الشاشات المحلي عبر ms-factory-sidebar-order-v2.
- **ui/screens/*.js**: وحدات render مستقلة للشاشات؛ تُحمّل مباشرة من index.html وتستخدم wrappers صغيرة في app.js.
- **ui/screens/dashboard.js**: شاشة لوحة المعلومات والتنبيهات؛ تُحمّل بعد app.js لأنها تسجل الشاشة وتضيف بيانات التنبيه للصفحة الرئيسية.
- **preview-ui.js**: أزيل من فرع PR31؛ لا يوجد override ثانٍ للقائمة أو الشاشات.
- **css/screens/dashboard.css**: تنسيقات شاشة لوحة المعلومات.
- **auth-bootstrap.js**: استعادة الجلسة وتهيئة سياق المستخدم.
- **supabase.js**: عميل Supabase، سياق الشركة، وقراءة bootstrap.
- **database-first.js**: تحميل الحالة من قاعدة البيانات وتركيب write bridge.
- **read-bridge.js**: تحويل بيانات Supabase إلى نموذج الحالة الذي تستخدمه الشاشات.
- **write-bridge.js**: ربط دوال الحفظ القديمة بعمليات Supabase.
- **write-bridge-queue.mjs**: ترتيب عمليات الكتابة في طابور داخل الذاكرة؛ ليس طابورًا دائمًا يعمل دون اتصال.
- **legacy/vendor/supabase-js.mjs**: نسخة مجمعة محلية من Supabase JS، والإصدار المقفل في cloudflare/package-lock.json هو 2.119.2؛ يُعاد توليدها عبر scripts/vendor_supabase.sh عند تحديث الحزمة.
- **manager-history.js** و**manager-local-import.js**: شاشة استيراد Manager.io وسجلها؛ التحميل الأولي يقرأ metadata فقط، ويجلب payload عند فتح التفاصيل أو عند البحث النصي، ثم يرسم HTML عند الحاجة.
- **audit-trail.js** و**error-tracker.js** و**error-log-panel.js** و**lifecycle.js**: سجل التدقيق، تتبع الأخطاء، لوحة الأخطاء، ودورة حياة التطبيق.

ملاحظة ترحيل: يحتفظ dashboard module بمفتاح ms-factory-preview-ui-v1 فقط لقراءة تفضيلات لوحة المعلومات القديمة مرة واحدة وترحيلها إلى ms-factory-dashboard-v1؛ لا يعني ذلك استمرار تحميل واجهة المعاينة. ما زالت style.css وtables.css ملفات أساس مشتركة وتحتاج استبدالًا تدريجيًا بعد اختبارات بصرية.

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

تم دمج حواجز النشر الواردة في PR21 في Main. وهي تمنع النشر من فرع لا يحتوي أحدث Main، وتمنع نشر إعداد مشروع الاختبار إلى Worker الإنتاج، وتتحقق من تطابق حساب Cloudflare مع `wrangler whoami`. هذه الحواجز لا تنفذ أي نشر بحد ذاتها.

## 7. الاختبارات

- `tests/test_mobile_first_load_weight.py`: ميزانية التحميل الأولي، تطابق مفاتيح Cache، تغطية static module graph، وحواجز نشر Preview/Production.
- `tests/test_ui_ux_contract.py`: عقود الواجهة وصلاحيات الشاشة والتحقق من lazy rendering في سجل Manager History.

- آخر CI مسجل على Main بعد دمج PR20 كان ناجحًا.
- عند مراجعة PR، يجب أن يطابق CI أحدث head commit حرفيًا؛ أي نتيجة من commit سابق بعد force-push أو تحديث الفرع لا تُعد قبولًا للنسخة الحالية.
- آخر CI ناجح على PR31: التشغيل 1798 (`45892724454`) اجتاز **613 اختبار Python** وتغطية **87.72%**، إضافة إلى فحوص البناء وJavaScript وSupabase/PostgreSQL وRLS وDeno.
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


## حالة إعادة بناء الواجهة — PR #31 (26 نوفمبر 2026)

هذه الحالة تخص فرع تطوير غير مدمج، ولا تغيّر حقيقة أن `main` هو مصدر الكود المعتمد:

- **PR:** #31 — `feature/msfactory-ui-rebuild-20261126`، مفتوح كـ Draft.
- يظل PR #29 وPR #30 مفتوحين وغير مدمجين. فرع PR #31 متفرع من Main بشكل مستقل ولا يحتوي تاريخ commits الخاص بهما؛ لا تدمج PR #29 أو #30 تلقائيًا قبل مراجعة التداخل مع إعادة البناء.
- **آخر commit للكود والاختبارات الذي اجتاز CI:** `417a0d6ad33b6f8e221250f0ba7aa77ee75e6907` (run 1798). تبعته تحديثات توثيقية فقط؛ اجتاز الرأس التوثيقي `88fa6f2aaed65bf1151bd83f22d947656e3a08fc` أيضًا CI رقم 1800، ولم تتغير ملفات التطبيق بعد commit الكود.
- **CI:** نجاح؛ 613 اختبارًا ناجحًا، دون إخفاقات، وتغطية 87.72% (run 1800)، مع نجاح فحوص Supabase/PostgreSQL وRLS على قاعدة مؤقتة.
- **إصدارات الأصول:** `app.js?v=222`، `ui/enhancements.js?v=4`، `ui/screens/parties.js?v=2`، وService Worker `factory-v255`.
- أُزيلت أصول المعاينة القديمة `preview.html` و`preview-ui.js` و`preview-ui.css` من مسار الواجهة، ونُقلت عارضات الشاشات إلى وحدات مستقلة.
- أُعيدت تبعيات runtime التي تحتاجها الشاشات بعد الفصل، ونُقلت عمليات حفظ الحسابات والمخازن وعكس الحركات إلى طبقة التطبيق. واجهة التأكيد الآمن `factoryDelRef` بقيت في `ui/enhancements.js`، والتنفيذ `undoRef` في `app.js`. كما نُقلت helpers مراجعة المستندات والأطراف إلى `ui/screens/documents.js`، وأزيلت تعريفاتها المكررة من `app.js`؛ واختبار CI يجمع scripts الكلاسيكية للتحقق من عدم تعارض تعريفات `const` العامة.
- **غير مكتمل:** `legacy/css/style.css` و`legacy/css/tables.css` ما زالا محملين؛ لا تحذفهما قبل ترحيل الأصناف التي ما زالت تعتمد عليهما وإجراء اختبار بصري فعلي.
- لم يُنشر Preview أو Production من هذا الفرع، ولم تُعدّل قاعدة البيانات أو بياناتها، ولم يحدث دمج إلى Main.

**شرط الإكمال:** استكمال ترحيل CSS القديم، ثم التحقق البصري على Desktop وMobile، وبعدها مراجعة PR مستقلّة قبل أي دمج أو نشر بموافقة صريحة.
