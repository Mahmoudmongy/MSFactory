# سجل تنفيذ: سجل التدقيق وتحرير المستندات وإعادة تصميم الواجهة

**الحالة:** IN_PROGRESS  
**التاريخ:** 1 ديسمبر 2026  
**المستودع:** Mahmoudmongy/MSFactory  
**Baseline:** bc5251840586414af4abd85d6bec6051fd7ada61  
**فرع العمل:** feat/audit-editable-documents-ui-overhaul-20261201

## طلب المستخدم
تفعيل التراجع عن الحركة وحذفها من سجل التدقيق أمام كل حركة؛ عرض تفاصيل الحركة بواجهة البرنامج لا JSON؛ إضافة صف الفلاتر؛ تمكين تعديل فواتير الشراء وأوامر الإنتاج؛ إصلاح خطأ تعديل اسم المخزن الفرعي مع منع تسجيل نجاح وهمي عند فشل الحفظ؛ إصلاح عرض صفوف أصناف فواتير البيع/الشراء؛ تحسين الأيقونات؛ إصلاح قوائم Dropdown داخل النوافذ العائمة؛ إعادة تصميم شاملة للشاشات والنوافذ والأزرار وقوالب الإدخال وفق أساس شاشة المعلومات وشاشة الملخص؛ إزالة المساحة المحجوزة عند إخفاء القائمة الجانبية؛ تقليل مساحة فاتورة البيع/الشراء؛ زر تعديل في شاشة عرض الحركة؛ دعم تكديس النوافذ والرجوع الصحيح.

## معايير القبول
- [ ] AC-01: كل حركة في سجل التدقيق تعرض إجراءات التراجع والحذف وفق نوع الحركة وصلاحيات المستخدم وحالة الترحيل، مع تأكيد واضح وأثر تدقيق محفوظ.
- [ ] AC-02: تفاصيل الحركة تعرض حقولاً منظمة ومقروءة بالعربية وبمكونات MSFactory، ولا تعرض JSON خاماً.
- [ ] AC-03: شاشة سجل التدقيق توفر صف فلاتر عملياً ومتناسقاً مع نظام الفلاتر الحالي.
- [ ] AC-04: تعديل فواتير الشراء المؤهلة يعمل ذرياً مع تحديث المخزون والقيود والدفعات/التخصيصات عند اللزوم؛ المستندات التاريخية المحمية تبقى غير قابلة للتعديل إلا عبر مسار آمن صريح.
- [ ] AC-05: أوامر الإنتاج المؤهلة قابلة للتعديل مع إعادة احتساب المواد والتكلفة والمخزون وWIP والقيود بصورة ذرية؛ لا تعديل غير آمن لأمر بدأ/اكتمل دون مسار عكسي صحيح.
- [ ] AC-06: تعديل اسم المخزن الفرعي لا يرمي null.value؛ لا يُسجل نجاح أو حركة تدقيق قبل نجاح العملية الفعلية، وتظل الكتابة الذرية متسقة.
- [ ] AC-07: جدول أصناف فاتورتي البيع والشراء يعرض كل صفوف الأصناف مع الرأس والتذييل دون قص عند صنف واحد أو أكثر.
- [ ] AC-08: توحيد وتحسين الأيقونات الملونة والحيوية دون التضحية بالتباين وإمكانية الوصول أو دلالات الحالات.
- [ ] AC-09: Dropdown والقوائم المنبثقة داخل كل Dialog/Modal تظهر كاملة فوق المحتوى ولا تُقص بواسطة overflow أو stacking contexts.
- [ ] AC-10: إعادة تصميم متسقة للشاشات الداخلية والفرعية والأزرار وحقول الإدخال وفق مكونات شاشة المعلومات وشاشة الملخص، مع الحفاظ على RTL وDark mode.
- [ ] AC-11: إخفاء Sidebar يحرر المساحة فعلياً على الشاشات الصغيرة والكبيرة ولا يترك عموداً فارغاً.
- [ ] AC-12: تقليل مساحة محرر فواتير البيع والشراء دون فقدان وضوح أو سهولة الاستخدام.
- [ ] AC-13: شاشة تفاصيل الحركة توفر زر تعديل يفتح صفحة/وضع تحرير الحركة المناسبة.
- [ ] AC-14: النوافذ المتداخلة تحفظ سياق النافذة السابقة؛ رجوع يغلق الطبقة العليا فقط، والنقر خارج النافذة الفرعية يغلق الطبقة الفرعية حسب السلوك المطلوب.
- [ ] AC-15: اختبارات regression وBuild وCI كاملة ناجحة، وتوثيق المشروع محدث.

## حدود التنفيذ والملفات المستهدفة
- الواجهة المرجعية هي Main المنشورة، والتغييرات البصرية مسموحة صراحةً في الطلب الحالي.
- نقاط الفحص الأولى: `legacy/js/audit-trail.js`, `legacy/js/ui/dialogs.js`, شاشات documents/production/stock/timeline/vouchers، `legacy/js/write-bridge.js`, `legacy/js/supabase.js`, ملفات CSS design-tokens/dialogs/msfactory-rebuild/style/tables، `legacy/index.html`, `legacy/sw.js`, `supabase/migrations/`, `tests/`, `docs/`.
- ستضاف ملفات فقط إذا أثبت تتبع الاعتماديات ضرورتها، ويُحدّث هذا السجل قبل التعديل.

## التقدم
- COMPLETED: قراءة AGENTS.md بالكامل (الإصدار 2.3) ودليل AI_AGENT_WORKFLOW_AR.md ودليل بنية المشروع.
- COMPLETED: التحقق من baseline Main وPreview وعدم وجود PRs مفتوحة؛ الفرعان متطابقان عند البدء.
- IN_PROGRESS: فحص مسارات سجل التدقيق والتراجع والحذف والتعديل وعرض المستندات.
- PLANNED: إصلاحات قاعدة البيانات والـRPCs واختبارات الأمان والذرية.
- PLANNED: إعادة تصميم UI/UX واختبارات Responsive وModal stack.
- PLANNED: مراجعة متكاملة وCI وBuild ودمج ونشر بعد نجاح الفحوص.

## نقطة الاستئناف
إكمال فحص الكود الحالي وتحديد أسباب كل عطل قبل تغيير ملفات التطبيق. يجب الحفاظ على بيانات Production؛ Preview متصل بقاعدة Production نفسها، لذلك اختبارات الكتابة تكون على قاعدة اختبار منفصلة أو داخل معاملات ROLLBACK فقط.


## استئناف التنفيذ — إصلاح عطل Lint (2 ديسمبر 2026)

- استُعيدت نقطة التوقف من وصف PR #57 وملفي سجل المهمة وقائمة القبول.
- آخر SHA قبل الاستئناف: `6f9219f217dbf7d1b06f2ce57cc22455ae731608`.
- CI run `46747291260` فشل في خطوة Ruff Lint فقط بعد نجاح Build وفحوص JavaScript وDeno واختبارات واجهة سابقة؛ سبب الفشل إدراج محارف newline حرفياً في ثلاثة ملفات اختبارات، إضافة إلى ترتيب imports.
- تم إصلاح الملفات:
  - `tests/test_audit_trail_and_warehouse_guards.py`
  - `tests/test_ui_ux_contract.py`
  - `tests/test_shared_module_versions.py`
- تم الحفاظ على تأكيدات الاختبار التي تحتاج إلى newline escaped literals، وعدم تحويلها إلى نصوص متعددة الأسطر غير مقصودة.
- Commits الإصلاح: `6cb0d56f`, `31419719`, `c54dfae5`, `a324911d`.
- آخر SHA بعد الإصلاح: `a324911d2d945b078b9239c3918c0bf6fee28d86`.
- تشغيل CI السابق `46831091328` يخص SHA أقدم قبل إصلاح آخر assertions؛ لا يُستخدم دليلاً على حالة SHA الحالي.
- الحالة عند الاستئناف: تم إصلاح أخطاء Lint والاختبارات التي ظهرت تباعاً، ثم نجح CI كاملاً على SHA النهائي الحالي.
- لم يتم دمج PR، ولم تُطبق migrations على Supabase Production، ولم يتم نشر Preview أو Production.


## استئناف التنفيذ — نتائج CI ومراجعة الأداء (2 ديسمبر 2026)

**SHA الذي اجتاز التحقق:** `6a7e801f183f1f3afdfe7ded3c0774daeae71bed`

