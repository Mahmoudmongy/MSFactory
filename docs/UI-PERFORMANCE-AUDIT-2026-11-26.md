# تقرير تدقيق الأداء والواجهة — 26 نوفمبر 2026

**المستودع:** Mahmoudmongy/MSFactory  
**نطاق الفحص:** Main عند commit 55899008da46936625f123b7c9e5725db9a1f65a، مع مقارنة الفروع وطلبات الدمج، وقراءة metadata من مشروعي Supabase.  
**تنبيه:** هذه نتائج فحص مصدر وقياسات قاعدة البيانات. لم تتوفر جلسة متصفح مستخدم فعالة لإجراء CPU/network trace أو Lighthouse على هاتف حقيقي.

## 1. ملخص تنفيذي

تم العثور على أسباب تقنية قابلة للقياس يمكن أن تساهم في البطء:

1. RPC بدء التشغيل factory_load_bootstrap يجمع مجموعات الشركة في JSON واحد دون pagination لكل مجموعة.
2. سجل pg_stat_statements على مشروع MSFactory الإنتاجي أظهر، منذ 21 نوفمبر 2026 22:05:41 UTC، عدد 286 استدعاءً لـfactory_load_bootstrap بمتوسط 1,090.74 ms وحد أقصى 2,369.73 ms. في الاختبار: 40 استدعاءً بمتوسط 133.39 ms وحد أقصى 299.65 ms.
3. حزمة JavaScript الأولية تقارب 1.16 MB من ملفات المصدر غير المضغوطة، وملفات CSS المحملة تقارب 284 KB.
4. CSS cascade معقد: 1,198 استخدامًا لـ!important، و116 occurrence لـ:has() ضمن 90 selector فريدًا. الفحص البنيوي الموسع وجد 156 selector تتكرر عبر أكثر من ملف، و330 زوج selector/property بقيم مختلفة. هذه تشمل overrides مقصودة داخل media queries، وليست كلها أخطاء.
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

### فرق حجم البيانات بين Production وTesting

تقديرات pg_stat_user_tables وقت الفحص:

| الجدول | Production | Testing |
|---|---:|---:|
| invoices | 256 | 7 |
| payments | 561 | 2 |
| journal_entries | 964 | 13 |
| journal_lines | 2,663 | 31 |
| manager_import_postings | 3,070 | 0 |
| manager_import_staging | 3,780 (7.2 MB) | 0 (40 KB) |
| stock_movements | 444 | 15 |
| items | 71 | 3 |
| work_orders | 28 | 2 |

هذا الفارق يفسر جزءًا مهمًا من فرق زمن bootstrap بين البيئتين؛ اختبار الأداء على قاعدة Testing الصغيرة وحدها لا يمثل Production.

### سبب بنيوي

الدالة factory_load_bootstrap تنشئ JSON aggregates لمجموعات تشمل الحسابات والأطراف والفواتير وسطورها والمقبوضات والمدفوعات والتخصيصات والقيود وسطور اليومية والأصناف والمتغيرات والمخزون والحركات وأوامر الإنتاج وتفاصيلها والموظفين والإعدادات. لا توجد حدود صفحات لكل مجموعة داخل RPC.

هذا يقلل عدد round trips لكنه يجعل حجم الاستجابة ووقت تجميعها يزدادان مع نمو تاريخ الشركة. لا يجوز حل المشكلة بوضع LIMIT عشوائي على الفواتير أو القيود؛ ذلك قد يفسد أرصدة التقارير وكشوف الحساب.

كما أظهر pg_stat_statements أن استعلام manager_import_staging سُجل له 46 استدعاءً بمتوسط 429.86 ms وحد أقصى 966.55 ms. جدول Production يحتوي نحو 3,780 صفًا وحجمه 7.2 MB، بينما Testing لا يحتوي صفوف staging. الفهرس المركب ix_manager_import_staging_company_job موجود ويُستخدم (84 scan في Production)، لذلك لا يوجد دليل على أن غياب هذا الفهرس هو السبب. الشاشة كانت تجلب payload JSON لكل السجلات حتى عندما لا يفتح المستخدم التفاصيل. في أحدث تحديث لفرع المراجعة أصبح التحميل الأولي يقرأ metadata فقط؛ payload يُقرأ عند فتح التفاصيل، أو عند البحث النصي الذي يحتاج فحص payload كاملًا. يظل تحميل metadata لجميع صفوف العملية قائمًا في صفحات 1,000؛ pagination تفاعلية مستقلة ما زالت خطوة لاحقة.

