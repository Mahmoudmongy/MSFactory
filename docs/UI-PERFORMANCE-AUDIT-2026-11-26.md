# تقرير تدقيق الأداء والواجهة — 26 نوفمبر 2026

**المستودع:** Mahmoudmongy/MSFactory  
**نطاق الفحص:** Main عند commit 55899008da46936625f123b7c9e5725db9a1f65a، مع مقارنة الفروع وطلبات الدمج، وقراءة metadata من مشروعي Supabase.  
**تنبيه:** هذه نتائج فحص مصدر وقياسات قاعدة البيانات. لم تتوفر جلسة متصفح مستخدم فعالة لإجراء CPU/network trace أو Lighthouse على هاتف حقيقي.

## 1. ملخص تنفيذي

تم العثور على أسباب تقنية قابلة للقياس يمكن أن تساهم في البطء:

1. RPC بدء التشغيل factory_load_bootstrap يجمع مجموعات الشركة في JSON واحد دون pagination لكل مجموعة.
2. سجل pg_stat_statements على مشروع MSFactory الإنتاجي أظهر 286 استدعاءً لـfactory_load_bootstrap، بمتوسط يقارب 1.09 ثانية وحد أقصى يقارب 2.37 ثانية لزمن قاعدة البيانات.
3. حزمة JavaScript الأولية تقارب 1.16 MB من ملفات المصدر غير المضغوطة، وملفات CSS المحملة تقارب 284 KB.
4. CSS cascade معقد: نحو 1,198 استخدامًا لـ!important، ونحو 96 selector تستخدم :has()، ورصد الفحص الثابت 146 حالة تضارب على مستوى selector/property بين ملفات CSS.
5. Service Worker كان يطلب الملفات المشتركة أكثر من مرة أثناء التثبيت بسبب تداخل CORE مع فحص مراجع الصفحات، واستخدام cache: reload.
6. Manager History كان ينفذ استعلام import_jobs عند جاهزية قاعدة البيانات حتى للمستخدمين غير الإداريين، كما كان renderer التفاصيل يحتوي مرجعًا غير صالح.
7. عارض استيراد Manager.io كان يحتوي regex مزدوج الهروب لا يطابق مجموعات أرقام التاريخ بالشكل المقصود.

## 2. قياسات JavaScript وCSS

### أكبر الملفات

| الملف | الحجم التقريبي من Git |
|---|---:|
| legacy/js/app.js | 605 KB |
| legacy/vendor/supabase-js.mjs | 231 KB |
| legacy/js/preview-ui.js | 75 KB |
| legacy/js/dashboard.js | 70 KB |
| legacy/css/preview-ui.css | 113 KB |
| legacy/css/style.css | 95 KB |
| legacy/css/tables.css | 60 KB |
| legacy/css/dashboard.css | 14 KB |

تجمع شجرة الاستيراد الثابتة لصفحة index نحو 1.16 MB JavaScript قبل ضغط النقل، وملفات CSS الخمسة المحملة نحو 284 KB. أضيفت في فرع المراجعة حدود regression مبدئية: 1.25 MB JavaScript و300 KB CSS و630 KB لملف app.js.

هذه الأرقام هي أحجام المصدر في Git وليست قياسًا لحجم النقل بعد gzip/Brotli، ولا تمثل وحدها زمن التنفيذ أو الرسم على جهاز فعلي.

## 3. CSS cascade

ترتيب CSS الحالي في index.html هو:

fonts.css → style.css → preview-ui.css → dashboard.css → tables.css

الفحص الثابت رصد:
- قرابة 1,198 استخدامًا لـ!important.
- قرابة 96 selector باستخدام :has().
- تكرار selectors بين ملفات CSS مع اختلافات في الخصائص، بما يشير إلى اعتماد كبير على ترتيب التحميل والـ overrides.

هذه التكرارات ليست كلها أخطاء؛ بعضها قد يكون مقصودًا للحفاظ على شكل الواجهة. لا ينبغي حذفها أو نقلها عشوائيًا.

### قرار السلامة البصرية