- [CI run 3427](https://github.com/Mahmoudmongy/MSFactory/actions/runs/46838576562): SUCCESS — بناء وفحوص Deno وواجهة المعاملات، عقد Production للقراءة فقط، تطبيق migrations على PostgreSQL اختباري، RLS، replay لتاريخ الإنتاج المستعاد مع forward deltas، واختبارات التغطية.
- [Manager source decoder run 300](https://github.com/Mahmoudmongy/MSFactory/actions/runs/46838576658): SUCCESS — build and self-test.
- Agent delivery gate كان SKIPPED؛ لا يُعد ذلك نجاحاً أو فشلاً لاختبارات CI الأساسية.
- تم إصلاح أخطاء Lint في اختبارات Python، وتعريف helper قراءة ملفات UI، وترتيب imports.
- تم توحيد إصدارات الوحدات المشتركة: Supabase `v28`, Read Bridge `v15`, Write Bridge `v17`، وتحديث مراجع الاستيراد لتجنب نسخ متوازية من الوحدة.
- تم تحديث cache-busting للصفحات والملفات، ورفع Service Worker إلى `factory-v456`.
- تم تقليل CSS الأولي إلى أقل من حد الاختبار البالغ 300,000 بايت مع الإبقاء على قواعد التفاف النص الخاصة بمؤشرات KPI وتسميات الرسوم كلٌ حسب وظيفته.
- فلاتر التاريخ تحتفظ بحالة الفتح داخل الجلسة فقط، وتبدأ مطوية بعد إعادة التحميل؛ لا تستخدم localStorage لحفظ حالة الفتح.
- تم تصحيح اختبار تعديل القيود ليتعامل مع جدول الفترات حسب السنة والشهر، وتحديث hash المرجعي لـ `factory_load_bootstrap` بعد إضافة روابط القيود إلى بيانات Bootstrap.
- تم فصل اختبارات خصائص المigrations الجديدة عن مسار replay التاريخي، مع إبقاء اختبار المسارين؛ كما تم تصحيح اختبارات عكس فاتورة الشراء وتكلفة الإنتاج لتراعي الحركات والتكاليف الفعلية.
- لا توجد تغييرات على قاعدة Production ولا نشر على Preview أو Production.

## الحالة المتبقية

- PR #57 ما زال مفتوحاً؛ لم يتم الدمج.
- CI الآلي ناجح، لكن لم يكتمل بعد فحص UI بصرياً على Desktop/Tablet/Mobile وLight/Dark، ولا اختبار Dropdown داخل كل Modal، ولا اختبار تكديس النوافذ عملياً.
- لم تكتمل جميع بنود A–H في قائمة القبول؛ نجاح CI لا يعني اكتمال نطاق التحديث كله.
- يلزم استكمال مراجعة diff كاملاً، ثم فحص الواجهة على Preview للقراءة فقط دون أي اختبارات كتابة، وبعدها تقرير قرار الدمج والنشر.


## استكمال — توحيد فترة المحاسبة العامة (2 ديسمبر 2026)

**الحالة:** IMPLEMENTED — الاختبارات الآلية قيد التشغيل على SHA الحالي.

- طلب المستخدم: فترة القوائم المالية هي الفترة العامة للمحاسبة؛ زر «مسح الفلاتر» يعيد كل فترات الشاشات إلى نفس تاريخ البداية والنهاية في القوائم المالية.
- تم تعديل `legacy/js/app.js`: قيم `from/to` الافتراضية في الفلاتر المشتركة تُقرأ من `factoryReportingPeriod()`، ومسح أي مجموعة فلاتر يعيدها إلى نفس الفترة مع تصفير شروط البحث والاختيارات الإضافية.
- عند تطبيق فترة جديدة من القوائم المالية، تُمسح تجاوزات الفترات المؤقتة لكل الشاشات، وتُعاد فترات الملخص ولوحة المعلومات إلى الفترة الرئيسية دون مسح تفضيلات أو شروط أخرى غير التاريخ.
- تم تعديل `legacy/js/ui/screens/home.js` و`legacy/js/ui/screens/dashboard.js` لاستخدام الفترة الرئيسية كقيمة افتراضية، مع الاحتفاظ بإمكانية اختيار فترة مؤقتة للشاشة وإرجاعها إلى الفترة الرئيسية عند المسح.
- تم تحديث `tests/test_master_reporting_period.py` ليختبر ملكية الفترة الرئيسية، القيم الافتراضية، مسح الفلاتر، إعادة ضبط الفترات المؤقتة، والاستمرارية بعد إعادة التحميل.
- لم تتغير قاعدة البيانات أو migrations أو بيانات Production، ولم يُنفذ نشر.
- Commits التغيير: `9f06aced`, `e80d0448`, `0f414a17`, `98d4cb73`, `b452c315`, `fc4fb068`, `c2c068e1`.
- SHA الحالي وقت التوثيق: `c2c068e14dfd59a46b1490addd37359f0fe8c850`.
- يلزم انتظار CI على SHA الحالي ثم معالجة أي فشل قبل اعتماد هذا البند.

## نقطة الاستئناف التالية
1. مراجعة نتيجة CI الحالية واختبار `tests/test_master_reporting_period.py` على SHA الحالي.
2. إصلاح أي فشل واختبار regression.
3. مراجعة diff للملفات الأربعة وتحديث قائمة القبول.
4. استكمال بقية نطاق PR #57؛ لا دمج أو نشر قبل استكمال بوابات التحقق المطلوبة.

## استئناف — معالجة إخفاقات CI على PR #57 (2 ديسمبر 2026)

- SHA قبل الإصلاح: `34a0043d060f6cb71c747f510ab6dd22ed5b9bda`.
- CI run `46883498270` فشل في 3 اختبارات من أصل 844؛ بقية الاختبارات نجحت (841 passed، 3 failed)، وBuild وLint وفحوص الوحدات وmigrations وRLS نجحت.
- الأسباب الجذرية والإصلاحات:
  1. قاعدة `.factory-search-select` موجودة في `legacy/css/overlays.css` وليس `style.css`؛ تم تصحيح اختبار الملكية ليفحص الملف الصحيح، دون تغيير قاعدة التنسيق نفسها.
  2. اختبار الفترة المحاسبية كان يشير إلى مسار قديم `legacy/js/screens/reports.js`؛ تم تصحيحه إلى المسار الفعلي `legacy/js/ui/screens/reports.js`.
  3. `overlays.css` كان موجوداً في قائمة Service Worker لكنه غير محمّل من `index.html`؛ تمت إضافته إلى صفحة التطبيق، ورفع cache version من `factory-v456` إلى `factory-v457` حتى تُحمّل النسخة الجديدة.
- الملفات المعدلة في الإصلاح: `tests/test_document_form_layout.py`, `tests/test_mobile_ui_layout_contract.py`, `legacy/index.html`, `legacy/sw.js`.
- Commits الإصلاح المتتابعة: `3e86ee96`, `450a4b51`, `dc0f72fa`, `02411eb6`.
- SHA الإصلاح الحالي: `02411eb6b2586b4761cf9e485d31fed04c60dc33`.
- تم التحقق من منطق الفترة في `app.js`: دالة القراءة تعتمد على `S.rep`، ومسح الفلاتر يعيد `from/to` إليها، وتغيير الفترة الرئيسية يمسح تجاوزات الشاشات ويعيد timeline/reports/home/dashboard/audit للفترة العامة.
- CI run `46890097307` بدأ على SHA الإصلاح الحالي؛ نتيجته النهائية لم تكن متاحة وقت تحديث هذا السجل. لا تُعد الإصلاحات VERIFIED حتى ينتهي التشغيل بنجاح.
- لم تُجرَ أي كتابة على Supabase Production، ولم يتم نشر Preview أو Production، ولم يُدمج PR.

## نقطة الاستئناف التالية
انتظار CI على SHA `02411eb6b2586b4761cf9e485d31fed04c60dc33`، ومراجعة أي إخفاق جديد من سجلات الوظائف، ثم تشغيل/التحقق من الاختبارات الكاملة على أحدث SHA، ومراجعة diff النهائي ومعايير القبول قبل اتخاذ قرار الدمج.

### متابعة CI بعد تشغيل 46890245608 — تصحيح إضافي

- نتيجة CI على SHA `c1a96a4f70faf45471d2aadccb401a05dfcb5a72`: فشل الاختبارات بسبب 3 اختبارات من `test_mobile_first_load_weight.py`، وليس بسبب منطق الفترة أو build.
- التشخيص: إضافة `overlays.css` إلى `index.html` عالجت اختباراً سطحياً سابقاً لكنها خالفت عمداً تصميم التحميل الكسول، ورفعت CSS الأولي إلى 303,181 بايت متجاوزاً السقف 300,000 بايت. كما كسرت ترتيب ملفات CSS واختبار التحميل الكسول.
- التصحيح: أزيل رابط CSS من `index.html` في commit `e04a8c594120dd6a87c4bee6c8c052bc075d83a4`. يبقى الملف ضمن Service Worker CORE للتوفر Offline، ويُحمّل عند الحاجة عبر `factoryEnsureOverlayStyles()` من واجهة سجل التدقيق. لم نعدّل CSS أو نزيد حجم التحميل الأولي.
- نسخة Service Worker v457 تبقى لازمة لإبطال cache السابق الذي لم يتضمن overlay stylesheet بصورة سليمة.
- يلزم إعادة تشغيل CI على SHA `e04a8c594120dd6a87c4bee6c8c052bc075d83a4` والتأكد من اجتياز الاختبارات الثلاثة وباقي المجموعة قبل اعتبار الإصلاح ناجحاً.


## استكمال — فصل أصول Offline الاختيارية عن ملفات البداية (2 ديسمبر 2026)

- SHA السابق `729b4c8` كشف فشل اختبار واحد من 844: ملف `overlays.css` كان يُعامل كملف CORE رغم أنه لا يُحمّل ضمن HTML الأساسي.
- أزيلت الإضافة المباشرة للملف من `index.html` للحفاظ على التحميل الكسول وميزانية CSS الأولية.
- تشغيل CI على `712c6d6` كشف أن حذف الملف من Service Worker كلياً يكسر ضمان توفره دون اتصال.
- الحل النهائي: فصل `overlays.css?v=1` في قائمة `OPTIONAL` مستقلة في Service Worker، وتخزينها أثناء تثبيت العامل دون ضمها إلى `CORE` أو تحميلها مع الصفحة؛ ورفع إصدار الكاش إلى `factory-v459`.
- تعديل اختبار التخزين المؤقت ليقارن أصول الصفحات مع `CORE` فقط، ويترك الأصول الاختيارية خارج هذا العقد.
- CI run `46896572964` على SHA `fb693ffb0076e0d0958dc31aec6bc5b1fe9f7542`: SUCCESS.
- Manager source decoder run `46896573519` على SHA نفسه: SUCCESS.
- اختبارات CI: جميعها ناجحة، بما فيها فحوص البناء وDeno وRLS والمigrations وإعادة تشغيل سجل الإنتاج المستعاد على PostgreSQL اختباري واختبارات التغطية.
- لم يحدث دمج أو نشر، ولم تُنفذ migrations على Supabase Production.

## الحالة التالية
- مراجعة diff المتراكم كاملاً وتحديد التغييرات خارج النطاق أو التكرار.
- التحقق البصري على Preview يظل غير منفذ؛ لا يُنشر هذا الفرع إلى Preview قبل اعتماد خطة migrations لأنها تستهدف قاعدة Production المشتركة.
- تبقى بقية معايير القبول مفتوحة حتى الاختبار التشغيلي والبصري.


## استكمال — حفظ الفترة المفتوحة من تاريخ بداية فارغ (2 ديسمبر 2026)

- خلال المراجعة ظهر أن `updateStatements` يسمح بتاريخ بداية فارغ، لكن طبقة الكتابة كانت تتجاوز حفظه، وطبقة القراءة كانت تستبدله بتاريخ افتراضي بعد إعادة التحميل.
- تم تعديل `persistReportingPeriod` لقبول بداية فارغة مع إلزام تاريخ نهاية صحيح، وتم تعديل `wrapStatementsPeriod` ليحفظ الحالة ذات البداية الفارغة.
- تم تعديل `read-bridge.js` للتمييز بين غياب إعداد الفترة (استخدم الافتراضي) وبين وجود قيمة فارغة مقصودة (احتفظ بها)، لكل من `rep` و`per`.
- أضيف اختباران في `tests/test_master_reporting_period.py` لتأكيد القراءة والحفظ بعد إعادة التحميل.
- CI run `46898090634` وManager source decoder run `46898090641` نجحا على SHA `fb50f7b10e219b1e041df0061efd983f4f9ddda1`.
- لا يوجد دمج أو نشر أو تعديل على قاعدة Production.



## تحديث التحقق — 2 ديسمبر 2026 (SHA `fb50f7b10e219b1e041df0061efd983f4f9ddda1`)

- CI run [46898090634](https://github.com/Mahmoudmongy/MSFactory/actions/runs/46898090634): SUCCESS.
- Manager source decoder run [46898090641](https://github.com/Mahmoudmongy/MSFactory/actions/runs/46898090641): SUCCESS.
- اكتملت اختبارات التغطية، وفحوص البناء وES modules وDeno وLint وPostgreSQL migrations وRLS على بيئة اختبار مؤقتة.
- راجعت منطق الفترة المحاسبية في `app.js` وشاشات statements/home/dashboard/reports/timeline، وتأكدت من أن تاريخ البداية والنهاية الافتراضيين ومسح الفلاتر يعودان إلى `factoryReportingPeriod()`، وأن تغيير فترة القوائم يمسح التجاوزات المؤقتة.
- تمت مراجعة فرق التغييرات الستة بين SHA السابق الموثق `fb693ffb0076e0d0958dc31aec6bc5b1fe9f7542` والنسخة الحالية؛ شملت توثيق الحالة، اختبارات الفترة، وحفظ/استرجاع قيمة تاريخ البداية الفارغة.
- PR #57 لا يزال Draft ومفتوحاً؛ لم يحدث دمج أو نشر، ولم تُنفذ أي كتابة أو migrations على Supabase Production.
- ما زالت المراجعة البصرية على Desktop/Tablet/Mobile وLight/Dark، واختبار النوافذ والطباعة والأداء، واستكمال بقية معايير A–H مطلوبة قبل اعتماد التسليم النهائي.


## استكمال — تمكين حفظ الفترة عبر Settings API (2 ديسمبر 2026)

- اكتُشف أن `SettingsService.EDITABLE_SETTINGS` لا يحتوي مفتاحَي `report_period_from` و`report_period_to`، لذلك كان `PATCH /settings` سيرفض تغيير فترة القوائم المالية حتى لو نجحت اختبارات الواجهة.
- تمت إضافة المفتاحين إلى قائمة الإعدادات المسموح بها؛ وتُحفظ البداية الفارغة كنص فارغ مقصود.
- أضيف اختبار API متكامل يحفظ الفترة ذات البداية الفارغة، ثم يعيد قراءتها من `GET /settings` ويتحقق من تطابق القيم.
- CI run `46900123681` وManager source decoder run `46900123357` نجحا على SHA `3af32b3aca68fca65354ad4f480a5d0d362898c2`.
- لم تُنفذ migrations أو عمليات كتابة على قاعدة Supabase Production، ولم يحدث دمج أو نشر.



## استكمال 2 ديسمبر 2026 — CI بعد إصلاح عقدة فترة المحاسبة

- أحدث SHA للكود قبل تحديث هذا السجل: `9ba4b9b5c79f61fa41ce2214ca5ddbc0b20f36a8`.
- أصلحت عدم تطابق اختبار regression مع تعليق في `legacy/js/write-bridge.js`؛ لا تغيير في سلوك الحفظ أو الاسترجاع.
- CI [46920792954](https://github.com/Mahmoudmongy/MSFactory/actions/runs/46920792954): SUCCESS، 851 اختبار Python ناجح، تغطية 88.39%، مع نجاح فحوص JS/ES modules وPostgreSQL/RLS/migrations وإعادة تشغيل تاريخ migrations على PostgreSQL مؤقت.
- Manager source decoder [46920793000](https://github.com/Mahmoudmongy/MSFactory/actions/runs/46920793000): SUCCESS.
- لم يتم الدمج أو النشر، ولم تُستخدم قاعدة Production في اختبارات الكتابة.
- المتبقي قبل التسليم: مراجعة diff النهائي كاملاً، استكمال مصفوفة معايير القبول A–G وH3–H7، مراجعة بصرية وتشغيلية Desktop/Tablet/Mobile وLight/Dark، والطباعة والأداء. لا يُعد نجاح CI إثباتاً لهذه البنود.


## مراجعة إضافية — 2 ديسمبر 2026

**SHA عند بدء هذه المراجعة:** `38352735642cd91bd599385737f08800858c3d39`  
**آخر SHA مثبت في نقطة التوثيق السابقة:** `a12d6dd66be49f6d191a2d100f2d14c824782954`.

### نتائج المراجعة والإصلاحات
- كشف مسار تعديل أمر الإنتاج عن استقبال `idempotency_key` في الواجهة دون استخدامه في RPC. أضيفت آلية idempotency داخل `public.update_work_order`، مع تخزين الاستجابة وإعادتها عند replay، واختبار تكاملي يعيد الطلب نفسه ويتأكد من عدم مضاعفة حدث التدقيق.
- كان مفتاح أمر الإنتاج يُنشأ داخل `request: async () =>`؛ نُقل إنشاؤه إلى مستوى تخطيط العملية حتى لا يتغير عند إعادة تنفيذ callback الطلب.
- كان شرط `invoiceEditAction` يمنع الفواتير البيعية المؤهلة من Manager.io بسبب اجتماع `manager_read_only=true` و`manager_editable=true`، كما لم يشمل حالات partially_paid/paid. تم تصحيح الشرط، مع إبقاء التحقق النهائي من نوع الاستيراد وربط المصدر داخل RPC.
- وُجدت قواعد CSS مكررة لسجل التدقيق في `dialogs.css` و`overlays.css` مع قيم Grid مختلفة؛ أزيل التكرار وأصبحت `overlays.css` المصدر الوحيد لهذه القواعد، مع تحديث cache keys في HTML وService Worker.
- أضيفت اختبارات regression لاختبار ثبات مفتاح أمر الإنتاج، replay في PostgreSQL، إتاحة تعديل فواتير Manager المؤهلة، ومنع تكرار CSS.

### حالة التحقق
- آخر CI ناجح موثق سابقاً كان على SHA `9ba4b9b5c79f61fa41ce2214ca5ddbc0b20f36a8`، وليس على الإصلاحات الأحدث.
- لا توجد حتى الآن نتيجة GitHub Actions أو status checks للـSHA الأحدث؛ لا تُعتبر الإصلاحات الجديدة VERIFIED قبل تشغيل CI على رأس الفرع.
- المراجعة الساكنة للملفات والتغييرات مستمرة؛ لم يكتمل بعد إثبات كل معايير A–H.
- الفحص البصري Desktop/Tablet/Mobile وLight/Dark والطباعة الفعلية لم يُنفذ؛ اتصال المتصفح غير متاح حالياً. لا يجوز نشر فرع الميزة إلى Preview كاختصار لأن Preview يشترك مع Production في قاعدة البيانات.
- لم يحدث دمج أو نشر أو تنفيذ migrations/كتابة على Supabase Production.

### بوابة الاستئناف
1. الحصول على CI كامل ناجح على أحدث SHA بعد الإصلاحات.
2. استكمال مراجعة diff لكل الملفات الـ68 وتدقيق أي تغييرات خارج النطاق أو ازدواجية أخرى.
3. إجراء الفحص البصري والتشغيلي دون استخدام بيانات Production لاختبارات الكتابة.
4. إكمال الطباعة والأداء ومعايير القبول قبل تغيير Draft أو الدمج أو النشر.

## مراجعة مستقلة إضافية — 2 ديسمبر 2026

**آخر SHA مثبت أثناء هذه المراجعة:** `5f227b808f421d6c1e7229478720a21f499e9078`  
**حالة PR #57:** OPEN / DRAFT — لم يُدمج.  
**الملفات المتغيرة:** 68.

- أُعيد التحقق من رأس PR وملفات التغيير على GitHub، وليس الاعتماد على ملخصات المحادثة.
- أُصلح خلل في سجل التدقيق كان يسمح بعرض زر تعديل السند بعد عكسه؛ أصبح يعرض حالة غير متاحة مع سبب واضح.
- أُضيف اختبار Regression في `tests/test_audit_trail_and_warehouse_guards.py` لمنع عودة هذا السلوك.
- لا توجد Status Checks أو GitHub Actions runs مرتبطة بـSHA `5f227b808f421d6c1e7229478720a21f499e9078` وقت التوثيق. آخر CI ناجح موثق في السجل كان على SHA أقدم `9ba4b9b5c79f61fa41ce2214ca5ddbc0b20f36a8`؛ لا يُستخدم لإثبات النسخة الحالية.
- تمت مراجعة مسارات Migrations في Workflow المعاينة والإنتاج؛ كلاهما يشير إلى Supabase Production المشترك. لا تُشغّل هذه المسارات إلا عبر النشر المعتمد بعد نجاح الفحوص، ولا تُستخدم المعاينة لاختبارات الكتابة.
- تعذر تنفيذ الفحص البصري من جلسة المتصفح الحالية؛ إذ لا تسمح إضافة المتصفح بقراءة محتوى تبويب المعاينة. لذلك Desktop/Tablet/Mobile وLight/Dark والنوافذ المنبثقة والطباعة الفعلية ما زالت UNVERIFIED.
- لم تُنفذ أي كتابة على Supabase Production، ولم تُطبق Migrations، ولم يحدث نشر أو دمج.

### الحالة بعد المراجعة

- مراجعة الكود: مستمرة؛ لا يُعلن اكتمال المراجعة النهائية لكل الملفات الـ68 حتى استكمال تدقيق بقية مسارات SQL والواجهة.
- CI على SHA الحالي: UNVERIFIED.
- الفحص البصري والتشغيلي: UNVERIFIED.
- الطباعة والأداء: UNVERIFIED.
- الدمج والنشر: NOT STARTED.

### الخطوة التالية

الحصول على CI ناجح مرتبط برأس الفرع الحالي، ثم استكمال مراجعة الملفات المتبقية ومعالجة أي عيوب جديدة قبل إكمال مصفوفة القبول.


## تدقيق مسار المعاينة قبل النشر — 2 ديسمبر 2026

**رأس الفرع عند بدء هذه المرحلة:** `5f227b808f421d6c1e7229478720a21f499e9078`.

- GitHub يؤكد أن PR #57 ما زال OPEN / DRAFT وحالته `mergeable_state=clean`، وعدد ملفاته المتغيرة 68. لا توجد Status Checks أو Actions runs على رأس الفرع الحالي؛ لا يوجد إثبات CI حديث لهذا SHA.
- فرع `preview` الحالي عند `94d3fde9f46898dd41e540729021f5ec74f8f21b` وهو سلف لرأس PR الحالي؛ المقارنة تؤكد أن رأس PR يتضمن `main` وفرع `preview` ويمكن دفع فرع المعاينة إليه كتحديث Fast-forward دون دمج PR في `main`.
- إعداد Worker المعاينة في `cloudflare/wrangler.jsonc` اسمه `msfactory-static-preview`. مسار النشر في PR يفرض استخدام Supabase Production، ويشغّل `scripts/apply_migrations.py` ثم `scripts/verify_migrations.py` قبل نشر Worker.
- قائمة Migration runner تضم 18 إصداراً مرتبة؛ الإصدارات الأربعة الجديدة في هذا PR تعرّف/تستبدل RPC functions وتضبط صلاحياتها، مع إعادة تسمية دالة إنشاء أمر الإنتاج داخل كتلة DDL. لا تحتوي أوامرها العليا على تحديث أو حذف أو إدراج مباشر لسجلات الأعمال. مع ذلك، تشغيلها يغيّر تعريفات الدوال/المخطط في قاعدة Production، لذلك لن يتم تشغيلها قبل نجاح CI ومراجعة التحقق، ولن تُجرى اختبارات CRUD على Preview.
- مسار Production منفصل ويُطلق تلقائياً بعد نجاح CI على push إلى `main`. لذلك سيقتصر النشر المطلوب حالياً على فرع `preview`، ولن يُدمج PR في `main` أو يُنشر Worker الإنتاج ضمن خطوة نشر المعاينة.
- لا تزال المراجعة التفصيلية لبقية الملفات ومعايير القبول، والفحص البصري، والطباعة، وقياس الأداء غير مكتملة. لم يحدث حتى الآن دمج أو نشر أو تشغيل Migration أو كتابة على قاعدة Production.

### بوابة المرحلة التالية
1. استكمال المراجعة الساكنة للملفات والـSQL ونتائج الاختبارات على رأس الفرع.
2. الحصول على CI كامل ناجح على SHA حديث.
3. تحديث `preview` إلى رأس الفرع بتحديث Fast-forward فقط، ثم التحقق من نجاح Workflow المعاينة وWorker بعد النشر.
4. إجراء فحص Preview للقراءة فقط؛ لا تُنشأ أو تُعدل أو تُحذف بيانات حقيقية أثناء الاختبار.
5. إبقاء Production Worker و`main` دون تغيير في هذه المرحلة.

## تثبيت حالة المراجعة بعد إصلاح السند المعكوس — 2 ديسمبر 2026

- آخر SHA للكود الذي تمت مراجعته: `b93b1fe555f9cc75c02e839e1597b5fa4520f68b`. التغييرات اللاحقة على فرع PR في هذه الجولة كانت توثيقية فقط؛ إصلاح السند المعكوس واختباره موجودان في هذا الكود.
- PR #57 ما زال OPEN / DRAFT / NOT MERGED، وGitHub أعاد `mergeable=true` بعد إعادة الفحص.
- عدد الملفات المتغيرة ما زال 68. تاريخ الفرع يحتوي 615 commit منذ نقطة المقارنة مع Main؛ عند الدمج النهائي يفضّل استخدام Squash لتجنب نقل هذا السجل الطويل إلى Main.
- تم إنشاء فرع تحقق منفصل `feature/ci-validation-pr57-20261202` على نفس شجرة الكود مع تغيير توثيقي فقط لمحاولة تشغيل CI عبر push؛ لم تُرجع GitHub أدوات الحالة أي Workflow Run أو Status Check لهذا المرجع أيضاً.
- لم يُجر أي دمج أو نشر أو تطبيق Migration أو كتابة على قاعدة Production.
- تظل بنود الفحص البصري والطباعة والأداء وCI على SHA الحالي غير متحققة. لا تُغلق هذه البنود بالاستناد إلى تشغيل CI أقدم.


### تصحيح مسار ترقية المعاينة وفق دليل المشروع
- المقارنة التقنية تثبت أن رأس PR يتضمن تاريخ فرع `preview`، لكن دليل المشروع `docs/PROJECT_GUIDE_AR.md` ينص صراحةً على تحديث `preview` إلى `main` بعملية Fast-forward **بعد دمج PR**، ويحظر نشر فروع الميزات مباشرة. لذلك لن أحرّك `preview` إلى رأس PR قبل الدمج؛ النص السابق عن إمكان Fast-forward المباشر يصف الإمكان التقني فقط ولا يمنح استثناءً من قاعدة النشر.
- دمج PR إلى `main` يشغّل مسار CI على Main، ثم قد يطلق Workflow نشر Production تلقائياً عند نجاحه. هذا يتعارض مع طلب نشر Preview فقط في هذه المرحلة؛ لذا يظل الدمج والنشر متوقفين حتى تحديد مسار لا ينشر Production دون قصد، أو صدور توجيه صريح بشأن نشر Production.


## عيب مكتشف قبل استكمال مراجعة سجل التدقيق — 2 ديسمبر 2026
- فحص الربط بين `audit-trail.js` و`read-bridge.js` وMigration bootstrap كشف أن أحداث `stock_movement` تظهر في فلاتر سجل التدقيق، لكن لا يوجد لها ربط بسجلات `S.mv` ولا زر عرض فعّال. كما أن Bootstrap لا يعيد `stock_movements.id` أو `variant_id` أو بيانات المصدر والملاحظات، بينما `mapMovements` يحتاج المعرّف ويثبت اللون/المقاس على `-` لكل الحركات.
- سيُعالج هذا النقص بعرض تفاصيل حركة المخزون للقراءة فقط، وإرجاع الحد الأدنى من حقول الحركة اللازمة، مع اختبار يمنع رجوع المشكلة. لا توجد آلية عامة آمنة لعكس حركة مخزون يدوية؛ لن يُضاف زر عكس أو حذف لها.
- الملفات المحددة قبل التعديل: `supabase/migrations/20261201220000_bootstrap_invoice_journal_links.sql`, `legacy/js/read-bridge.js`, `legacy/js/app.js`, `legacy/js/audit-trail.js`, `tests/test_audit_trail_and_warehouse_guards.py`, `tests/test_supabase_migration.py`.

## مراجعة 2 ديسمبر — تحديث نطاق التغييرات وإصلاحات الحفظ والصلاحيات

**SHA الكود الذي تمت مراجعته:** `74be1194a5712de4bd6753a65bd374abd24ed14b`

- توسع نطاق PR #57 من 68 إلى 74 ملفًا بسبب إصلاحات إضافية في مسارات النشر والاختبارات والتوثيق.
- أُصلح مسار إجراءات سجل التدقيق: التأكيد الآن يستدعي `delGo` الذي ينفذ العملية عبر Write Bridge وAPI ثم يعيد تحميل الحالة من الخادم. أزيل مسار `undoRef` المحلي الذي كان يستدعي حفظًا عامًا لا ينفذ كتابة في Database-First.
- تمت مواءمة صلاحيات تعديل/عكس القيود اليومية والتحويلات البنكية مع صلاحيات الخادم (`journal:manage` و`bank`) وسياق الشاشة الأصلي.
- أُصلح فتح القوائم القابلة للبحث لعرض كل الاختيارات أولاً، وأضيف اختبار Regression.
- أصبح نشر Preview ينتظر نجاح CI على فرع `preview` ونفس SHA، مع فحص حداثة مرجع Git وتطبيق Migrations بعد البناء والتحقق من حساب Cloudflare. كما أُعيد ترتيب Production بحيث يسبق البناء والتحقق تطبيق Migrations والنشر.
- أُضيفت فحوص صريحة لتحديث remote-tracking refs، وإعادة فحص SHA قبل تطبيق Migrations في مساري النشر.
- GitHub يعرض PR مفتوحًا بوضع Draft وقابلًا للدمج، 74 ملفًا و699 commit في تاريخ الفرع وقت هذه المراجعة. يوصى بـSquash merge بعد اكتمال التحقق لتجنب نقل سلسلة commits الطويلة إلى Main.
- لا توجد Status Checks أو Workflow Runs مرتبطة بـSHA أعلاه. آخر CI ناجح ما زال على SHA أقدم، ولا يثبت سلامة هذه التغييرات.
- لا توجد مراجعات أو Review Threads جديدة. لم يحدث دمج أو نشر أو تطبيق Migrations أو كتابة على قاعدة Production.

### ما زال غير مكتمل

1. تشغيل CI كامل على الكود الحالي والتحقق من نجاح جميع الوظائف.
2. فحص بصري فعلي للكمبيوتر والتابلت والهاتف، والفاتح والداكن، بعد إتاحة قراءة تبويب Preview.
3. اختبار طباعة فعلي متعدد الصفحات وقياس أداء حقيقي؛ اختبارات الحجم الحالية ثابتة ولا تمثل قياسًا على جهاز.
4. إغلاق بنود القبول المتبقية، بما فيها مراجعة الإجراءات التي تظل للقراءة فقط مثل حركات المخزون اليدوية.
5. مراجعة نهائية بعد نتائج CI، ثم الدمج والنشر والتحقق بعد النشر.

**لم يتم اعتبار المهمة مكتملة، ولم يتم تنفيذ أي إجراء على بيانات الإنتاج.**


## تدقيق سباق النشر — 2 ديسمبر 2026
- مراجعة Workflow المعاينة والإنتاج كشفت أن التحقق من ثبات SHA الحالي كان يحدث قبل تطبيق Migrations فقط؛ يمكن أن يتحرك فرع النشر أثناء تطبيقها ثم ينشر Workflow نسخة قديمة بعد تغيير الفرع.
- سيُضاف تحقق ثانٍ بعد تطبيق Migrations وقبل أمر Wrangler مباشرة: Preview يجب أن يظل على SHA المختبَر وأن يحتوي أحدث Main، وProduction يجب أن يظل على SHA المختبَر. الملفات المحددة: `.github/workflows/deploy-preview.yml`, `.github/workflows/deploy-production.yml`, `tests/test_deployment_portability.py`.

## إغلاق مراجعة سباق النشر — 2 ديسمبر 2026

**آخر SHA للكود تمت مراجعته:** `0cb0576f87a26d6f6edf5a9c89a4af38aca660c5`

تم تنفيذ ما كان مسجلاً أعلاه كعمل متبقٍ:
- Preview: CI يعمل على Push إلى الفرع `preview`؛ Workflow النشر ينتظر نجاح CI على نفس SHA، ويحدّث remote-tracking refs صراحةً، ويتحقق من Main وPreview قبل Migrations، ثم يعيد التحقق من Preview وMain بعد Migrations مباشرةً قبل نشر Worker.
- Production: Workflow ينتظر CI على Main، ويحدّث remote-tracking ref صراحةً، ويتحقق من Main قبل Migrations ثم مرة أخرى بعد Migrations مباشرةً قبل نشر Worker.
- في المسارين: البناء وفحص إعداد Supabase وحساب Cloudflare يسبقان Migrations. لم يُشغّل أي Workflow نشر أثناء هذه المراجعة.
- اختبارات العقود والتوثيق عُدلت لتثبت ترتيب CI والبناء والتحقق وMigrations والنشر.
- الحالة الحالية لـPR #57: OPEN / DRAFT / NOT MERGED، قابل للدمج، 73 ملفًا متغيرًا، و710 commits في تاريخ الفرع؛ يظل Squash merge هو الأنسب بعد اجتياز جميع بوابات القبول.
- لا توجد Status Checks أو Workflow Runs على SHA الحالي. لا يمكن اعتبار أي اختبار ناجح قديم إثباتًا لهذه النسخة.
- قائمة القبول: 66 بندًا، 7 مكتملة و59 غير مكتملة/غير مثبتة. لا تزال المراجعة البصرية والطباعة الفعلية وقياس الأداء وإجراءات حركات المخزون اليدوية مفتوحة.

لم يحدث دمج أو نشر أو تطبيق Migrations أو كتابة على قاعدة Production.

## تحديث تنفيذ حواجز النشر — 2 ديسمبر 2026

تصحيحًا للقسم السابق: تم تنفيذ فحص ثبات SHA الثاني بالفعل في كلا Workflow بعد Migrations ومباشرة قبل أمر Wrangler. كما أصبح فحص الحداثة يستخدم refspecs صريحة لتحديث `origin/main` و`origin/preview` بدل الاعتماد على `FETCH_HEAD`. تمت إضافة `feat/**` إلى Push triggers في CI حتى يعمل CI على فرع PR الحالي عند وصول Push عادي.

**آخر لقطة كود تمت مراجعتها:** `cac0c8c4d4a35876d7ef5c9b97bc2d2d4db2b864`  
**حالة PR #57:** OPEN / DRAFT / NOT MERGED / MERGEABLE، 73 ملفًا متغيرًا، و713 commit في تاريخ الفرع وقت التحديث.  
**CI على هذه اللقطة:** لا توجد Status Checks أو Workflow Runs.  
**الإجراءات:** لم يحدث نشر أو دمج أو تطبيق Migrations أو كتابة على Production.


## الحالة المرجعية الأحدث — 2 ديسمبر 2026

- PR #57 ما زال OPEN / DRAFT ولم يُدمج. Base `main`: `bc5251840586414af4abd85d6bec6051fd7ada61`. رأس PR عند بداية هذا التحديث: `a12d6dd66be49f6d191a2d100f2d14c824782954`.
- الفرق: 73 ملفاً، 5,108 إضافة، 944 حذفاً، و714 commit. التاريخ طويل جداً؛ عند الجاهزية يُفضّل Squash Merge.
- لم تظهر CI runs أو Status Checks على الرأس الحالي، وآخر نجاح قديم لا يغطي التعديلات اللاحقة. أضيفت إلى CI فحوص syntax لوحدات audit-trail وlifecycle وerror-log-panel.
- إصلاحات هذه الجولة: update_work_order idempotency مع replay test؛ مفتاح ثابت عبر retry؛ تعديل شروط فواتير Manager sales المؤهلة؛ إزالة تكرار CSS في dialogs/style/rebuild؛ إصلاح تصنيف وفلاتر إجراءات audit؛ دعم تفاصيل stock_movement من bootstrap؛ إتاحة reverse للهالك وcash transfers؛ تحسين تموضع dropdown عبر visualViewport؛ تباين dark mode؛ placeholders للمساعد وإدراج أوامر الإنتاج المكتملة؛ إخفاء edit/reversal غير المدعوم لأوامر الإنتاج؛ والتحقق من تواريخ master reporting period.
- ملاحظة تصحيحية: تم فحص شرط الحسابات ذات الرصيد الصفري مقابل الاختبارات الموجودة، وتبين أن إبقاء الحساب ذي صافي صفر مع نشاط فعلي سلوك مقصود؛ أُعيد هذا السلوك ولم يُغيّر.
- تم التحقق من تطابق cache versions في index.html وsw.js والوحدات المشتركة؛ Service Worker cache أصبح `factory-v460`.
- لم يحدث نشر Preview أو Production، ولم تُطبق migrations أو تُكتب بيانات على Supabase Production. نشر Preview سيطبق migrations على Production المشتركة، لذا يتطلب نجاح CI ومراجعة SQL أولاً.
- ما زال غير مكتمل: مراجعة نهائية موثقة لكل الـ73 ملفاً، تشغيل CI على الرأس الحالي، اختبار بصري فعلي لكل المقاسات والثيمات، اختبار طباعة من المتصفح، قياس الأداء، ثم قرار الدمج والنشر والتحقق بعدهما.


## تثبيت هوية SHA التي يختبرها CI — 2 ديسمبر 2026
- فحص `.github/workflows/ci.yml` كشف أن Checkout في PR يستخدم اسم الفرع (`github.head_ref`) بدلاً من SHA الحدث؛ إذا تحرك الفرع قبل بدء Job فقد يختبر CI كوداً مختلفاً عن SHA المرتبط بنتيجة GitHub.
- سيُثبّت Checkout على `github.event.pull_request.head.sha` في أحداث PR، وعلى `github.sha` في أحداث push، لضمان أن SHA المختبَر هو نفسه الذي تستخدمه بوابات النشر. الملفات المحددة: `.github/workflows/ci.yml`, `tests/test_deployment_portability.py`.

- مراجعة مظهر نافذة حركة المخزون أوضحت أن قواعد `factory-audit-payload` محصورة داخل `#factory-audit-panel` بينما التفاصيل تفتح في Modal مستقل؛ ستُضاف قواعد مستقلة للـModal حتى لا تظهر البيانات دون تنسيق. الملفات: `legacy/js/app.js`, `legacy/css/overlays.css`, `tests/test_audit_trail_and_warehouse_guards.py`.


### استكمال مراجعة الكود — 2 ديسمبر 2026
- رأس PR #57 عند بدء هذه الجولة: `458c49596578f49901e1da81296f4a07006cf59d`، الحالة OPEN / Ready for review، والـbase هو `main`؛ 73 ملفاً متغيراً و748 commit. يلزم إعادة تثبيت SHA قبل أي قرار دمج أو نشر لأن الفرع تحرك عدة مرات أثناء المراجعة.
- أُضيف حارس إلى `update_journal_entry` يمنع نقل قيد من فترة محاسبية قديمة مغلقة إلى فترة جديدة مفتوحة، مع اختبار تكاملي على PostgreSQL معزول. لا تُعتبر النتيجة مختبرة حتى نجاح CI على SHA النهائي.
- توحيد تفاصيل حركة المخزون: شاشة سجل التدقيق تستدعي `window.viewStockMovement` canonical في `app.js` بدلاً من نسخة مكررة؛ تفاصيل الحركة تشمل اللون/المقاس والتكلفة والمصدر والملاحظات وحالة العكس.
- تم تصحيح تحميل `overlays.css` lazy عبر إتاحة `factoryEnsureOverlayStyles` على `window`، وإضافة CSS عام مستقل لـModal تفاصيل حركة المخزون واختبارات تمنع رجوع المشكلة.
- راجعت مسارات الفلاتر العامة والفترة المحاسبية؛ `S.rep` هو المصدر العام، ومسح فلاتر الشاشة يعيد تاريخها إلى الفترة الرئيسية. اختبار الحفظ الفعلي للفترة موجود، لكن لا توجد نتيجة CI حديثة على SHA الحالي.
- تحققت من وجود 19 ملف اختبار/سكربت مشاراً إليها في CI. هذا فحص ملفات ساكن فقط وليس بديلاً عن تشغيل CI.
- لا توجد حتى الآن Workflow Runs أو Status Checks على رأس PR الذي فُحص. لم يحدث دمج أو نشر أو تطبيق Migrations أو كتابة على Supabase Production.
- لا يزال التحقق البصري الفعلي على Desktop/Tablet/Mobile وLight/Dark، ومعاينة الطباعة، وقياس الأداء غير منفذ. اتصال المتصفح المتاح لم يسمح بقراءة/التحكم في جلسة التطبيق.
- مسار النشر المعتمد في `docs/PROJECT_GUIDE_AR.md`: دمج PR إلى `main` أولاً، ثم تحديث `preview` إليه بعملية fast-forward. نجاح CI على `main` يشغّل نشر Worker الإنتاج تلقائياً؛ ونشر Preview يطبق Migrations على قاعدة Production المشتركة. لم يتم تنفيذ أي من ذلك في هذه الجولة.


### تحديث صلاحيات الحذف وحماية الفترات — 2 ديسمبر 2026
- أثبت الفحص المباشر لتعريفات Production أن `public.cancel_work_order` كان يعتمد على صلاحية إدارة الإنتاج دون فرض `document:delete` داخل RPC؛ هذا كان يسمح بتجاوز شرط الواجهة.
- أضيفت Migration جديدة مستقلة `20261202171653_enforce_work_order_cancel_and_closed_journal_period_guards.sql` بدلاً من الاعتماد على تعديل Migration سبق تطبيقها في بيئة الاختبار. وهي تفرض `document:delete` في `cancel_work_order`، وتضيف Trigger يمنع تعديل بيانات القيد اليدوي إذا كانت فترته الأصلية مغلقة، مع السماح بتحديث رابط العكس فقط.
- أُضيفت Migration إلى `scripts/apply_migrations.py` و`scripts/verify_migrations.py`، وأضيفت اختبارات التحقق من النسخة والـRPC والـTrigger والصلاحيات. كما أضيف اختبار تكاملي لمستخدم لديه صلاحية كتابة الإنتاج دون صلاحية الحذف.
- طُبقت Migration الجديدة على مشروع `MSFactory-Testing` فقط، ثم تم التحقق قراءةً من تعريف RPC، ووجود Trigger، ومنع `authenticated` و`anon` من تنفيذ دالة Trigger الخاصة مباشرة. لم تُجرَ كتابة على بيانات الأعمال.
- راجعت سجل Migrations في Production: لم تُطبق Migration الجديدة ولا Migrations PR #57 بعد. لم يحدث أي تعديل على بيانات Production.
- رأس PR بعد هذه الإضافات: `522c8a2581223ebe2393e1b363740c8559ff559f`، 74 ملفاً و763 commit، OPEN / Ready for review، والدمج ممكن بحسب لقطة GitHub الحالية.
- ما زالت لا توجد Workflow Runs أو Status Checks على رأس PR الحالي؛ الاختبار المباشر على MSFactory-Testing لا يعوض CI الكامل.


### مراجعة إضافية لصلاحيات Manager Import — 2 ديسمبر 2026
- فحص Supabase Security Advisor في `MSFactory-Testing` كشف دالتين SECURITY DEFINER في مخطط `public` يمكن لـ`anon` استدعاؤهما: `get_manager_import_source_object_types` و`get_manager_import_source_objects`. تعريفاهما يفرضان `auth.uid()` و`settings:manage` داخلياً، لكن منح EXECUTE لـanon غير لازم.
- أضيفت Migrationان متتاليتان قابلتان لإعادة التنفيذ بأرقام Supabase الفعلية `20261202172047` و`20261202172058` لإزالة EXECUTE من `PUBLIC/anon` ومنحه إلى `authenticated` فقط. التكرار idempotent؛ كلا الإصدارين موجودان في سجل اختبار Supabase، ولذلك أُدرجا كلاهما في ملفات المستودع والـrunner ونسخة التحقق.
- تحقق SQL بعد التطبيق: `anon` لا يستطيع تنفيذ الدالتين، و`authenticated` يستطيع؛ كما اختفت تحذيرات anon SECURITY DEFINER من فحص Security Advisor في بيئة الاختبار. بقيت تحذيرات عامة لدوال RPC المتاحة للمستخدمين المسجلين، إضافة إلى إعداد Leaked Password Protection المعطل؛ لم تُغيّر إعدادات Auth.
- كل تغييرات Supabase في هذه الجولة طُبقت على `MSFactory-Testing` فقط. لم تُطبق أي Migration أو تعديل صلاحيات على Production.
- رأس PR عند هذه الجولة: `c5627276adb8f607a64e2d9c0d0b8dc87c52006a`، 76 ملفاً متغيراً و774 commit، OPEN / Ready for review. لم تظهر Workflow Runs أو Status Checks على هذا الرأس.

## 2026-12-02 continuation — backend integration verification

Verification snapshot before this log update: PR #57 was open and ready for review, mergeable, based on `main`, with 75 changed files and head `8f4d2cbc600a5ea1b8d9bca9c2b5b1a50efb817f` (779 commits ahead, zero commits behind).

### Test database only

- Brought the isolated MSFactory test project up to the relevant migration schema, including the prerequisite `20261125233000_backend_screen_permissions.sql` and the pending migration set through `20261201220000_bootstrap_invoice_journal_links.sql`. The test project already contained the `20261202171653` guard migration.
- No migration was applied to the Production Supabase project. Its migration history was checked and remained unchanged.
- Created synthetic users, accounts, supplier/item fixtures, work order, journal entry, and purchase invoice only in the test project.

### Actual database scenarios exercised

1. **Bank-only cash transfer:** used a viewer/custom test user with `bank:write` and `document:delete`, and verified `journal:manage` was false. `public.post_journal_entry` successfully posted a cash-only transfer; `public.reverse_journal_entry` successfully reversed it. The bootstrap response was then checked for `is_cash_only`, `reversed_by_entry_id`, and `reverses_entry_id`.
2. **Work-order edit:** created and edited a draft order, changed output quantities, retained the material line, added a cost, replayed the same idempotency key, and verified the resulting output/material/cost rows and a single update audit event.
3. **Manual journal edit:** updated a posted manual entry and verified the memo, balanced debit/credit totals, and update audit event.
4. **Issued purchase invoice edit:** edited an issued local purchase invoice. The original journal was reversed, a replacement journal was posted, and the expected stock receipt / void / replacement receipt movements were present.
5. **Purchase edit guard:** transferred the received stock out of its source warehouse, retried the edit, and verified it was rejected without changing the invoice total or its replacement journal link.

### Fixes added from these findings

- Client permission hydration now honors explicit granular permission overrides for `account:manage`, `journal:manage`, and `document:delete`; bank-screen write access is resolved consistently with the server.
- Journal reversal UI now requires the separate delete permission.
- Private journal helpers now honor the bank-screen path for cash-only transfers while retaining journal-management requirements for ordinary manual journals.
- Bootstrap now returns cash-only classification and both directions of journal reversal linkage. Cash-only entries are not offered as editable manual journals.
- Added PostgreSQL integration coverage for the bank-only transfer lifecycle and bootstrap reversal metadata, plus static UI/permission contract assertions.
- Removed the duplicate `20261202172058_revoke_anon_manager_import_source_read.sql`; the identical `20261202172047` migration remains, and the apply/verify registries now list it once.

### Static performance and review checks

- `legacy/js/app.js`: 474,682 UTF-8 bytes against the 630,000-byte source budget.
- Initial stylesheet set: 297,790 UTF-8 bytes against the 300,000-byte source budget. This passes narrowly; it is a source-size check, not a browser performance measurement.
- PR patch scan: 75 files; no added conflict markers, TODO/FIXME/XXX markers, debugger statements, console.log calls, or eval/new Function usage. Remaining trailing whitespace is in Markdown hard-break formatting.
- Print contract tests exist, but actual browser print rendering has not yet been verified.

### Remaining release gates

- No GitHub Actions workflow run or commit status was available for the latest PR head at this verification point. The workflow is configured for feature-branch pushes and checks out the exact PR head, but CI success is not claimed.
- Desktop/tablet/mobile visual verification in light and dark themes remains outstanding because the connected browser session could not access the preview host.
- Actual print rendering and real-device performance measurements remain outstanding.
- PR #57 has not been merged. No preview or Production deployment has been performed. The existing release policy requires the preview deployment path to follow `main`; merging to `main` also triggers the Production deployment workflow, and the preview workflow applies pending migrations to the Production database. This must be resolved explicitly before publishing a preview-only release.


## استئناف المراجعة المستقلة — 2 ديسمبر 2026، 20:20 بتوقيت القاهرة

- تم التحقق مباشرة من GitHub: PR #57 مفتوح وقابل للدمج، لكنه ليس Draft حالياً (Ready for review). رأس الفرع قبل هذا التحديث: `53931c5c7b4505ffd25e02142f14e758cf34fb9e`؛ قاعدة PR هي `main` عند `bc5251840586414af4abd85d6bec6051fd7ada61`.
- يعرض GitHub حالياً 75 ملفاً متغيراً، و5,789 إضافة، و978 حذفاً. قائمة الملفات المسترجعة تشمل ملفات الواجهة والخادم و6 migrations وملفات الاختبار والتوثيق.
- لا توجد Workflow Runs أو Status Checks مرتبطة برأس PR الحالي، سواء استعلام حدث pull_request أو push. لا يجوز الاستناد إلى نجاحات SHA أقدم.
- لا توجد مراجعات أو Review Threads أو تعليقات على PR.
- فرع `preview` الحالي عند `94d3fde9f46898dd41e540729021f5ec74f8f21b`، ونجح له نشر Preview سابق (run `46864043372`). رأس PR الحالي لاحق لهذا الفرع تاريخياً، لكن دليل المشروع يلزم أن تمر الترقية عبر Main ثم Fast-forward إلى Preview؛ لا يُحرّك Preview مباشرة من فرع ميزة.
- مسار Preview في رأس PR يشغّل 20 Migration على Supabase Production قبل نشر Worker؛ لذلك لم يُشغّل Workflow النشر ولم تُطبق أي Migration أو كتابة على Production. تمت مراجعة أولية لسياسات بعض SQL، وما زالت المراجعة التفصيلية والتوافق مع سجل Migration الفعلي مطلوبين.
- قائمة القبول الرسمية ما زالت تسجل التحقق البصري على Desktop/Tablet/Mobile وLight/Dark، الطباعة الفعلية، قياس الأداء، ومراجعة التغييرات كاملة كعناصر غير منجزة.
- الخطوة التالية: تشغيل CI على رأس جديد بعد تحديث هذا السجل، ثم معالجة أي إخفاقات، ومواصلة مراجعة التغييرات والـSQL، ثم استكمال أدلة القبول. لا دمج أو نشر قبل إغلاق بوابات التحقق.
- طلب المستخدم الحالي: بعد إكمال المهمة، نشر Preview فقط. يجب عدم إطلاق نشر Production عرضياً؛ مسار المشروع الموثق يربط دمج Main بنشر Production، ولذلك يجب حل هذا التعارض عبر مسار نشر معتمد لا يتجاوز قواعد المشروع ولا يغيّر Production دون قصد.

الحالة بعد هذه المراجعة: IN_PROGRESS. لا دمج، لا نشر جديد، لا Migration على Production، ولا كتابة بيانات إنتاج.


## إصلاح تعارض صلاحية سجل التدقيق — 2 ديسمبر 2026

- كشفت المراجعة أن audit:view ممنوحة لدور المحاسب في سياسة الصلاحيات الخلفية، لكن واجهة سجل التدقيق كانت تقصر الدخول على owner/admin فقط؛ وبذلك يُحجب السجل عن المحاسب رغم امتلاكه الصلاحية الفعلية.
- تم تعديل legacy/js/supabase.js لإظهار الصلاحية الفعلية المحسوبة permissions.audit_view، مع احترام منح/منع الصلاحية الصريح، وإضافة audit:view إلى صلاحيات المحاسب الافتراضية.
- تم تعديل legacy/js/audit-trail.js للتحقق من الصلاحية المحسوبة بدلاً من تثبيت الدور، وتحديث tests/test_audit_trail_company_scope.py لتغطية هذا العقد.
- Commits الإصلاح: 848a6650, 8f79d736, 29d987e9.
- هذا إصلاح واجهة وصلاحيات قراءة فقط؛ لم يتغير RLS أو أي بيانات. لم يتم تشغيل CI على SHA الناتج حتى الآن، لذلك يظل الإصلاح IMPLEMENTED / UNVERIFIED إلى أن ينجح CI.


## معالجة إخفاق CI — 2 ديسمبر 2026
- فشل CI على commit 533bf6ca في اختبار disposable PostgreSQL عند assertion: started work orders must not be edited in place. السبب: update_work_order كان يعيد نتيجة idempotency المخزنة قبل فحص حالة أمر الإنتاج الحالية.
- تم تعديل Migration 20261201190000_update_draft_work_orders.sql لتقديم فحص lifecycle والآثار المخزنية/المحاسبية على replay للنتيجة المخزنة؛ لذلك لا يعود الطلب بنجاح قديم بعد بدء أمر الإنتاج.
- مراجعة مماثلة كشفت أن update_journal_entry كان يعيد نتيجة idempotency قبل فحص الفترة المحاسبية. تم نقل replay بعد التحقق من أن الفترة الأصلية وفترة الوجهة مفتوحتان، مع إضافة فحص الفترة الأصلية قبل replay.
- أضيف اختبار تكاملي إلى scripts/test_supabase_migration.py ينجح فيه تعديل القيد قبل إغلاق الفترة ثم يتأكد أن إعادة الطلب بنفس idempotency key تُرفض بعد إغلاقها.
- Commit الإصلاحات: 2bebe26c (أمر الإنتاج)، 24ed7c4e (قيد اليومية)، b82b01a8 (اختبار regression).
- CI لم يُعد تشغيله بعد هذه الإصلاحات؛ الحالة UNVERIFIED حتى تشغيل test على الرأس الجديد.
- Agent delivery gate فشل لأن PR body يفتقد أقسام التسليم الإلزامية ومعايير AC وقائمة التسليم الكاملة. سيُعاد بناء الوصف بدليل حقيقي، ولن تُعلّم البنود غير المثبتة كمكتملة.


## مراجعة مستقلة إضافية — 2 ديسمبر 2026، 20:45 بتوقيت القاهرة

- رأس PR #57 عند التحقق: `2bebe26c864370c7c26709a20bb090312549415c`؛ الحالة OPEN / Ready for review، والقاعدة الحالية `main`، وGitHub يعرض 75 ملفاً و5,832 إضافة و982 حذفاً. GitHub يؤكد أن الدمج ممكن تقنياً.
- لا توجد Workflow Runs على هذا الرأس لأي من حدثي `push` أو `pull_request`؛ لا يجوز اعتبار نتائج SHA أقدم بديلاً عن CI للرأس الحالي.
- مقارنة الفروع: `main` عند `bc5251840586414af4abd85d6bec6051fd7ada61`، و`preview` عند `94d3fde9f46898dd41e540729021f5ec74f8f21b`. فرع Preview يحتوي Main بالكامل ويتقدم عليه بـ317 commit؛ وفرع PR يحتوي Preview بالكامل ويتقدم عليه بـ478 commit. لذلك يمكن توجيه PR إلى `preview` ثم الدمج هناك لنشر Preview فقط، دون دمج إلى Main أو إطلاق Production.
- تم التحقق من حساب Supabase المرتبط الصحيح: Production `wgdldjvmjrvpzqivauii` وTesting `lwdoxnetioqtgmkloygp`. لم تُنفذ أي كتابة أو Migration على Production.
- استعلام قراءة فقط على Testing أكد وجود RPCs الجديدة `update_work_order` و`update_journal_entry` و`update_invoice_draft` و`cancel_work_order`، وأنها متاحة لـ`authenticated` وغير متاحة لـ`anon`. كما أن `factory_load_bootstrap` يعمل بصلاحية `SECURITY INVOKER`، ومشغل حماية القيود في الفترات المغلقة موجود.
- فحص Supabase Issues لم يُظهر أي Critical issues في Production أو Testing. توجد تحذيرات قائمة تشمل تعطيل Leaked Password Protection وعدداً من دوال SECURITY DEFINER المتاحة للمستخدمين المسجلين؛ لا يُعد ذلك إثباتاً لعدم وجود مخاطر، ويجب مراجعة صلاحيات الدوال المتأثرة ضمن النطاق الأمني.
- Migration history في Production لم يتغير أثناء هذه المراجعة؛ ما زالت Migrations الجديدة الخاصة بهذا PR غير مطبقة. اختبار الدوال أعلاه كان على Testing فقط.
- فشل الوصول البصري إلى Preview من جلسة المتصفح بسبب عدم امتلاك الامتداد صلاحية قراءة نطاق الموقع، وجهاز Desktop Commander المسجل غير متصل. لذلك لم يتم ادعاء اجتياز فحص Desktop/Tablet/Mobile أو Light/Dark أو معاينة الطباعة الفعلية أو قياس الأداء.
- تصحيح قرار النشر بعد مراجعة AGENTS.md: لا يجوز توجيه PR ميزة مباشرة إلى `preview`. يجب دمجه في `main` ثم Fast-forward لفرع `preview`. وبما أن نجاح CI على Main يطلق Workflow الإنتاج تلقائياً، فإن طلب المستخدم Preview فقط يتطلب بوابة استثناء محددة لهذا الإصدار تمنع نشر Worker الإنتاج دون تعطيل مسار النشر المعتاد. لم تُنفذ هذه البوابة بعد، ولا دمج قبل تنفيذها والتحقق منها.

الحالة: IN_PROGRESS. لا دمج، لا نشر، لا Migration على Production، ولا كتابة بيانات Production.


## معالجة إخفاق CI في صلاحيات التحويل البنكي — 2 ديسمبر 2026
- فشل تشغيل CI رقم 46933639876 على SHA 53931c5 في مرحلة Replay recovered production history plus forward deltas، عند اختبار bank-only cash transfer. السبب: public.post_journal_entry سمح بصلاحية شاشة البنك، ثم استدعى الدالة الداخلية التي اشترطت journal:manage مجدداً؛ كما كان مسار عكس التحويل يمر بالحارس الداخلي نفسه.
- أضيفت Migration تصحيحية مستقلة في forward migrations برقم 20261202180000، وأضيف النظير إلى reconciliation-candidate برقم 20261130230000 حتى ينجح كل من اختبار سلسلة الاستعادة واختبار سلسلة migrations الحالية دون تعديل ملفات التاريخ المسترجع.
- التعديل يجعل التحويل البنكي النقدي فقط يعتمد على bank:write مع التحقق من أن كل الحسابات نقدية، ويظل إنشاء القيد اليدوي العادي مشروطاً بـ journal:manage وje:write. عكس التحويل يشترط document:delete وصلاحية البنك، مع إبقاء صلاحيات القيد العامة للحركات الأخرى. كما قُيد تعريف cash-only على القيود اليدوية غير المرتبطة بمصدر.
- أضيفت Migration الجديدة إلى scripts/apply_migrations.py، واختبار سلبي يرفض حساباً غير نقدي في مسار bank-only. اختبار السلسلة الحالي يتضمن بالفعل إنشاء التحويل وعكسه دون journal:manage.
- Commits: 71eaa9a0، e2fa208f، 74a7d52e، bda36877، 207d8217، 01dd928b.
- لم يُشغّل CI على الرأس الجديد بعد. لا تزال نتائج النجاح مطلوبة قبل الدمج أو النشر، ولم تُطبق أي Migration على Production.


## إصلاحات مراجعة الكود الإضافية — 2 ديسمبر 2026، 21:15 القاهرة

- قبل هذا التحديث كان رأس PR هو `77af8f92048d19c5d7fd733d8b362dbe5034f20e`، والهدف `main`، والفرع مفتوح Ready for review وقابل للدمج تقنياً. يعرض GitHub 77 ملفاً و6,340 إضافة و986 حذفاً.
- اكتشفت أن لقطات الاستعادة في Write Bridge لم تشمل `S.L` في عدة عمليات تنشئ/تعدل قيوداً محاسبية. عند فشل الكتابة مع تعذر إعادة المزامنة، كان يمكن أن تبقى قيود متفائلة غير مؤكدة محلياً. أُضيف `L` إلى قوائم المراقبة والاستعادة في حفظ الفواتير والقيود والسندات والهالك وأوامر الإنتاج وتكاليفها، وأضيفت `po` لاستعادة تكلفة أمر الإنتاج. Commit: `0829863b`.
- أضيف اختبار Regression لعقد استعادة قيود اليومية والإنتاج عند فشل الكتابة: `scripts/test_write_bridge_queue.mjs`. Commit: `85262389`.
- كانت حقول موديل الصنف وصورته لا تعود من قاعدة البيانات ولا تُرسل عند حفظ الصنف رغم وجود `description` و`image_url` في مخطط items وRPCs. تم ربط القراءة والكتابة بهذين الحقلين: `read-bridge.js` و`write-bridge.js`. Commits: `eaf3807e` و`4bfd2a57`.
- أضيف اختبار لعقد مسار تحديث الصنف والاحتفاظ بالموديل والصورة: `scripts/test_write_bridge_queue.mjs`. Commit: `628cc5be`.
- لا تزال هناك فجوات أخرى اكتشفتها المراجعة ولم تُصلح بعد: الرصيد الافتتاحي الذي يظهر في نموذج إنشاء الصنف لا يدخل في RPC إنشاء الصنف؛ سعر الجملة غير ممثل بعمود في جدول items؛ وخيار تحميل الهالك على أمر إنتاج لا يمرر رقم أمر الإنتاج إلى `record_inventory_damage`. لا يجوز اعتبار هذه الخيارات محفوظة بأمان قبل تنفيذ دعمها ذرياً أو منعها صراحة برسالة واضحة.
- لا توجد Workflow Runs أو Commit Status على رأس الفرع الحالي؛ التعديلات التي أُنشئت عبر GitHub API لم تنتج CI قابلاً للتحقق. اختبارات الملفات الجديدة لم تُشغّل بعد، فلا تُعد مكتملة.
- ما زال فحص المتصفح الفعلي والطباعة والأداء غير متاح بسبب صلاحيات Host في امتداد المتصفح وعدم اتصال جهاز Desktop Commander.
- PR ما زال موجهاً إلى `main` وفق قاعدة المشروع. لم يُدمج ولم يُنشر. لا Migration أو كتابة بيانات على Production.


## متابعة مراجعة الأصناف وبوابة Preview فقط — 2 ديسمبر 2026، 21:40 القاهرة

- رأس PR قبل هذا التحديث: `96f1bdee3ee0aa85fd977d469f9a2e3a95cc8111`؛ الحالة OPEN / Ready for review / mergeable، Base `main` عند `bc5251840586414af4abd85d6bec6051fd7ada61`، 78 ملفاً و6,868 إضافة و1,007 حذف.
- تم استكمال إصلاح الصنف: Migration `20261202210000_create_item_opening_balance_and_wholesale_price.sql` تضيف `wholesale_price` وتعدل `create_item_with_variants` و`update_item`. إنشاء الصنف مع رصيد افتتاحي ينفذ حركة الاستلام وطبقة المخزون وقيد اليومية داخل نفس المعاملة؛ مفتاح idempotency الخارجي يحمي إنشاء الصنف والداخلي يحمي حركة الاستلام. لا يُسمح برصيد افتتاحي دون `stock:manage`.
- تم تحديث `legacy/js/write-bridge.js` لحساب كمية الرصيد الافتتاحي من حركة `stk()` المحلية وإرسالها إلى RPC، وربط حركة المخزون بمعرفها السحابي بعد نجاح RPC. تم تحديث `legacy/js/read-bridge.js` لقراءة سعر الجملة والموديل والصورة.
- تم تحديث `scripts/apply_migrations.py` و`scripts/verify_migrations.py` و`scripts/test_production_migration_runner.py`. اكتُشف وأُصلح أيضاً غياب Migration `20261202180000` من قوائم التحقق المتوقعة.
- أضيف اختبار PostgreSQL تكاملي لإنشاء الصنف والرصيد الافتتاحي، وإعادة الطلب بنفس idempotency key، وتحقق stock_on_hand والـjournal، ثم تعديل wholesale/model/image. كما أضيفت اختبارات عقد JS للمسار.
- Migration طُبقت على `MSFactory-Testing` فقط. اختبار SQL حي داخل كتلة ذات rollback تحقق من: item واحد، movement واحد، journal entry واحد، كمية 5 وقيمة 35، replay يعيد نفس IDs، تحديث metadata، ورفض wholesale السالب. كل كتابة الاختبار تراجعت؛ استعلام لاحق أكد عدم بقاء item/movement/idempotency rows.
- Production `wgdldjvmjrvpzqivauii` تم فحصه قراءة فقط: `wholesale_price` غير موجود، Migration `20261202210000` غير مطبقة، وعدد الأصناف 71. لم تُجر أي كتابة أو Migration على Production.
- أُلغي اقتراح بوابة marker الخاصة بـPR #57 بعد تصحيح وجهة PR إلى `preview`: دمج PR إلى Preview لا يشغّل Production workflow أصلاً، ولا حاجة إلى استثناء خاص في مسار الإنتاج.
- مسار هالك المخزون المرتبط بأمر إنتاج لا يملك حالياً ربطاً ذرياً بين RPC وتكلفة الأمر. بدلاً من تركه يحفظ هالكاً دون تكلفة الأمر، يمنع Write Bridge هذا الاختيار برسالة واضحة ولا يرسل أي كتابة. هذه وظيفة متابعة؛ الهالك غير المرتبط بأمر إنتاج يبقى متاحاً.
- لا توجد Workflow Runs أو Commit Status على الرأس الحالي `96f1bdee...`; الاختبارات الجديدة لم تُشغّل عبر CI. لا دمج أو نشر حتى الآن.
- الفحص البصري الحقيقي، الطباعة A4 من المتصفح، وقياس الأداء ما زالت غير مكتملة. امتداد المتصفح لا يملك صلاحية host للمواقع المطلوبة، وDesktop Commander غير متصل.
- تصحيح مسار التسليم بعد مراجعة ملفات النشر الفعلية: PR #57 يستهدف `preview` أولاً وفق `docs/BUILD_AND_PREVIEW_AR.md` و`cloudflare/README.md`. التفسير السابق بأن AGENTS.md يفرض أن يكون أساس PR هو `main` غير دقيق؛ AGENTS يحدد Main كمرجع الكود المعتمد وترقية النسخة المختبرة إليه بعد معاينة Preview.
- بعد نجاح CI، يُدمج PR إلى `preview` فقط؛ ينشر Preview Worker ويطبق Migrations المراجعة على قاعدة Supabase Production المشتركة. لا يُنشر Production Worker ولا تُجرى اختبارات كتابة على قاعدة Production.
- بعد إكمال الفحص البصري والتشغيلي واعتماد النسخة، يُنشأ PR ترقية من `preview` إلى `main`؛ عند نجاح CI على Main يُنشر Production Worker عبر المسار المعتاد. لا يلزم marker خاص بـPR #57 لأن PR الحالي لا يستهدف Main.
- لأن PR #57 يستهدف `preview`، فإن دمجه لا يشغّل `deploy-production.yml` ولا يغيّر Production Worker.
- لم يحدث دمج أو نشر. لم تُطبق Migration على Production ولم تُكتب بيانات اختبارية عليها.


## استئناف التنفيذ — 3 ديسمبر 2026

- تم retarget لـPR #57 من `main` إلى `preview` بعد التأكد من أن رأس الفرع يتضمن Preview وأن المقارنة لا تتطلب تحديثاً قسرياً؛ GitHub أكد `mergeable=true`.
- CI نجح على SHA `fa900edb05a16f73be68849de9d3a33eba9f30cf`: بناء Worker، اختبارات JS/Deno، PostgreSQL وRLS، replay للتاريخ المستعاد، واختبارات التغطية.
- أضيفت Migration `20261203040000` لتصنيف عكس التحويل النقدي اليدوي كحركة نقدية فقط إذا كان القيد الأصلي والعكسي مكوّنين من حسابات نقدية، مع تحقق عضوية الشركة.
- عُدلت اختبارات replay التاريخي لتختبر فقط ما هو موجود في تاريخ Production المعاد بناؤه، بينما تبقى اختبارات الميزات الجديدة مفعلة على سلسلة Migrations الحالية.
- عولجت عقود Regression القديمة بعد مراجعة التنفيذ الحالي: تصفية سجل التدقيق، صلاحية قيد اليومية، تطبيع screen_access، فلترة مساعد المبيعات حسب الفترة العامة، ومسار التراجع الموحد.
- استعيد تنسيق قائمة الاختيار المنقولة إلى body من خلال قواعد مشتركة في `style.css`، مع الحفاظ على حد CSS الأولي أقل من 300,000 بايت.
- إضافة المخزن تعتمد على Write Bridge؛ يتم تأجيل رسالة النجاح وإغلاق النافذة حتى نجاح الكتابة، ويعيد Write Bridge الحالة المحلية عند الفشل.
- Production Supabase فُحص قراءة فقط؛ سجل Migrations الحالي ينتهي عند `20261201171729`. لم تُطبق Migrations المعلقة ولم تُكتب بيانات أعمال.
- تحذيرات Supabase الموجودة مسبقاً تشمل تعطيل Leaked Password Protection وتحذيرات SECURITY DEFINER عامة؛ لم تُغيّر هذه الجولة إعدادات Auth أو سياسات الأمان خارج نطاقها.

### ما تبقى
1. إكمال مراجعة diff النهائي لكل الملفات الـ76 والتأكد من عدم وجود تكرار أو تعارض.
2. التحقق البصري الفعلي على Desktop/Tablet/Mobile وفي Light/Dark، وفحص الطباعة والأداء. لا توجد جلسة Browser متصلة حالياً تسمح بهذا الفحص.
3. بعد CI على الرأس النهائي: دمج PR إلى Preview، انتظار نجاح Workflow وWorker، ثم إجراء Smoke Tests للقراءة فقط.
4. بعد اعتماد Preview فقط: إنشاء PR ترقية Preview إلى Main؛ لا يتم نشر Production Worker قبل هذه الخطوة.


## الحالة النهائية للمراجعة الآلية — 3 ديسمبر 2026

- PR #57 يستهدف `preview`، ورأس الكود والـWorkflow الذي اجتاز CI هو `84995f56e806efb5ddaf9a5835d7898678019236`؛ GitHub أكد قابلية الدمج.
- نجح [CI run 47055747686](https://github.com/Mahmoudmongy/MSFactory/actions/runs/47055747686) على هذا الرأس.
- نتائج الاختبارات: 887 passed، 0 failed، Coverage 88.39%. فحوص PostgreSQL/RLS وReplay نجحت، وفحص CSS الأولي 299,782/300,000 بايت.
- أُزيل استثناء marker من Production workflow؛ Preview PR لا يشغّل مسار Production.
- لم يُدمج PR بعد ولم تُطبق Migrations على Production ولم يحدث أي نشر.
- التغيير الحالي تحديث توثيق فقط؛ CI سيُعاد على الرأس الجديد قبل الدمج.
- المتبقي: مراجعة diff النهائي لكل الملفات، دمج Preview ونشره، فحص الشاشات والطباعة والأداء، ثم اعتماد المستخدم للنسخة.

## أحدث حالة موثقة — 3 ديسمبر 2026، بعد CI النهائي

- PR #57 ما زال مفتوحاً وغير مدمج، والهدف `preview`، والفرع `feat/audit-editable-documents-ui-overhaul-20261201`.
- SHA الذي اجتاز CI: `57a187963d482922671fe379bc42a855812d029f`.
- حجم PR الحالي: 77 ملفاً، 5,881 إضافة، 976 حذفاً.
- [CI run 47060765025](https://github.com/Mahmoudmongy/MSFactory/actions/runs/47060765025): **SUCCESS**؛ 890 اختباراً ناجحاً، 0 فشل، Coverage 88.39%، مع نجاح Build وLint وJavaScript/Deno وPostgreSQL وRLS.
- تم إصلاح مسار CI التاريخي ليعيد تشغيل تاريخ Production المستعاد ثم 23 Migration لاحقة من الفرع الحالي. نجح التسلسل الكامل على PostgreSQL مؤقت؛ بذلك تم اختبار 103 Migration بالترتيب، وليس فقط سلسلة قاعدة جديدة.
- تم اكتشاف أن Bootstrap بعد Migration إدارة فواتير Manager كان يسقط حقول الصنف التي يستهلكها Read Bridge. أضيفت Migration `20261203050000_restore_item_master_fields_in_bootstrap.sql` لتغليف الدالة الأساسية داخل `private` وإرجاع `default_warehouse_id` و`description` و`wholesale_price` و`image_url` دون تغيير توقيع RPC العام. Migration آمنة لإعادة المحاولة، وتم اختبار إعادة تطبيقها على Testing.
- تم تعديل Read Bridge لاستخدام المخزن الافتراضي المحفوظ، وإضافة اختبار PostgreSQL يثبت عودة المخزن والموديل وسعر الجملة والصورة بعد Bootstrap.
- تم تعديل فلتر مخزن أوامر الإنتاج ليشمل المخازن الفرعية غير النشطة أيضاً حتى يمكن تصفية السجلات التاريخية، مع إظهار علامة «غير نشط»؛ المجموعات لا تظهر كخيارات فلترة.
- تم تطبيق Migration `20261203050000` على `MSFactory-Testing` فقط، والتحقق قراءةً من عودة حقول الأصناف الأربعة والمخزن الافتراضي. أُعيد تنفيذ SQL للتحقق من idempotency. لم تُنشأ بيانات أعمال دائمة.
- فُحص Production قراءةً فقط: دالة Bootstrap العامة موجودة، اسم الدالة الداخلية الجديد متاح، وصلاحية استخدام schema `private` موجودة للمستخدمين المسجلين. سجل Migrations في Production ما زال ينتهي عند `20261201171729`؛ لم تُطبق أي Migration ولم تُكتب بيانات.
- PR يحتوي حالياً 15 Migration لاحقة لسجل Production الحالي. Workflow Preview سيطبقها على Schema قاعدة Production المشتركة قبل نشر Preview Worker؛ لن يُنشر Production Worker، ولن تُجرى اختبارات كتابة على قاعدة Production.
- لم أتمكن من إجراء فحص بصري موثوق من جلسة المتصفح الحالية بسبب عدم منح امتداد المتصفح صلاحية نطاق Preview. لذلك تبقى معاينة Desktop/Tablet/Mobile وLight/Dark والطباعة الفعلية وقياس الأداء **UNVERIFIED**.
- لم يحدث دمج أو نشر حتى الآن.

### ما تبقى قبل إغلاق المهمة

1. استكمال المراجعة اليدوية لكل hunks في الملفات الـ77، لا الاكتفاء بمراجعة المسارات الحرجة.
2. دمج PR إلى `preview` بعد اكتمال المراجعة، وانتظار Workflow النشر ومطابقة SHA المنشور.
3. إجراء Smoke Tests للقراءة فقط على Preview، ثم التحقق البصري على Desktop/Tablet/Mobile وLight/Dark ومعاينة الطباعة وقياس الأداء.
4. لا يُنشأ PR ترقية إلى `main` ولا يُنشر Production Worker ضمن هذه المهمة.


## تصحيح اتساق صلاحية سجل التدقيق — 3 ديسمبر 2026

- أظهر فحص قاعدة `MSFactory-Testing` أن سياسة `audit_logs_owner_admin_only` سياسة RLS من نوع RESTRICTIVE وتسمح بالقراءة لدوري `owner` و`admin` فقط، حتى لو وُجدت صلاحية `audit:view` لمستخدم آخر.
- كان الفرع يمنح `audit_view` للمحاسب في الواجهة، ما يسمح بفتح اللوحة ثم يفشل تحميل السجل بسبب RLS. لم أوسّع صلاحيات قاعدة البيانات؛ تم الإبقاء على حد الأمان الحالي ومحاذاة الواجهة معه: سجل التدقيق متاح للمالك والمدير فقط.
- أزيل `audit:view` من الصلاحيات الافتراضية للمحاسب في `legacy/js/supabase.js`، وأضيف شرط الدور إلى `permissions.audit_view`، وتم تحديث `tests/test_audit_trail_company_scope.py` لمنع رجوع التعارض.
- هذا تعديل واجهة وصلاحيات فقط؛ لا توجد Migration أو كتابة على قاعدة Production.


## توحيد أهلية تعديل وعكس قيود اليومية — 3 ديسمبر 2026

- أظهر فحص بيانات `MSFactory-Testing` أن بعض القيود ذات `source_type='manual'` مرتبطة بحركة مخزون عبر `source_id`، بينما RPC التعديل والعكس العام يشترط أن يكون `source_id IS NULL`.
- كانت بعض شاشات اليومية وسجل التدقيق تسمح بمحاولة تعديل/عكس هذه القيود أو قيود عكسية/مولدة من مصادر أخرى. تم توحيد الشرط في الواجهة وطبقة الكتابة: لا يسمح بالمسار العام إلا لقيد يدوي غير مرتبط بمصدر، غير معكوس، والتحويل النقدي يسمح بعكسه فقط دون تعديله.
- تمت مواءمة شاشة اليومية، تفاصيل الحركة، سجل التدقيق، `editRef` و`editJ`، وحواجز `write-bridge`، مع الحفاظ على صلاحية التحويل النقدي البنكي عبر مسار العكس فقط.
- أضيفت/حُدثت اختبارات العقود لمنع ظهور هذه الأزرار أو تنفيذها على قيود مرتبطة بحركات مخزون أو قيود عكسية.

## تصحيح الحالة وربط التنفيذ الشامل — 4 ديسمبر 2026

هذا السجل تاريخي لمتطلبات PR57، ويُقرأ مع سجل التنفيذ الأحدث `docs/tasks/2026-12-03-user-full-requirements.md` الذي يحتوي crosswalk لكل معايير A–H وAC-01 إلى AC-15 في هذا الملف.

- PR #57 تم دمجه في `preview` فعلياً عند merge SHA `6d30c3f6eb7fd5560d6b6b767f3c18b95ca4a07e`، ونُشر Preview Worker عبر Workflow run `47136285654`. هذا لا يعني أن كل المتطلبات البصرية والتشغيلية في هذا السجل أصبحت VERIFIED.
- نُشر Production Worker لاحقاً من `main` SHA `f911110598b0e1d035a5da4189599db3ebb250e2` عبر run `47201286525`؛ هذا حدث مستقل عن دمج PR57 إلى Preview، ويظل خارج نطاق تسليم المهمة الحالية.
- استؤنف تنفيذ القائمة الشاملة على `work/full-user-requirements-20261203`، وآخر SHA موثق وقت هذا التحديث `939711a01ce81c41a55b8eed46684a2a05b31be1`.
- أضيفت مراجعة/اختبارات إضافية لحماية أهلية تعديل فواتير Manager.io المستوردة من المرتجعات والأسطر التابعة، مع Migration جديدة غير مطبقة على Production حتى التحقق النهائي.
- لا تزال اختبارات الفرع الحالي غير مشغلة على SHA النهائي، ولم يُفتح PR تسليم جديد أو يحدث دمج/نشر جديد من فرع التنفيذ الحالي.
- التحقق البصري للشاشات الداخلية والطباعة وقياس الأداء الكامل لم يكتمل؛ امتداد المتصفح لا يملك صلاحية Host لنطاق Preview وجهاز Desktop Commander غير متصل. صفحة الدخول المنشورة فقط لها لقطات سابقة، ولا تُعد دليلاً على سلامة بقية الشاشات.
- يظل هذا السجل `IN_PROGRESS` إلى أن تنتهي اختبارات الفرع الحالي، مراجعة diff، نشر Preview الجديد، وSmoke Tests للقراءة فقط؛ لا يُستخدم سجل PR57 القديم وحده لإعلان اكتمال القائمة.