### القياس المطلوب قبل إعادة تصميم القراءة

- قياس حجم استجابة bootstrap وعدد الصفوف لكل مجموعة على حساب اختبار مصرح به.
- مقارنة RPC بزمن JSON mapping في read-bridge.
- فصل البيانات الضرورية للوحة البداية عن تفاصيل الشاشات التاريخية.
- استخدام ملخصات server-side للأرصدة والمؤشرات، وقراءات paginated عند فتح شاشة تفاصيل أو تقرير.
- إبقاء قواعد الرصيد والتقارير المحاسبية محسوبة من كامل البيانات، لا من عينة محدودة.

### ملاحظات تخزين الموظفين

loadBootstrap يطلب Signed URL لكل صورة مستند موظف للإداري باستخدام Promise.all. هذا قد يضيف عددًا كبيرًا من Storage requests إذا زاد عدد الموظفين. لم يكن عدد employee_profiles كبيرًا في الإحصاءات المتاحة، لذلك هو خطر نمو وليس سببًا مثبتًا للبطء الحالي.

## 5. Supabase Performance Advisor

أظهر Advisor على المشروعين:
- 61 foreign key غير مغطى بفهرس وفق قواعد Advisor.
- 2 تحذير RLS initplan.
- 12 مجموعة سياسات permissive متعددة على الجداول.
- 33 فهرسًا مصنفًا غير مستخدم في Production و36 في Testing.
- 5 جداول عليها RLS دون policies، و53 دالة SECURITY DEFINER قابلة للاستدعاء من authenticated، وتحذير واحد لتعطيل Leaked Password Protection.
- فحص pg_proc أكد أن 65 دالة SECURITY DEFINER في كل مشروع لديها search_path مضبوطًا صراحةً؛ وجميع الـ53 دالة القابلة للاستدعاء من authenticated تحتوي في جسمها على علامة مباشرة لفحص auth/permission.
- الجداول الخمسة التي لا تحتوي policies لا تمنح authenticated صلاحيات SELECT أو INSERT أو UPDATE أو DELETE؛ لذلك لا تضف policies لها آليًا.
هذه التحذيرات لا تعني تلقائيًا وجود ثغرة: بعض الجداول داخلية، وبعض الدوال RPC مصممة لاستدعاء authenticated مع فحص هوية الشركة والصلاحيات. يجب مراجعة كل دالة وسياسة على حدة، وعدم إلغاء EXECUTE أو حذف فهارس جماعيًا.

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

### تكرار تعريفات بعض الشاشات

في لقطة Main التاريخية عند commit `55899008`، رصد التدقيق 19 اسم دالة/إسناد متعدد التعريف، بينها عشرة screen builders مكررة: `vStock` و`vBank` و`vSet` و`vProd` و`vTl` و`vJe` و`vEmp` و`vAi` و`vCoa` و`vParty`. **معالجة PR31 الحالية:** نُقلت عارضات هذه الشاشات إلى وحدات `legacy/js/ui/screens/`، وأصبحت نقاط الدخول في `app.js` wrappers قصيرة تستدعي العارضات الجديدة؛ ويثبت `test_live_screen_definitions_keep_their_entry_points` وجود هذه المداخل. ما زالت سلاسل wrappers أخرى مثل `enh` و`applyPref` و`nav` و`addL` و`addF` و`drawL` و`localAssistantAnswer` و`updateColumnChooserLanguage` تحتاج مراجعة منفصلة قبل حذف أي تعريفات متتابعة. هذه نتيجة فحص مصدر وليست بديلًا عن اختبارات التفاعل والاختبار البصري على الهاتف والكمبيوتر.