- لم يتم تعديل أي ملف CSS في فرع المراجعة.
- PR18 الذي يحول الملفات إلى CSS Layers لم يُدمج؛ الطبقات تغير أولوية القواعد العادية مقارنة بالقواعد غير الموضوعة داخل layer، وقد ينتج عنها اختلاف بصري.
- الخطوة الصحيحة هي تثبيت لقطات مرجعية للشاشات الأساسية والفرعية على Desktop وMobile، ثم معالجة كل مجموعة selectors مع مقارنة computed styles ولقطات الشاشة.

## 4. أداء Supabase

### زمن RPC بدء التشغيل

قراءة pg_stat_statements من مشروع MSFactory أظهرت:
- 286 استدعاءً لـfactory_load_bootstrap.
- متوسط زمن قاعدة البيانات يقارب 1,090.74 ms.
- أقصى زمن مسجل يقارب 2,369.73 ms.

هذا زمن تنفيذ/استجابة قاعدة البيانات المسجل، وليس زمن تحميل الصفحة كاملًا. زمن الصفحة يضاف إليه استعادة الجلسة، الشبكة، JSON parsing، تحويل البيانات، ورسم الواجهة.

### سبب بنيوي

الدالة factory_load_bootstrap تنشئ JSON aggregates لمجموعات تشمل الحسابات والأطراف والفواتير وسطورها والمقبوضات والمدفوعات والتخصيصات والقيود وسطور اليومية والأصناف والمتغيرات والمخزون والحركات وأوامر الإنتاج وتفاصيلها والموظفين والإعدادات. لا توجد حدود صفحات لكل مجموعة داخل RPC.

هذا يقلل عدد round trips لكنه يجعل حجم الاستجابة ووقت تجميعها يزدادان مع نمو تاريخ الشركة. لا يجوز حل المشكلة بوضع LIMIT عشوائي على الفواتير أو القيود؛ ذلك قد يفسد أرصدة التقارير وكشوف الحساب.

كما أظهر pg_stat_statements أن استعلام manager_import_staging سُجل له 46 استدعاءً بمتوسط يقارب 430 ms وحد أقصى يقارب 967 ms. شاشة Manager History كانت تجلب سجلات staging في صفحات 1,000 متتابعة وتجهز تفاصيل كل الصفوف داخل DOM. هذا الفرع يقلل الأعمدة المقروءة، ويخزن نص البحث بعد أول استخدام، ويؤجل بناء payload HTML حتى فتح التفاصيل. لكنه لا يحول الشاشة بعد إلى pagination تفاعلية؛ ما زال تحميل كل صفوف العملية قائمًا.

### القياس المطلوب قبل إعادة تصميم القراءة

- قياس حجم استجابة bootstrap وعدد الصفوف لكل مجموعة على حساب اختبار مصرح به.
- مقارنة RPC بزمن JSON mapping في read-bridge.
- فصل البيانات الضرورية للوحة البداية عن تفاصيل الشاشات التاريخية.
- استخدام ملخصات server-side للأرصدة والمؤشرات، وقراءات paginated عند فتح شاشة تفاصيل أو تقرير.
- إبقاء قواعد الرصيد والتقارير المحاسبية محسوبة من كامل البيانات، لا من عينة محدودة.

### ملاحظات تخزين الموظفين

loadBootstrap يطلب Signed URL لكل صورة مستند موظف للإداري باستخدام Promise.all. هذا قد يضيف عددًا كبيرًا من Storage requests إذا زاد عدد الموظفين. لم يكن عدد employee_profiles كبيرًا في الإحصاءات المتاحة، لذلك هو خطر نمو وليس سببًا مثبتًا للبطء الحالي.

## 5. Supabase Performance Advisor

أظهر Advisor على مشروع MSFactory:
- 61 foreign key غير مغطى بفهرس وفق قواعد Advisor.
- 2 تحذير RLS initplan.
- 12 مجموعة سياسات permissive متعددة على الجداول.
- 33 فهرسًا مصنفًا غير مستخدم في فترة الرصد.