### Manager History
- renderer التفاصيل كان يستدعي activeJob.window.arError(report, ...)؛ activeJob.window وreport غير معرفين في هذا السياق.
- إصلاح الفرع يستعمل jobReport(activeJob).
- قراءة import_jobs أصبحت مقتصرة على سياق owner/admin، وبأعمدة محددة بدل select("*").
- تفاصيل كل سجل أصبحت lazy-fetch من Supabase وlazy-render عند فتح عنصر details؛ البحث النصي يحمل payload عند الحاجة فقط، مع cache لنص البحث وتجميع الصفوف في مرور واحد.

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
- migrations المحلية 73، الإنتاجية 66، الاختبارية 70. Migration صلاحيات الشاشة غير موجودة في أي سجل، كما أن الدالة الخاصة بها غير موجودة في live schema.
- Migration إصلاح أرباح الميزانية موجودة في Testing فقط؛ Production ما زال يحسب المصروفات بعكس الإشارة الصحيحة.
- تعريف stock_on_hand الحي في المشروعين لا يستخدم تقييم المخزون حسب المخزن؛ migration المحلية الخاصة بذلك غير موجودة في السجل.
- Migration أقل صلاحية لجدول runtime_errors مطبقة في Testing فقط؛ Production ما زال يمنح authenticated صلاحية INSERT وUPDATE على الجدول.
- تفاصيل المطابقة مثبتة في docs/SUPABASE-LIVE-RECONCILIATION-2026-11-26.md.

أضيفت في فرع المراجعة حواجز في Workflows لمنع نشر فرع لا يحتوي أحدث Main، ومنع نشر إعداد مشروع الاختبار إلى Worker الإنتاج. لم يتم تشغيل أي Workflow نشر.

## 9. ما تم تغييره في فرع المراجعة

- إزالة تكرار تنزيل الملفات أثناء تثبيت Service Worker، وتوحيد query versions وإكمال module dependencies المخزنة دون اتصال.
- إصلاح renderer شاشة Manager History.
- منع استعلام سجل Manager History للمستخدمين غير الإداريين، وقراءة metadata فقط أولًا، وتحميل payload عند فتح التفاصيل أو استخدام البحث التفصيلي.
- إصلاح regex تاريخ Manager.io.
- إضافة اختبارات regression لأحجام المصدر وترتيب CSS وService Worker وعيوب Manager.
- إضافة حواجز أمان لنشر Preview/Production.
- تحميل Manager History metadata أولًا، وتأجيل payload JSON حتى فتح التفاصيل أو طلب البحث الكامل، مع تحديث إصدار ملفه في الصفحة وService Worker.
- تصحيح تعليقات الكود التي كانت تخلط بين الطابور المتسلسل داخل الذاكرة والطابور الدائم دون اتصال.
- تصحيح/إضافة التوثيق المركزي.

لم يتم تعديل CSS أو شكل الشاشات، ولم يتم تطبيق migration أو نشر Worker.

## 10. الخطوات التالية

1. تشغيل CI كاملًا على PR هذا الفرع؛ آخر تشغيل ناجح عند commit 474a941 سجل 565 اختبار Python ناجحًا وتغطية 87.72%.
2. إجراء اختبار تفاعلي على Preview بعد مزامنة فرع النشر مع Main، باستخدام حسابات اختبار وأدوار مختلفة.
3. أخذ CPU/network trace ولقطات للشاشات على هاتف فعلي وجهاز Desktop.
4. تصميم pagination/summary architecture لـfactory_load_bootstrap دون إسقاط تاريخ محاسبي.
5. مراجعة 61 foreign key index وفق EXPLAIN وبيانات الاستخدام.
6. تجهيز إعداد إنتاج منفصل لـSupabase ومصالحة migrations قبل أي نشر.
7. تنفيذ CSS cleanup في PR مستقل بعد تثبيت visual baseline.


## 12. متابعة PR31 — 26 نوفمبر 2026