لا تحذف الفهارس غير المستخدمة بناءً على هذا التقرير وحده؛ قد تكون مهمة لتقارير دورية أو بيانات قليلة الاستخدام. يجب مراجعة الأعمدة الأكثر استخدامًا في joins والقيود وقراءة EXPLAIN قبل إضافة/حذف الفهارس. كما يجب عدم دمج سياسات RLS دون إثبات تكافؤ شروط السماح والمنع.

### عدادات Sequential Scan الحالية

عدادات pg_stat_user_tables (تراكمية منذ آخر reset وليست قياسًا زمنيًا موحدًا) أظهرت:

| الجدول | seq_scan | seq_tup_read | estimated rows |
|---|---:|---:|---:|
| journal_entries | 3,695 | 1,916,913 | 964 |
| manager_import_postings | 122 | 312,439 | 3,070 |
| stock_movements | 587 | 189,263 | 444 |
| payments | 214 | 113,694 | 561 |
| invoices | 574 | 101,924 | 256 |
| items | 1,262 | 88,892 | 71 |

وجود seq_scan لا يعني تلقائيًا غياب الفهرس أو وجود خلل؛ بعض هذه الجداول صغيرة ولديها بالفعل فهارس company_id، وقد يختار PostgreSQL المسح الكامل لأنه أقل تكلفة. جدول manager_import_postings لديه فهرس مركب يبدأ بـjob_id ولا يظهر فهرس مستقل على company_id. المطلوب هو EXPLAIN (ANALYZE, BUFFERS) لاستعلامات التطبيق الفعلية قبل إضافة فهارس جديدة. جدول profiles سجل عدد scans كبيرًا جدًا رغم أن تقدير صفوفه واحد فقط؛ هذا يستحق مراجعة RLS/context lookups، لكنه ليس دليلًا بمفرده على أن حجم الجدول هو سبب البطء.

## 6. Service Worker

قبل التعديل:
- CORE كان يحمّل الصفحات والملفات الأساسية.
- PAGES كان يعيد تحميل الصفحات ثم يمسح مراجعها ويطلب الملفات مرة أخرى.
- fetchQuick يستخدم cache: reload، لذلك تكرار URL نفسه قد يتحول إلى طلب شبكة إضافي بدل الاستفادة من HTTP cache.

الإصلاح المقترح في هذا الفرع:
- in-flight Map لمنع أكثر من fetch لنفس URL.
- إعادة استخدام Cache API قبل الشبكة.
- جمع مراجع الصفحات في Set.
- اكتشاف mismatch كان موجودًا: index.html يطلب write-bridge.js?v=5 بينما CORE كان يخزن v6؛ تم توحيدهما إلى v6. كما تم توحيد error-log-panel.js?v=1 بعد اكتشاف أن CORE كان يخزنه دون رقم إصدار.
- رفع نسخ manager-history وmanager-local-import إلى v7 وv10، وإضافة supabase.js وaccount-storage.js وباقي dependencies الأساسية إلى CORE.
- اختبار graph ثابت للتأكد من أن كل static module dependency المطلوبة للتشغيل الأولي موجودة في direct page assets أو CORE.
- رفع إصدار Service Worker إلى factory-v210.

لم يتغير سلوك fetch الخاص ببيانات API؛ لا يتم تخزين استجابات API أو بيانات المصادقة.

## 7. عيوب واجهة مثبتة

### Manager History
- renderer التفاصيل كان يستدعي activeJob.window.arError(report, ...)؛ activeJob.window وreport غير معرفين في هذا السياق.
- إصلاح الفرع يستعمل jobReport(activeJob).
- قراءة import_jobs أصبحت مقتصرة على سياق owner/admin، وبأعمدة محددة بدل select("*").
- تفاصيل كل سجل أصبحت lazy-render عند فتح عنصر details، مع cache لنص البحث وتجميع الصفوف في مرور واحد؛ هذا يقلل DOM/HTML المبدئي على الشاشات التي تحتوي آلاف السجلات.

### Manager Import
- regex التاريخ كان يحتوي double escaping، فلا يطابق ISO date كما هو مقصود.
- إصلاح الفرع يعيد regex إلى digit groups الصحيحة.