هذه الإضافة تفصل قياسات baseline التاريخية أعلاه عن حالة فرع إعادة بناء الواجهة الحالي.

- أزيلت الأصول preview.html وlegacy/js/preview-ui.js وlegacy/css/preview-ui.css من فرع PR31، وحُذفت مراجعها من index.html وService Worker.
- القائمة الجانبية النشطة أصبحت renderer واحدًا في legacy/js/ui/sidebar.js؛ ترتيب الشاشات يُحفظ محليًا بمفتاح ms-factory-sidebar-order-v2، بينما صلاحيات إظهار الشاشات تظل محفوظة على مستوى الشركة.
- وحدات الشاشات موجودة في legacy/js/ui/screens/، بما فيها لوحة المعلومات التي نُقلت من legacy/js/dashboard.js إلى legacy/js/ui/screens/dashboard.js. تنسيقها في legacy/css/screens/dashboard.css.
- ترتيب CSS الحالي: fonts.css → style.css → css/screens/dashboard.css → tables.css → msfactory-rebuild.css → dialogs.css.
- حجم مصادر CSS المحملة حاليًا نحو 198,297 حرفًا، مقابل نحو 284 KB في قياس baseline؛ أي انخفاض تقريبي 30%. هذا قياس مصدر قبل ضغط النقل، وليس قياس Lighthouse.
- ملف msfactory-rebuild.css يحتوي قواعد المكونات النشطة والطباعة التي نُقلت من stylesheet المعاينة، ولا يعيد تحميل واجهة المعاينة القديمة.
- إصدار PWA الحالي في الفرع: factory-v255.
- آخر CI ناجح على كود PR31 الحالي: التشغيل 1798 (`45892724454`) على commit `417a0d6ad33b6f8e221250f0ba7aa77ee75e6907`: **613 اختبار Python ناجحًا، دون إخفاقات، وتغطية 87.72%**، مع نجاح بناء Cloudflare Static Assets وفحوص ES Modules وSupabase/PostgreSQL وRLS على قاعدة مؤقتة.
- أزيل تعريف `factoryDelRef` المكرر من `app.js` مع إبقاء نسخة واجهة واحدة في `ui/enhancements.js`، وتحديث مرجع التطبيق إلى `app.js?v=222` وService Worker إلى `factory-v255`.
- نُقلت helpers مراجعة المستندات والأطراف (`partyPhone`, `partnerReferenceExists`, `unlinkedPartyRows`, `unlinkedPartyReview`) وتعريفات المساعدة المرتبطة بها إلى `ui/screens/documents.js`، وأزيلت نسخها المكررة من `app.js`.
- أضيف اختبار يجمع scripts الكلاسيكية المحملة من `index.html` ويمررها إلى `node --check` للتحقق من صحة النطاق المعجمي العام وعدم تكرار تعريفات `const`، مع اختبارات ملكية تمنع عودة التكرار. هذا تحقق آلي للمصدر والعقود، وليس اختبارًا بصريًا.
- لم يُنفذ نشر إلى Cloudflare أو تغيير في Supabase، ولم يُدمج PR31. Main الإنتاجي يظل كما هو حتى مراجعة واعتماد الدمج.
- لا تزال app.js وملفا style.css وtables.css يحملان منطقًا وقواعد مشتركة قديمة؛ لم يُدّعَ استبدالها بالكامل. استكمال تفكيك runtime والتنظيف البصري يتطلب اختبارات مقارنة للشاشات على Desktop وMobile.
- المفتاح القديم ms-factory-preview-ui-v1 باقٍ فقط لعملية ترحيل تفضيلات لوحة المعلومات المحفوظة محليًا؛ لا توجد أي إشارة تحميل إلى ملفات preview-ui.


## ملحق — تدقيق CSS على فرع إعادة البناء PR #31

أُعيد فحص ملفات CSS على الفرع `feature/msfactory-ui-rebuild-20261126` بعد فصل عارضات الشاشات:

| الملف | الحجم | عدد الأصناف (selectors) |
|---|---:|---:|
| `legacy/css/style.css` | 95,162 bytes | 166 |
| `legacy/css/tables.css` | 53,321 bytes | 95 |
| `legacy/css/msfactory-rebuild.css` | 29,339 bytes | 108 |
| `legacy/css/dialogs.css` | 3,526 bytes | 18 |
| `legacy/css/screens/dashboard.css` | 15,377 bytes | 64 |

- يوجد 229 اسم class فريدًا في الملفين القديمين، مقابل 170 في مجموعة CSS الجديدة، مع 180 selector قديمًا لا يقابله selector بالاسم نفسه في CSS الجديد.
- الفحص الساكن لملفات التطبيق والشاشات وجد استمرار استخدام مجموعات من هذه الأصناف القديمة، خصوصًا `fc-*` و`doc-row-*` و`factory-search-*` و`factory-confirm-*` وأصناف الفلاتر واختيار الأعمدة.
- هذه الأرقام تقيس أسماء selectors ولا تثبت وحدها أن كل selector مستخدم؛ لكنها تكفي لإثبات أن حذف الملفين دون ترحيل واختبار سيحمل مخاطرة كسر تنسيقات مكونات قائمة.
- مسح نصي أوسع لملفات `index.html` و`auth.html` و`change-password.html` وملفات JavaScript الخاصة بالتطبيق ووحدات الشاشات ولوحات الإدارة وجد **136 من أصل 180** اسم class قديمًا يظهر حرفيًا في المصدر؛ ولم يجد 44 اسمًا في الملفات التي شملها المسح. هذا ليس إثباتًا بأن الـ136 كلها تظهر في كل مسار تشغيل، ولا بأن الـ44 غير مستخدمة؛ لذلك لا يُحذف أي selector اعتمادًا على غياب النص وحده.
- إصدار Service Worker الحالي على الفرع هو `factory-v255`.

**القرار:** إبقاء الملفين القديمين مؤقتًا، ونقل الأنماط المطلوبة إلى CSS الجديد بمراجعة المكوّنات، ثم استخدام اختبار تغطية selectors واختبار متصفح قبل حذف الملفات ومراجعها.


## متابعة تجربة الاستخدام المتجاوبة — PR #31

تمت مراجعة قواعد الواجهة التي تتحكم في البطاقات وحقول النماذج، ونُفذت التغييرات التالية على فرع المعاينة:

- شاشة الملخص: الإبقاء على بطاقاتها في عمودين على عروض الهواتف القياسية، والتحول إلى عمود واحد فقط عند عرض 340px أو أقل، مع زيادة الحد الأدنى لارتفاع البطاقة وضبط التفاف الأرقام والعناوين.
- لوحة المعلومات: زيادة المساحة الرأسية لبطاقات مؤشرات الأداء، وضبط أحجام النصوص والتفافها، ومنع تجاوز النص حدود البطاقة.
- النماذج: استبدال محاذاة أسفل الصفوف بمحاذاة ممتدة، وتوحيد ارتفاع حقول الإدخال والاختيار، وحجز مساحة متسقة لعناوين الحقول متعددة الأسطر.
- فترة لوحة المعلومات: إزالة تعارض تعريف Grid وFlex لحقول التاريخ واستبدالهما بتعريف Grid واحد مع تكديس عمودي على الشاشات الضيقة.
- أضيف الملف `tests/test_mobile_ui_layout_contract.py` لاختبار عقود هذه القواعد. هذه اختبارات مصدر/CSS وليست بديلًا عن اختبار المتصفح.

**حالة التحقق:** CI السابق لتلك التغييرات نجح على commit `225e2a0`، لكن يلزم تشغيل CI جديد على الرأس بعد التغييرات أعلاه. رابط المعاينة المعزولة: https://msfactory-static-preview.mahmoud-mongi86.workers.dev. لم يتم التحقق بصريًا من كل الشاشات عبر متصفح فعلي في هذه الجلسة؛ لذلك يظل اختبار Desktop/Mobile البصري شرطًا مفتوحًا قبل اعتماد التصميم أو الدمج.