## 8. التوثيق وتعارض بيئات النشر

- README وPLAN وDEPLOY-AR وDEPLOY-CLOUDFLARE-AR كانت تصف مسار FastAPI/Containers رغم أن build الحالي ينشر legacy PWA كـ Workers Static Assets.
- supabase/migrations/README كان يصف 66 ملفًا، بينما المجلد الحالي يحتوي 73 ملف SQL.
- FEATURE-MIGRATION-MATRIX يذكر pagination لكل قراءات الشركة، وهذا غير صحيح بالنسبة إلى factory_load_bootstrap.
- إعدادات ومستندات سابقة تضمنت رقمي Cloudflare مختلفين (b104119c82a95a362525a2c1467cf7e0 وd6d9e923e57e3b039156162fc231617e) دون إثبات أن أيًا منهما هو حساب MSFactory. الحساب الذي أمكن الوصول إليه عبر اتصال Cloudflare الحالي يعرض Workers خاصة بـGarment Factory فقط، ولا يعرض Worker باسم MSFactory؛ كما أن الرقم الآخر غير متاح ضمن الحسابات المرتبطة حاليًا. لذلك أزيلت الأرقام الثابتة من Workflows، وأصبح النشر يتطلب متغير GitHub `MSFACTORY_CLOUDFLARE_ACCOUNT_ID` بعد تأكيده من مالك حساب MSFactory.
- تم التحقق من وجود مشروع MSFactory الإنتاجي wgdldjvmjrvpzqivauii ومشروع MSFactory-Testing lwdoxnetioqtgmkloygp.
- legacy/api-config.js في Main وفرع preview يشير إلى مشروع الاختبار.
- فرع preview متأخر عن Main بـ41 commit، وWorkflow الإنتاج يقبل هذا الفرع فقط.
- migrations المحلية 73، الإنتاجية 66، الاختبارية 69. Migration PR20 الخاصة بصلاحيات الشاشة غير موجودة في سجل أي من المشروعين وقت المراجعة.

أضيفت في فرع المراجعة حواجز في Workflows لمنع نشر فرع لا يحتوي أحدث Main، ومنع نشر إعداد مشروع الاختبار إلى Worker الإنتاج. لم يتم تشغيل أي Workflow نشر.

## 9. ما تم تغييره في فرع المراجعة

- إزالة تكرار تنزيل الملفات أثناء تثبيت Service Worker، وتوحيد query versions وإكمال module dependencies المخزنة دون اتصال.
- إصلاح renderer شاشة Manager History.
- منع استعلام سجل Manager History للمستخدمين غير الإداريين، وتقليل الأعمدة المقروءة، وتأجيل بناء HTML لتفاصيل السجلات حتى فتحها.
- إصلاح regex تاريخ Manager.io.
- إضافة اختبارات regression لأحجام المصدر وترتيب CSS وService Worker وعيوب Manager.
- إضافة حواجز أمان لنشر Preview/Production.
- تصحيح تعليقات الكود التي كانت تخلط بين الطابور المتسلسل داخل الذاكرة والطابور الدائم دون اتصال.
- تصحيح/إضافة التوثيق المركزي.

لم يتم تعديل CSS أو شكل الشاشات، ولم يتم تطبيق migration أو نشر Worker.

## 10. الخطوات التالية

1. تشغيل CI كاملًا على PR هذا الفرع.
2. إجراء اختبار تفاعلي على Preview بعد مزامنة فرع النشر مع Main، باستخدام حسابات اختبار وأدوار مختلفة.
3. أخذ CPU/network trace ولقطات للشاشات على هاتف فعلي وجهاز Desktop.
4. تصميم pagination/summary architecture لـfactory_load_bootstrap دون إسقاط تاريخ محاسبي.
5. مراجعة 61 foreign key index وفق EXPLAIN وبيانات الاستخدام.
6. تجهيز إعداد إنتاج منفصل لـSupabase ومصالحة migrations قبل أي نشر.
7. تنفيذ CSS cleanup في PR مستقل بعد تثبيت visual baseline.
