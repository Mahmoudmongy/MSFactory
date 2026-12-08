# سجل تنفيذ القائمة الشاملة — MSFactory

**الحالة:** IN_PROGRESS  
**فرع التنفيذ الحالي:** `work/full-user-requirements-20261203` (PR #70 مغلق مؤقتاً دون دمج أثناء استكمال التنفيذ؛ سيعاد فتحه بعد اكتمال التعديلات والاختبارات النهائية)
**PR التنفيذ المؤقت:** #69 أُغلق دون دمج؛ سيُفتح PR نهائي واحد بعد اكتمال القائمة  
**الفرع الهدف:** `preview`  
**Baseline Preview:** `51197a6bb46d58560436faf30e2cfd59ff5b983f`  
**Baseline Main:** `1597adfa5339e61f4ea6838b6e3b1e3583c4f55a`  
**قاعدة البيانات:** Preview متصل بقاعدة Production الحية (قراءة وكتابة). ممنوع اختبار أي عملية كتابة أو تعديل أو حذف على Preview/Production. اختبارات CRUD تستخدم DB اختبار معزولة فقط.

## طلب المستخدم

مراجعة قائمة PR57 السابقة، ثم تنفيذ القائمة الجديدة كاملة، وعدم إعلان أي بند منفذاً إلا بدليل فعلي. التسليم المطلوب معاينة منشورة على Worker Preview. ترتيب أزرار الفلاتر ثابت من اليسار إلى اليمين في كل الشاشات:
**تصدير Excel — مسح الفلاتر — تحديد الفترة — السنة — الشهر — الأسبوع — اليوم**.
زر مسح الفلاتر وردي ومميز. يجب أن تصطف مجموعة الأزرار مع الحقول والبحث على نفس المستوى قدر الإمكان.

## معايير القبول

### A. الفلاتر والتواريخ والاصطفاف
- [ ] AC-01: كل الشاشات التي تحتوي فلاتر تعرض الأزرار بالترتيب الدقيق LTR: تصدير، مسح، تحديد الفترة، السنة، الشهر، الأسبوع، اليوم؛ لا يعتمد الترتيب على RTL أو ترتيب DOM عرضي.
- [ ] AC-02: زر مسح الفلاتر وردي في Light/Dark، مع تباين وحالات hover/disabled مناسبة.
- [ ] AC-03: أزرار الفلاتر والبحث والحقول المتجاورة على خط واحد وارتفاع واحد على Desktop، مع التفاف مرتب على الشاشات الضيقة.
- [ ] AC-04: زر تحديد الفترة يطابق شكل شاشة الملخص، دون سهم زائد، ويعمل بصورة موحدة.
- [ ] AC-05: سجل التدقيق يستخدم صف الفلاتر الموحد.
- [ ] AC-06: مسح الفلاتر يعيد التاريخ إلى الفترة المحاسبية العامة وفق السلوك الحالي المختبر، دون مسح إعدادات غير مرتبطة.

### B. الإعدادات والثيم والقائمة الجانبية وتسجيل الدخول
- [ ] AC-07: إعادة تنظيم شاشة الإعدادات على Desktop لاستغلال المساحات، وتحسين وضوح الأيقونات والنصوص، مع الحفاظ على تخطيط Mobile الحالي وعدم كسره.
- [ ] AC-08: إزالة العلامة/الخلفية الداكنة غير المتسقة من أيقونة شاشة الإعدادات في Sidebar على Mobile.
- [ ] AC-09: الثيم المختار يطبق على تسجيل الدخول والتسجيل وبقية التطبيق من أول تحميل، بما في ذلك Light/Dark/System.
- [ ] AC-10: أزرار تبديل القائمة تعكس حالة القائمة الصحيحة، وتعرض أيقونة الثلاثة خطوط في وضع System عند الحاجة.
- [ ] AC-11: أيقونات Sidebar ملونة وواضحة ومتناسقة، وشعار الشركة أكبر قليلاً مع بقائه أصغر من عرض الاسم.
- [ ] AC-12: إزالة أيقونة السجل التاريخي من القائمة الجانبية وحصر الوصول إليها في الإعدادات.
- [ ] AC-13: شاشة الدخول لا تعرض صندوق «جاري التحقق» ولا لوحة «فتح البرنامج»؛ تعرض نص حالة فقط يتغير إلى «جاري تسجيل الدخول»، مع حذف التنفيذ/markup القديم لا إخفائه.

### C. الجداول والأيقونات والنوافذ المنبثقة
- [ ] AC-14: كل الجداول تتبع تنسيق جدول «أحدث الحركات» في شاشة الملخص، بما يشمل اتجاه النصوص في الخلايا والهيدر، مع استثناءات موثقة فقط عند الحاجة الوظيفية.
- [ ] AC-15: جدول حركة الحساب لا يفرض ارتفاعاً كبيراً بسبب عمود التفاصيل؛ يلتف النص بصورة مضبوطة ولا يرفع الصفوف بلا داعٍ.
- [ ] AC-16: أيقونات إجراءات الصفوف موحدة مع جدول فواتير المبيعات؛ تستخدم أزرار أيقونية للعرض/التعديل/الحذف حيث يلزم، مع إبقاء الأزرار الرئيسية النصية مثل حفظ ورجوع.
- [ ] AC-17: توحيد الأزرار المتكررة التي تنفذ الوظيفة نفسها عبر التطبيق، وإزالة الأزرار/الترس غير المفيد من تفاصيل الحركات بعد التحقق من عدم وجود وظيفة خلفه.
- [ ] AC-18: إصلاح بطء إغلاق النوافذ العائمة وزر ×، والتحقق من عدم وجود listeners أو transitions أو عمليات تنظيف متكررة تعطل الإغلاق.

### D. الوضع الليلي والتصميم العام والقوائم
- [ ] AC-19: أزرار الوضع الليلي الداكنة لها تباين بصري واضح، ومربعات الإدخال والبطاقات أفتح بدرجة مناسبة للتمييز.
- [ ] AC-20: القوائم المنسدلة تعرض اسم العنصر فقط، دون معرفات تقنية مثل mgr-wo أو وصف إضافي غير مطلوب؛ المخزن يظهر باسمه دون تكرار «المخزن الرئيسي».
- [ ] AC-21: معالجة حقل/قائمة «المجموعات» في الفواتير والمخازن بحيث يوجد مصدر/إدارة فعلية للمجموعات أو تزال الإشارة غير المدعومة دون إظهار تحكم ميت.
- [ ] AC-22: جميع شاشات البرنامج متسقة بصرياً، مع إزالة CSS/JS المكرر أو المتعارض بدلاً من إضافة overrides جديدة.

### E. القوائم المالية وكشف الحساب
- [ ] AC-23: شاشة القوائم المالية على الهاتف لا تجعل خيار إظهار الحسابات الصفرية يستهلك الشاشة؛ ترتيب الحقول مناسب، ولا تظهر حسابات صفرية عند إلغاء الخيار.
- [ ] AC-24: كشف حساب العميل/المورد يعرض الحركات تنازلياً من الأحدث للأقدم، ويظهر الإجمالي في آخر الجدول/السطر بعد الحركات.

### F. العمل دون اتصال
- [ ] AC-25: عند انقطاع الإنترنت بعد تحميل بيانات مؤكدة، يستمر عرض التطبيق والتنقل الداخلي وقراءة آخر حالة مؤكدة متاحة.
- [ ] AC-26: عند Offline تُمنع جميع عمليات الحفظ والتعديل والحذف والترحيل وأي كتابة أخرى برسالة واضحة؛ لا يتم تخزين أو إعادة إرسال طوابير كتابة مؤجلة. لا تُعرض بيانات غير مؤكدة كأنها حديثة.

### G. العملاء والموردون
- [ ] AC-27: نموذج العميل/المورد: الاسم 3/6، الهاتف 2/6، المحافظة 1/6؛ والسطر التالي المدينة 2/5 والعنوان التفصيلي 3/5.
- [ ] AC-28: زر إضافة محافظة/مدينة يتفعل فقط عند كتابة قيمة غير موجودة، ويستبدل المربعات الإضافية القديمة.
- [ ] AC-29: قطاعي/جملة، نشط، وعميل/مورد تظهر على صف واحد بتوزيع مسافات متوازن.

### H. فواتير البيع والشراء والمخزون
- [ ] AC-30: اختيار الصنف يملأ تلقائياً التبويب/التصنيف، مخزن الصرف، الوحدة، والباركود وفق بيانات الصنف الفعلية.
- [ ] AC-31: خصم المبيعات يميناً وصورة الموديل يساراً؛ حقل التاريخ قابل للكتابة والاختيار، قيمة التاريخ يساراً وأيقونة التقويم/النتيجة يميناً، دون كسر بقية البرنامج.
- [ ] AC-32: تعديل فاتورة البيع يعرض جميع الأصناف (بما فيها صنفان أو أكثر) مع ارتفاع صف أقل مناسب.
- [ ] AC-33: فواتير الشراء المستوردة: تحديد مصدر رسالة الرفض. لا يتم تجاوز حماية Manager.io التاريخية أو تعديل بيانات مستوردة إلا إذا كان هناك مسار تصحيح آمن يحافظ على المصدر وآثار المخزون والقيود والدفعات؛ وإلا توضيح سبب الرفض بدقة.
- [ ] AC-34: إدارة مجموعات الأصناف في المخازن متاحة فعلياً إذا كانت مطلوبة من الفواتير، مع اختبارات الربط.

### I. أوامر الإنتاج وشجرة الحسابات وقيود اليومية والسندات
- [ ] AC-35: استعادة تعديل أوامر الإنتاج للحالات المسموح بها، مع تحقق آمن من المواد والمخزون والتكلفة وWIP والقيود.
- [ ] AC-36: تفاصيل أمر الإنتاج تعرض اسم المخزن فقط، ويكون جدول المخزن الفرعي بعرض محتواه دون فرض عرض الشاشة كاملاً.
- [ ] AC-37: إعادة تصميم شجرة الحسابات Desktop/Mobile لتظهر الحسابات متتابعة بوضوح، وسهم الطي/الفتح في الجانب، مع سهولة الاستخدام.
- [ ] AC-38: إجراءات تعديل/عرض تفاصيل الحركة في قيود اليومية تعمل فعلياً وتفتح الشاشة/النموذج الصحيح مع الحفاظ على سياق العودة والصلاحيات.
- [ ] AC-39: سندات القبض والدفع أصغر وأكثر كثافة، وتستغل المساحة دون إضعاف وضوح الحقول.

### J. الرسوم البيانية وسجل الأخطاء والأداء
- [ ] AC-40: الضغط على عمود الرسم البياني يفتح نافذة عائمة بتفاصيل الأرقام ومصدرها، مع فلتر الفترة نفسه، وإغلاق سريع.
- [ ] AC-41: سجل أخطاء التشغيل يسجل الأخطاء الحقيقية مع السياق والوقت والشاشة، ويحترم redaction والخصوصية؛ إثبات التسجيل باختبار معزول دون توليد أخطاء وهمية في Production.
- [ ] AC-42: تسميات أعمدة الرسوم لا تتداخل؛ تنسيق الشهور MMM-yy وخط مناسب للعرض مع دعم RTL.
- [ ] AC-43: قياس سبب بطء الدخول/التحميل على Desktop/Mobile وإزالة السبب المثبت (bootstrap، طلبات متكررة، تحميل غير لازم، parsing أو rendering) مع قياس قبل/بعد.
- [ ] AC-44: فحص شامل للتعارضات بين التنسيقات والـmarkup/logic، وإزالة التعارضات والنسخ القديمة غير المستخدمة.

### K. إعادة تدقيق قائمة PR57 السابقة
- [ ] AC-45: إعادة مراجعة كل البنود A–H في `docs/tasks/2026-12-01-full-user-requirements-checklist.md` وملف `docs/tasks/2026-12-01-audit-ui-overhaul.md`; البنود السابقة غير المتحققة تظل مفتوحة وتُنفذ أو توسم BLOCKED بدليل، ولا تُعتبر علامات [x] القديمة إثباتاً حديثاً.
- [ ] AC-46: إعادة فحص تفاصيل الحركات والتراجع/الحذف والصلاحيات وسلامة الأثر المحاسبي والمخزني واختبارات RLS/RPC المرتبطة؛ لا يتم اختبار كتابة على قاعدة Production.
- [ ] AC-47: إعادة فحص تعديل المشتريات وأوامر الإنتاج وحركات المخزون والقيود والدفعات، مع الحفاظ على حماية المستندات التاريخية/المستوردة.
- [ ] AC-48: إعادة فحص سجل التدقيق، شجرة الحسابات، القوائم المالية، التقارير، الطباعة، والمساعد، والأداء واستهلاك الإنترنت؛ أي بند خارج القائمة الجديدة لكنه ما زال مفتوحاً في القائمة السابقة يجب تسجيله صراحةً.

### L. التحقق والنشر
- [ ] AC-49: اختبارات Regression وPython/JS/SQL/RLS/RPC وBuild وCI ناجحة على SHA النهائي.
- [ ] AC-50: فحص بصري فعلي على 320/390/430/768/1280px وLight/Dark وRTL، وتسجيل ما تم فحصه فعلاً؛ لا تُعلن حالات غير متاحة على أنها مختبرة.
- [ ] AC-51: مراجعة diff كامل والتأكد من عدم وجود أكواد مكررة/متعارضة أو تغييرات خارج النطاق.
- [ ] AC-52: دمج التغييرات إلى `preview` فقط بعد نجاح الفحوص، ثم التحقق من Worker Preview المنشور وSmoke Tests. لا تنشر Production.
- [ ] AC-53: توثيق كل معيار بحالة منفصلة IMPLEMENTED / TESTED / MERGED / DEPLOYED أو UNVERIFIED / BLOCKED، وربط الأدلة بالـSHA.

## الملفات المسموح مبدئياً بمراجعتها/تعديلها

- `legacy/index.html`
- `legacy/css/**/*.css`
- `legacy/js/**/*.js` وملفات الوحدات ذات الصلة فقط
- `legacy/js/write-bridge-queue.mjs` — أضيف بعد مراجعة AC-26 لأن حارس منع الكتابة دون اتصال يجب أن يكون في نقطة دخول طابور الكتابة المشتركة، لا في شاشة منفردة.
- `legacy/sw.js` — أضيف لمواءمة نسخة Cache Shell مع إصدار `msfactory-rebuild.css` حتى يصل إصلاح الواجهة إلى التطبيق عند العمل دون اتصال.
- `tests/**/*`
- `scripts/test_write_bridge_queue.mjs` — أضيف لاختبار عدم إدخال أي كتابة Offline إلى الطابور وعدم إعادة تشغيلها بعد عودة الاتصال.
- `docs/tasks/2026-12-01-full-user-requirements-checklist.md`
- `docs/tasks/2026-12-01-audit-ui-overhaul.md`
- ملفات التوثيق التي تتأثر مباشرة بالتغيير
- ملفات SQL/RPC/Migrations فقط عند إثبات ضرورة إصلاح وظيفة ضمن AC، وبعد اختبارها على قاعدة مؤقتة معزولة ومراجعة أثر Production.

تمت إضافة الملفات الثلاثة أعلاه إلى نطاق المراجعة بعد اكتشاف الاعتماد المباشر عليها في AC-01/AC-26؛ لا توجد تغييرات أخرى خارج القائمة.

## التقدم المثبت

- VERIFIED: قراءة AGENTS.md كاملاً من main وpreview.
- VERIFIED: قراءة docs/AI_AGENT_WORKFLOW_AR.md.
- VERIFIED: Baseline Main = `1597adfa5339e61f4ea6838b6e3b1e3583c4f55a`.
- VERIFIED: Baseline Preview = `51197a6bb46d58560436faf30e2cfd59ff5b983f`.
- VERIFIED: PR #57 مغلق ومُدمج في `preview` عند Merge Commit `6d30c3f6eb7fd5560d6b6b767f3c18b95ca4a07e`؛ المقارنة تثبت أن Preview الحالي يتضمنه ويتقدم عليه بـ27 commit دون commits خلفه.
- VERIFIED: PR69 مبني على رأس Preview الحالي `51197a6bb46d58560436faf30e2cfd59ff5b983f`؛ مقارنة `preview...feat/full-user-requirements-20261203` تُظهر 213 commit للأمام و0 للخلف، لذلك لا توجد مزامنة مطلوبة حالياً.
- VERIFIED: PR57 السابق لم يغلق قائمة المتطلبات كلها؛ المستند السابق يحتوي بنوداً غير متحققة، ومنها الفحص البصري والطباعة والأداء والتسليم.
- VERIFIED: المعاينة تشترك مع Production في قاعدة Supabase؛ لن تستخدم لاختبارات كتابة.
- IMPLEMENTED / UNVERIFIED: AC-01 وAC-06 وAC-07 وAC-08 وAC-09 وAC-10 وAC-11 وAC-12 وAC-13 وAC-15 وAC-20 وAC-21 وAC-22 وAC-23 وAC-24 وAC-26 وAC-27 وAC-28 وAC-29 وAC-30 وAC-31 وAC-32 وAC-33 وAC-34 وAC-35 وAC-36 وAC-37 وAC-38 وAC-39 وAC-40 وAC-41 وAC-42 وAC-44، مع اختبارات عقد/وحدة مضافة لم تُشغّل بعد.
- IN_PROGRESS: استكمال AC-43..AC-48 ومراجعة قائمة PR57 السابقة A–H؛ لم تُغلق المراجعة الكاملة بعد.
- UNVERIFIED: AC-02..AC-05 وAC-14..AC-19 وAC-25، وبقية بنود AC-43..AC-53 غير المذكورة كمكتملة جزئياً أدناه؛ لا يُغلق أي بند قبل دليل الاختبار أو الفحص المطلوب.

## تحديث التنفيذ — 3 ديسمبر 2026، معالجة أول عيبين مثبتين

- **AC-10 — IMPLEMENTED / UNVERIFIED:** تم إصلاح حالة `aria-expanded` لزر القائمة على الهاتف؛ كانت تُحسب من حالة إخفاء Desktop فقط، فتظهر مفتوحة رغم أن الدرج مغلق. أصبحت الحالة مرتبطة فعلياً بوجود `#sb.open`، وأضيف اختبار عقد وتحديث Cache.
- **AC-08 — IMPLEMENTED / UNVERIFIED بصرياً:** أزيلت خلفية وبطانة أيقونة الإعدادات من Sidebar على الهاتف فقط مع الإبقاء على لون الأيقونة، وأضيف اختبار عقد وتحديث Cache للـCSS.
- **AC-07 — IMPLEMENTED / UNVERIFIED بصرياً:** شاشة الإعدادات مقسمة إلى مجموعات محتوى؛ ثلاث أعمدة على Desktop، عمودان في المقاسات المتوسطة، وعمود واحد على الهاتف مع بطاقات داخلية متجاوبة. يوجد اختبار عقد للتخطيط؛ يلزم فحص العرض الفعلي.
- **AC-09 — IMPLEMENTED / UNVERIFIED بصرياً:** ملف `auth-appearance.js` يُحمّل مبكراً في صفحات الدخول وتغيير كلمة المرور، ويقرأ نفس إعدادات Light/Dark/System واللون واللغة من `mgr6pref`. يلزم التحقق الفعلي من أول paint في المتصفح.
- **AC-11 — IMPLEMENTED / UNVERIFIED بصرياً:** Sidebar يستخدم خريطة ألوان مستقلة للأيقونات، ويعرض شعار الشركة بحد أقصى أصغر من مساحة اسم الشركة؛ توجد قواعد CSS قديمة متكررة للعلامة التجارية وتبقى ضمن مراجعة AC-22.
- **AC-12 — IMPLEMENTED / UNVERIFIED:** `sidebar.js` لا يضيف السجل التاريخي إلى القائمة، بينما `settings.js` يضيفه داخل الإعدادات فقط للمستخدم المخول بإدارة استيراد Manager.io.
- **AC-13 — IMPLEMENTED / UNVERIFIED:** صفحة الدخول تحتوي عنصر حالة نصياً فقط، و`auth.js` يغيره إلى «جارٍ تسجيل الدخول»؛ لم يعد هناك markup لصندوق التحقق أو لوحة «فتح البرنامج» القديمة.
- **AC-01 — IMPLEMENTED / UNVERIFIED جزئياً:** تم توحيد شريط فلاتر سجل التدقيق على اتجاه LTR صريح، مع بقاء نصوص الأزرار RTL، وإتاحة مشاركة صف الحقول والأزرار على الشاشات الواسعة، والتفاف منظم على الهاتف. زر المسح يستخدم متغيرات اللون الوردي نفسها المستخدمة في بقية الفلاتر. أضيف اختبار عقد لترتيب الأزرار السبعة والاتجاه واللون. لا يُغلق AC-01 قبل اختبار جميع الشاشات بصرياً.
- **AC-27 — IMPLEMENTED / UNVERIFIED بصرياً:** نموذج العميل/المورد يطبق نسب 3:2:1 للاسم/الهاتف/المحافظة و2:3 للمدينة/العنوان، مع زر الإضافة كعنصر منفصل؛ أضيف اختبار عقد.
- **AC-28 — IMPLEMENTED / UNVERIFIED:** زر إضافة المحافظة/المدينة يعتمد على وجود المحافظة والمدينة فعلياً ويظل معطلاً للقيم الموجودة، ويستبدل القوائم الإضافية القديمة بقائمة datalist واحدة؛ أضيف اختبار عقد.
- **AC-29 — IMPLEMENTED / UNVERIFIED بصرياً:** حقول نوع التعامل والحالة والعميل/المورد أصبحت أربعة أعمدة متساوية في الهاتف بدلاً من صفين، مع تصغير padding والخط عند 420px للحفاظ على صف واحد؛ أضيف اختبار عقد.
- **AC-30 — IMPLEMENTED / UNVERIFIED:** اختيار الصنف يحدد تلقائياً تبويب التصنيف من `itemType`، ومخزن الصنف الافتراضي، والوحدة، والباركود المرتبط باللون/المقاس ثم SKU كبديل؛ أضيف اختبار عقد.
- **AC-31 — IMPLEMENTED / UNVERIFIED بصرياً:** نموذج الفاتورة يحافظ على ترتيب DOM للخصم ثم صورة الموديل في اتجاه RTL (الخصم يميناً والصورة يساراً)، وتم ضبط حقل التاريخ على LTR ومحاذاة القيمة لليسار حتى تبقى أيقونة التقويم في الطرف الأيمن؛ أضيف اختبار عقد.
- **AC-32 — IMPLEMENTED / UNVERIFIED بصرياً:** جدول تعديل الفاتورة يرسم جميع عناصر `D.lines` دون قص أو أخذ عينة، وأضيفت فئة CSS مستقلة بصفوف أقل ارتفاعاً وعرض قابل للتمرير داخل الحاوية على الهاتف؛ أضيف اختبار عقد.
- **AC-33 — IMPLEMENTED / UNVERIFIED:** تعديل المستند المستورد محمي بشرط `manager_read_only && !manager_editable`؛ الرفض يوضح أن الاستيراد غير مكتمل أو لا يرتبط بالقيد الأصلي، بينما المستند المؤهل يفتح مسار التعديل المقيد ويحافظ على تاريخ الترحيل والمخزن والطرف عند وجود تحصيلات؛ أضيف اختبار عقد.
- **AC-34 — IMPLEMENTED / UNVERIFIED:** إدارة مجموعات الأصناف أصبحت متاحة من شاشة المخزون للإضافة والتعديل والحذف المقيد، مع تصنيف/فلترة الأصناف بالمجموعة في المخزون؛ نموذج الفاتورة لا يعرض اختيار مجموعة ميتاً، ويحدد تبويب التصنيف تلقائياً من نوع الصنف. اختبار إدارة المجموعة موجود.
- **AC-26 — IMPLEMENTED / UNVERIFIED:** اكتُشف أن طابور الكتابة المشترك لا يرفض الطلبات Offline قبل إضافتها إلى الطابور؛ كان الاعتماد على فحص منفصل لا يغطي جميع عمليات الحفظ. أضيف فحص اتصال متزامن قبل إدخال العملية إلى الطابور وفحص ثانٍ قبل التنفيذ إذا انقطع الاتصال أثناء الانتظار. الرفض لا يُخزّن ولا يعاد تشغيله بعد عودة الاتصال. أضيف اختبار Node لهذا السلوك. لم يُشغّل الاختبار بعد.
- **Offline Cache — IMPLEMENTED / UNVERIFIED:** تمت مواءمة `legacy/sw.js` مع إصدار `msfactory-rebuild.css?v=113`، ورفع نسخة Service Worker إلى `factory-v481` حتى لا يبقى الإصلاح الجديد خارج Cache Shell.
- **AC-40 — IMPLEMENTED / UNVERIFIED بصرياً:** أعمدة رسم المبيعات/المشتريات/التصنيع تملك hit-area قابلة للنقر واللمس ولو كانت القيمة صفراً، وتفتح نافذة تفصيل بالفترة نفسها وإجمالي المصدر؛ أضيف زر فتح مصدر حركة المخزون في تفاصيل التصنيع وربطه بعرض حركة المخزون الفعلية. أضيف اختبار عقد.
- **AC-41 — IMPLEMENTED / UNVERIFIED:** متتبع الأخطاء يسجل الاستثناءات والوعود المرفوضة وفشل الشبكة، وأضيف التقاط استجابات HTTP 5xx و429 مع method/status/request context، ويطبق redaction على URL والسياق والـstack قبل RPC؛ لوحة السجل تعرض الشاشة وآخر ظهور والتفاصيل التقنية. لم يتم توليد أخطاء أو بيانات تجريبية في Production. أضيف اختبار عقد؛ يلزم اختبار تكاملي معزول وقراءة سجل فعلي بعد النشر.
- **AC-15 — IMPLEMENTED / UNVERIFIED بصرياً:** عمود البيان في كشف حساب العميل/المورد أصبح يعرض سطرين كحد أقصى مع النص الكامل في `title`، لمنع ارتفاع الصفوف بسبب وصف طويل. أضيف اختبار عقد.
- **AC-42 — IMPLEMENTED / UNVERIFIED:** تم اختصار تسميات محور الأشهر إلى `MMM-yy` (بما يناسب العربية والإنجليزية)، وإجبار تسميات محاور الرسوم على LTR حتى لا تنعكس في واجهة RTL. أضيف اختبار عقد للتنسيق والاتجاه. تم تحديث إصدار ملف لوحة المعلومات وCache Shell.
- **AC-43 — BLOCKED / PARTIAL:** تم قياس حجم المصدر لستة أصول أساسية: Preview baseline = 813,964 حرفاً، وفرع العمل = 827,312 حرفاً (+13,348 / +1.64%). هذه مقارنة حجم ملفات المصدر فقط، وليست قياس نقل مضغوط أو زمن تحميل/رسم. لا يمكن إثبات سبب بطء Desktop/Mobile أو قياس قبل/بعد دون وصول فعلي للمتصفح وNetwork/Performance trace؛ قراءة تبويب Preview الحالية مرفوضة بسبب صلاحيات نطاق المتصفح. لم أجرِ تحسيناً تخمينياً قد يضر Bootstrap.
- **AC-44 — IMPLEMENTED / UNVERIFIED جزئياً:** أزيلت 7 قواعد CSS مكررة حرفياً من `msfactory-rebuild.css` وقاعدة واحدة من `style.css`، وتم دمج قواعد متكررة متعارضة في فلاتر الفترات وشجرة الحسابات وشريط التبويبات وبطاقات التقرير/الملخص. تحليل 5 ملفات CSS الآن لا يجد قواعد مكررة حرفياً، وتحليل 6 ملفات JS لا يجد أسماء دوال معلنة مكررة. ما زال يلزم فحص كامل الـdiff وmarkup/CSS cascade لكل الشاشات قبل إغلاق AC-44.
- **AC-22 — IMPLEMENTED / UNVERIFIED جزئياً:** جُمعت قواعد شريط فلاتر سجل التدقيق في تعريف CSS واحد، وأزيلت قواعد الهاتف القديمة المتعارضة؛ أضيف اختبار يمنع عودة تعريفات متكررة. لا يُغلق AC-22 قبل مراجعة بقية CSS/JS في كل الشاشات.
- **AC-20 — IMPLEMENTED / UNVERIFIED جزئياً:** تم تصحيح قائمة فلتر المخزن في شاشة تفاصيل/إحصاءات الصنف لتعرض اسم المخزن فقط بدلاً من المسار الهرمي الكامل، مع اختبار عقد وتحديث Cache للـapp.js. ما زال تدقيق بقية القوائم المنسدلة مفتوحاً.
- **AC-21 — IMPLEMENTED / UNVERIFIED:** أصبحت إدارة مجموعات الأصناف تشمل الإضافة والتعديل والحذف من شاشة المخزون، مع فحص الصلاحية، منع تكرار الاسم داخل المستوى، ومنع الحذف إذا ارتبطت المجموعة بأصناف أو مجموعات فرعية عبر RPCs المقيدة بـ`item:manage`. جميع العمليات تمر بحارس Offline في Write Bridge، وأضيف اختبار عقد.
- **AC-23 — IMPLEMENTED / UNVERIFIED بصرياً:** منطق القوائم المالية يخفي الحسابات ذات الرصيد الصفري عند إلغاء الخيار، ويحفظ التفضيل على مستوى الشركة/المستخدم. تم تقليل مساحة عنصر الاختيار على الهاتف ليظهر كعنصر صغير بدلاً من صف ممتد؛ أضيف اختبار عقد.
- **AC-24 — IMPLEMENTED / UNVERIFIED بصرياً:** كشف الحساب يعرض الأحدث أولاً مع بقاء الرصيد الجاري محسوباً زمنياً، ويعرض رقم المستند/النوع/البيان/مدين/دائن/الرصيد/الإجراءات، ويظل الرصيد الختامي آخر صف. أضيفت تفاصيل تخصيصات السندات بأرقام الفواتير والمبالغ، وأُخفيت إجراءات التراجع إذا كان هناك تحصيل/مرتجع نشط أو كان السند معكوساً. PDF يحتوي بالفعل على أعمدة مدين/دائن. أضيفت اختبارات عقد.
- **AC-35 — IMPLEMENTED / UNVERIFIED:** تعديل أمر الإنتاج متاح للأوامر الجديدة غير المبدوءة فقط؛ الأوامر التاريخية أو التي بدأت الصرف/الاستلام تظل محمية برسالة صريحة ولا تُعاد إلى حالة جديدة. قبل بدء التنفيذ يتم تجميع احتياج كل صنف حسب المخزن، ورفض الكمية الزائدة عن المتاح، ثم توزيع الصرف على متغيرات اللون/المقاس المتاحة في المخزن الفعلي وحساب التكلفة وWIP والقيد من نفس التوزيع. أزيل تنبيه UI القديم غير القابل للوصول الذي أوحى بإمكانية تعديل أمر مبدوء. أضيف اختبار عقد؛ لم تُشغّل الاختبارات بعد.
- **AC-36 — IMPLEMENTED / UNVERIFIED بصرياً:** تفاصيل أمر الإنتاج ونموذج تأكيد الاستلام يستخدمان اسم المخزن فقط؛ CSS الجدول الفرعي مضبوط على `width:max-content` مع `max-width:100%` والتمرير عند الحاجة. أضيف اختبار عقد للاسم والعرض. يلزم الفحص البصري بعد النشر فقط.
- **AC-37 — IMPLEMENTED / UNVERIFIED بصرياً:** تم تحويل جدول شجرة الحسابات على الهاتف إلى صفوف هرمية مضغوطة ببطاقات، مع إظهار العملة والرصيد والإجراءات دون تمرير أفقي غير ضروري؛ يظل سهم الطي/الفتح واضحاً بجوار اسم الحساب، وتبقى شاشة Desktop على الجدول الحالي. أضيف اختبار عقد.
- **AC-39 — IMPLEMENTED / UNVERIFIED بصرياً:** تم وضع نموذج سندات القبض والدفع داخل نطاق CSS مستقل وضبط الحقول والصفوف والأزرار على كثافة أعلى مع نقاط توقف للهاتف، دون تغيير منطق الترحيل أو التسوية. أضيف اختبار عقد.
- **AC-38 — IMPLEMENTED / UNVERIFIED:** زر تعديل القيد في شاشة اليومية كان يستدعي `editJ` مباشرة متجاوزاً مسار تحديد شاشة الصلاحية الموحد؛ أصبح يستدعي `editRef` الذي يحدد الشاشة من مصدر القيد ويتحقق من الصلاحية قبل فتح النموذج، بينما يظل العرض عبر `openRef` مع مصدر `je` لمعالجة سجل القيد. أضيف اختبار عقد لمسار العرض والتعديل.
- **الملفات المتغيرة بهذه الشريحة:** `legacy/css/msfactory-rebuild.css`، `legacy/index.html`، `legacy/sw.js`، `legacy/js/write-bridge-queue.mjs`، `scripts/test_write_bridge_queue.mjs`، `tests/test_ui_ux_contract.py`.
- **Commits:** `7137b70e`، `fbbfa7e6`، `8415e129`، `e5d5f362`، `b13f0d6b`، `7888e1dc`، `f73c41bf`، `6c0e6d66`، `0056d49e`، `664fe7a7`، `a7ba205a`، `22484eae`، `2ee5a2af`، `27768e01`، `19a96b0c`، `2e2ded56`، `8985e940`، `e23c8065`، `f8625287`، `96a32644`، `a8937233`، `bb66ec23`، `db863ef9`، `aae2984c`، `0bf43344`، `04bcf848`، `8508fec0`، `60e37a4a`، `02e2b889`، `0074f859`، `1317a5ca`، `376ff879`، `7544a6c3`، `4fb5835a`، `f9b69719`، `74c83c50`، `b6ddc5f0`، `8cf48075`، `2f2695a0`، `379cf91d`، `5259f3ac`، `8da19266`، `a6254d34`، `9e894f49`، `0801ce26`، `79e3daaa`، `d2bf2bd1`، `ec8381d1`، `ca7bb063`، `81b71156`، `0d01f62f`، `e5459da7`، `d8dff63f`، `a8e975ed`، `b21d43c6`، `51657468`، `cfc5782c`، `a42a960f`، `4f8d615c`، `ce169c2f`، `251079f7`، `29a69162`، `f7ff6f96`، `113ace82`، `60a51cbc`، `2e45cb4d`، `6b792f21`، `d1897718`، `52eae75c`، `82ce4af0`، `1ba2bf4d`، `c3d62155`، `8b4960d9`، `50518ad4`، `af634faa`، `fd80dce7`، `d3fe4e4a`، `f56b27f3`، `cbcfd8d2`، `4896b9a6`، `f9fdda38`، `05ded466`، `0e34950d`، `d2d47365`، `82096412`، `ca8e5d9b`، `ee2169e0`، `73430732`، `19e00e08`، `a674c142`، `b6c5f580`، `7177b62f`، `8e07c4be`، `1da3321a`، `6c838b3d`.
- **CI policy:** PR62 يحافظ على CI التلقائي لفروع `feat/**` و`feature/**`. بطلب المستخدم تم نقل العمل إلى `work/full-user-requirements-20261203` وإغلاق PR69 المؤقت؛ بذلك لا يطابق Push نمط PR62 ولا يوجد PR مفتوح يشغّل pull_request CI. لم نغيّر إعداد CI الدائم، وسنفتح PR نهائياً عند اكتمال القائمة لتشغيل التحقق مرة واحدة.
- **حالة التحقق:** لم تُشغّل الاختبارات أو Build/CI لهذه الشريحة حتى الآن؛ لا يوجد ادعاء VERIFIED أو DEPLOYED.

## نقطة الاستئناف المحدثة — 3 ديسمبر 2026
- تم نقل التنفيذ إلى `work/full-user-requirements-20261203`؛ أحدث commit معروف `1da3321abc0c75f93183233cb0a3d140b1155356`. المقارنة مع Preview: 301 commit للأمام و0 للخلف؛ أُغلق PR69 المؤقت دون دمج لتجنب CI المتكرر.
- آخر التغييرات المسجلة: إدارة مجموعات الأصناف، ترتيب كشف الحساب، شجرة الحسابات على الهاتف، كثافة سندات القبض/الدفع، نماذج العميل/المورد والفواتير، أمان صرف خامات الإنتاج، drill-down للرسوم، تسجيل أخطاء HTTP، وتنظيف قواعد CSS المكررة.
- الاختبارات اليدوية وBuild/CI الشامل لم تُشغّل بعد، وفق ترتيب المستخدم.
- التالي: استكمال مراجعة AC-01..AC-53 وبنود قائمة PR57 القديمة، تنفيذ ما يلزم على فرع work، تحديث السجل بعد كل مجموعة، ثم فتح PR نهائي وتشغيل حزمة الاختبارات مرة واحدة. بعد نجاحها فقط تتم معاينة Preview وفحوص القراءة فقط.

- **AC-46 — IN_PROGRESS / UNVERIFIED:** تمت مراجعة تعريفات الترحيلات الـ16 بين `main` و`preview`: كلها تغييرات DDL/استبدال RPC/صلاحيات/Trigger، ولا يوجد `TRUNCATE` أو حذف جماعي لبيانات الأعمال أثناء تطبيق الترحيلات. عمليات DML داخل الدوال محكومة بمعرّف الشركة، وصلاحيات، وأقفال صفوف، ومفاتيح idempotency، وسجلات تدقيق؛ أبرز الحمايات: فاتورة الشراء لا تُعكس إذا عليها تخصيصات دفع/مرتجع نشط أو إذا استُهلك/نُقل مخزونها، وتعديل القيد اليدوي لا يطال قيود المصدر أو الفترات المغلقة، والإلغاء العام للقيد محصور في القيود اليدوية. ترحيلة `migration-reconciliation-candidate` خارج مجلد `migrations` وليست ضمن ما سيُطبق. لا يُطبق شيء على Production قبل تشغيل اختبارات SQL على قاعدة اختبار معزولة ومراجعة نتائجها.
- **AC-45 — IMPLEMENTED / UNVERIFIED:** اكتمل crosswalk بنداً ببند لكل معايير A1–H7 (58 معياراً) في القائمة القديمة، وأضيف crosswalk منفصل لمعايير AC-01–AC-15 في `audit-ui-overhaul.md`. الحالات الفرعية غير المتحققة بقيت IN_PROGRESS أو BLOCKED بدليل؛ لا تُعامل علامات [x] التاريخية كإثبات حديث. الاختبارات والفحص التشغيلي/البصري ما زالت ضمن AC-46 إلى AC-50.

## استكمال التنفيذ وإعادة التدقيق — 4 ديسمبر 2026

- تم التحقق من أن PR #57 مغلق ومُدمج فعلياً في preview بتاريخ 2026-12-03 09:51 UTC؛ Merge SHA: 6d30c3f6eb7fd5560d6b6b767f3c18b95ca4a07e. لذلك أي سطر قديم في سجل PR57 يقول إنه ما زال مفتوحاً أو غير مدمج أصبح تاريخياً وغير صالح لوصف الحالة الحالية.
- رأس preview الحالي وقت التدقيق: 51197a6bb46d58560436faf30e2cfd59ff5b983f. آخر CI ناجح مرصود عليه هو 47135306888؛ يوجد تشغيل أحدث ملغى 47140207727. هذا لا يثبت نجاح التغييرات الجديدة على فرع العمل.
- فرع العمل الحالي: work/full-user-requirements-20261203، SHA: 1866d5378a6c4e43ebe132cf49ac3e08d4103556، مقارنة preview...work: 344 commit للأمام و0 للخلف، و59 ملفاً في فرق المحتوى. رقم commits يشمل التاريخ المشترك؛ لا يعني 344 ملفاً أو 344 تغييراً جديداً.
- تمت مزامنة النسخ الحالية من AGENTS.md وdocs/AI_AGENT_WORKFLOW_AR.md وtests/test_project_rules_doc.py من main (قواعد الإصدار 2.4) إلى فرع العمل. لا يزال يلزم تثبيت علاقة ancestry مع أحدث main قبل فتح PR النهائي، حتى لا ترفض بوابة نشر Preview الفرع باعتباره أقدم من Main.
- AC-02 — IMPLEMENTED / UNVERIFIED: أضيفت حالات hover وfocus-visible وdisabled لزر مسح الفلاتر، مع ألوان متغيرة حسب Light/Dark. أضيف اختبار عقد test_filter_clear_action_has_theme_aware_hover_focus_and_disabled_states. تم تحديث CSS إلى v128 وService Worker إلى factory-v508. الاختبار لم يُشغّل بعد.
- AC-03 — IMPLEMENTED / UNVERIFIED بصرياً: شريط الفلاتر يستخدم تخطيطاً مرناً وارتفاعات متقاربة للحقول والأزرار، مع التفاف عند ضيق العرض؛ توجد اختبارات عقد للتوزيع الأفقي وارتفاعات عناصر الفلاتر. يلزم فحص بصري على المقاسات المطلوبة.
- AC-04 — IMPLEMENTED / UNVERIFIED بصرياً: زر تحديد الفترة في الملخص ولوحة المعلومات يستخدم مكوّن الفترة المشترك دون سهم زخرفي زائد؛ اختبار ترتيب وأحجام أزرار الفترة موجود. لم يُفحص العرض الفعلي بعد.
- AC-05 — IMPLEMENTED / UNVERIFIED بصرياً: سجل التدقيق لديه شريط فلاتر وتصدير/مسح/فترة وفترات سريعة بترتيب LTR، مع CSS متجاوب واختبارات عقد مستقلة. ما زال يلزم الفحص البصري.
- AC-14 — IMPLEMENTED / UNVERIFIED جزئياً: جداول table.l تستخدم قواعد مشتركة للمحاذاة حسب RTL/LTR، رؤوس موحدة، التفاف النص، خلايا الأرقام والتواريخ، وأعمدة الإجراءات. توجد استثناءات متخصصة لبعض الجداول؛ لم تكتمل بعد قائمة توثيق جميع الاستثناءات ومراجعة كل شاشة.
- AC-16 — IMPLEMENTED / UNVERIFIED: محوّل إجراءات الصفوف يوحّد أيقونات العرض/التعديل/الحذف/الطباعة/العكس وغيرها، ويضع تسمية وصول احتياطية عند تعذر تصنيف الزر. اختبارات Regression تغطي عدم ترك زر فارغ وتناسق إجراءات المخزون والإنتاج. يلزم الفحص البصري.
- AC-17 — IMPLEMENTED / UNVERIFIED: إجراءات الصفوف تستخدم محوّل الأيقونات المشترك، واختصار السجل التاريخي موجود داخل الإعدادات لا الشريط العلوي. تمت مراجعة تفاصيل حركة المخزون في viewStockMovement؛ تعرض بيانات منظمة وزر رجوع فقط بلا ترس/أيقونة إعدادات. أضيف test_stock_movement_details_do_not_render_a_redundant_settings_gear؛ الاختبار لم يُشغّل بعد.
- AC-18 — IMPLEMENTED / UNVERIFIED: إغلاق النافذة يتم على pointerdown، ويقتصر التعامل مع النقر الخارجي على أعلى نافذة، وتُزال مستمعات pointerdown وkeydown عند الإغلاق، ويستدعي closeTab تنظيف النافذة واستعادة التمرير دون إعادة بناء الشاشة غير المتغيرة. أضيف اختبار عقد مستقل لتنظيف المستمعات؛ لم يُشغّل بعد.
- AC-19 — IMPLEMENTED / UNVERIFIED بصرياً: ألوان الخلفية والبطاقات والحدود والحقول والأزرار الأساسية لها قيم Dark مميزة، وتوجد اختبارات تباين ألوان الفلاتر والإجراءات والأسطح. لم يُنفذ فحص بصري فعلي للثيم.
- AC-25 — IMPLEMENTED / UNVERIFIED جزئياً: بعد نجاح التحميل تبقى آخر حالة مؤكدة في ذاكرة التطبيق ويمكن للرسم والتنقل الداخلي استخدامها؛ مسار القراءة لا يخزن طوابير كتابة. بدء جلسة جديدة/إعادة تحميل التطبيق Offline غير مدعوم لأن Auth bootstrap يشترط الاتصال للتحقق من الجلسة. المطلوب يخص الانقطاع بعد التحميل، ويظل إثباته بحاجة إلى اختبار متصفح فعلي.
- AC-45 — IMPLEMENTED / UNVERIFIED: اكتمل توثيق كل بند A1–H7 وربطه بدليل الكود/الاختبار أو الفجوة، كما رُبطت معايير AC-01–AC-15 في سجل audit-ui-overhaul. البنود الفرعية غير المتحققة بقيت مفتوحة بحالاتها الصريحة.
- AC-47 — IN_PROGRESS / UNVERIFIED: تعديل فواتير الشراء المؤهلة وأوامر الإنتاج غير المبدوءة وحماية المستندات التاريخية موثقة في الكود والاختبارات. أضيفت تغطية RPC server-side لرفض تعديل فاتورة Manager.io عند وجود مرتجع نشط أو سطر تابع؛ ما زالت مراجعة جميع سيناريوهات المخزون والقيود والدفعات والتزامن والشركات والصلاحيات، ثم تشغيل SQL suite، مطلوبة.
- AC-48 — IN_PROGRESS / UNVERIFIED: توجد تغييرات واختبارات للرسوم والتقارير والقوائم المالية والطباعة والمساعد وسجل التدقيق؛ لم تكتمل مراجعة كل مصادر الأرقام والتصدير والطباعة واستهلاك الشبكة مقابل البيانات المرجعية.
- AC-49 — NOT RUN: لم تُشغّل حزمة Regression/Build/CI على SHA الحالي. سيبدأ التحقق الشامل بعد إغلاق جميع تعديلات التنفيذ ومراجعة diff.
- AC-50 — PARTIAL / UNVERIFIED: Cloudflare Browser Run أتاح فحص صفحة تسجيل الدخول فعلياً عند 1280×800 و390×844؛ الشاشات الداخلية ما زالت غير متاحة دون جلسة مصادقة مصرح بها. امتداد المتصفح المحلي رفض Host permission وجهاز Desktop Commander المسجل Offline. لم تُفحص بعد كل المقاسات أو Light/Dark أو الطباعة.
- AC-51 — IN_PROGRESS: تمت مراجعة مسارات أساسية وعدد من ملفات CSS/JS والاختبارات، وفُحصت قائمة الفرق الكاملة البالغة 59 ملفاً؛ المراجعة اليدوية لكل hunk لم تكتمل بعد.
- AC-52 — NOT STARTED: لا PR نهائي مفتوح، ولا دمج أو نشر جديد إلى Preview في هذه الجولة. لن يتم الدمج قبل نجاح CI ومراجعة تغييرات قاعدة البيانات.
- AC-53 — IN_PROGRESS: يتم توثيق الحالات منفصلة؛ كل البنود التي لم تُختبر تبقى UNVERIFIED حتى ظهور دليل مرتبط بـSHA.
- لا توجد اختبارات أو Build أو CI على SHA فرع العمل الحالي حتى وقت كتابة هذا التحديث. لا دمج أو نشر جديد، ولا كتابة CRUD أو تشغيل Migrations على قاعدة Production في هذه الجولة.
- **تحديث AC-50 بعد استخدام Cloudflare Browser Run:** أمكن فتح Preview Worker وأخذ Screenshot فعلي لصفحة تسجيل الدخول عند 1280×800؛ الصورة تؤكد ظهور نموذج الدخول فقط وعدم ظهور صندوق «جاري التحقق» أو لوحة «فتح البرنامج» القديمة. هذا فحص بصري لصفحة الدخول فقط على نسخة Preview المنشورة سابقاً، وليس لفرع العمل الحالي أو للشاشات الداخلية. فحص الشاشات الداخلية ما زال يتطلب جلسة دخول مصرحاً بها؛ لذلك الحالة أصبحت PARTIAL بدلاً من BLOCKED بالكامل.
- **تحديث AC-47:** أضيف إلى `scripts/test_supabase_migration.py` اختباران SQL داخل savepoints/transactions يتم التراجع عنها، للتحقق من أن RPC `public.update_invoice_draft` يرفض التعديل عند وجود مرتجع نشط، وكذلك عند وجود سطر فاتورة تابع يشير إلى `source_line_id` الأصلي دون `return_of_id`. كما يتحقق Bootstrap من أن `manager_editable=false` في الحالتين. لم تُشغّل الاختبارات بعد.
- **تحديث AC-46 — اكتشاف مهم في تاريخ Migrations:** القراءة فقط من Supabase أكدت أن مشروع MSFactory الفعلي هو wgdldjvmjrvpzqivauii، وأن النسخة 20261203000000 من bootstrap_manager_sales_editability مسجلة بالفعل في تاريخ Production. لذلك أُعيد ملف migration القديم إلى محتوى Preview الأصلي، ونُقلت التعديلات إلى migration جديدة 20261204000000_manager_import_sales_invoice_editability_guards.sql؛ لن نعتمد على تعديل ملف سبق تطبيقه.
- تمت إضافة migration الجديدة إلى scripts/apply_migrations.py وscripts/verify_migrations.py وscripts/test_production_migration_runner.py، حتى يطبقها مسار Preview ويتحقق من رقمها، ولا يظل ملف SQL موجوداً بلا إدراج في قائمة التطبيق.
- أضيفت فهارس جزئية/مركبة لدعم البحث عن invoice_lines.source_line_id وربط manager_import_postings بالـcompany/record/job/staging؛ فحص metadata للـProduction أظهر أن هذه الفهارس غير موجودة، بينما أحجام الجداول المقدرة حالياً صغيرة (256 فاتورة، 347 سطر فاتورة، 3070 سجل posting). لم يتم إنشاء أي فهرس على Production؛ الإنشاء موجود فقط في migration الجديدة وسيحدث بعد نجاح CI عند نشر Preview.
- أضيفت إلى scripts/test_supabase_migration.py assertions لوجود الفهارس الثلاثة بعد replay، واختبارا SQL داخل transactions يتم rollback لهما للتحقق من منع تعديل فاتورة Manager.io عند وجود مرتجع نشط أو سطر تابع. الاختبارات لم تُشغّل بعد.
- تأكد أن المشروع المعزول الظاهر في Supabase باسم MSFactory-Testing هو lwdoxnetioqtgmkloygp؛ لم تُجر عليه أي كتابة أو Migration في هذه الجولة. جميع استعلامات Supabase التي أُجريت كانت SELECT metadata فقط على مشروع MSFactory.
- **AC-06 — IMPLEMENTED / UNVERIFIED:** factoryReportingPeriod() يأخذ المصدر الوحيد للفترة من S.rep في القوائم المالية؛ clearFactoryFilters(k) يعيد حقلي التاريخ في الشاشة الحالية إلى هذه الفترة، بينما updateStatements() يستدعي factoryResetAllPeriodOverrides() لمسح تجاوزات كل الشاشات وإعادة timeline/reports/home/dashboard/audit إلى الفترة العامة. أضيفت assertions لهذا السلوك في test_shared_filter_bars_keep_ltr_order_and_clear_to_the_accounting_period؛ لم تُشغّل بعد.

- **مراجعة الفروع القديمة:** لا يوجد PR مفتوح حالياً. الفروع feat/business-flows-filters-20261203 وfeat/full-user-requirements-20261203 وfeat/ui-ux-consistency-20261203 تغييراتها موجودة في تاريخ/محتوى فرع العمل ولا تحمل محتوى مستقلاً مطلوباً. feature/ci-validation-pr57-20261202 وfeature/ci-verification-pr57-20261202 تحتوي نسخاً قديمة متعارضة من ملفات الواجهة والنشر؛ لا تُدمج فوق العمل الحالي. docs/rls-select-consolidation-production-20261201 وfix/manager-source-list-rpc-ambiguity-20261201 لا تحتويان ملفات فريدة غير موجودة في فرع العمل؛ محتواهما إما مدمج أو مستبدل بنسخ أحدث.
- **فرع لا يُدمج بسبب تعارض السياسة:** fix/branch-pr-cloudflare-previews-20261203 يضيف CI لكل الفروع وCloudflare branch previews (حتى لو كانت wrangler preview وليست Workers دائمة)، وهذا يخالف قاعدة المسارين فقط (preview/main)؛ لذلك لن أدمجه. الفروع القديمة المذكورة أعلاه مرشحة للحذف بعد تأكيدك، ولن أحذفها نيابةً عنك لأن طلبك السابق كان أن أرسل قائمة الفروع لتراجعها وتحذفها بنفسك.
- **تحديث AC-51:** تم تحليل tree SHA لكل فرع مقابل merge-base وفرع العمل، وفصل التغييرات الفريدة عن المتعارضة؛ لا توجد تغييرات كود فريدة آمنة تحتاج دمجاً من الفروع القديمة، والاستثناء الوحيد هو branch-preview workflow المرفوض حسب سياسة النشر.
## Crosswalk تفصيلي للقائمة القديمة A–H — مراجعة الكود والاختبارات

الحالات أدناه تعني وجود تنفيذ/اختبار عقد في الفرع، لا تعني أن الاختبارات نُفذت أو أن السلوك اختُبر بصرياً. جميع حالات IMPLEMENTED أدناه تبقى UNVERIFIED حتى CI النهائي.

| البند | الحالة الحالية | دليل الكود/الاختبار أو الفجوة |
|---|---|---|
| A1 | IMPLEMENTED / UNVERIFIED | test_audit_rows_offer_safe_actions_and_only_delete_drafts؛ test_movement_detail_pages_offer_contextual_edit_actions |
| A2 | IMPLEMENTED / UNVERIFIED | test_invoice_void_blocks_active_payment_allocations_and_returns_before_rpc؛ test_reversed_vouchers_are_not_offered_for_editing_from_audit_log |
| A3 | IMPLEMENTED / UNVERIFIED | test_manual_journal_reversal_is_server_first_and_audited؛ test_active_stock_damage_events_are_reversible_without_ledger_line_projection |
| A4 | IMPLEMENTED / UNVERIFIED | test_audit_rows_offer_safe_actions_and_only_delete_drafts؛ delete actions محصورة بالمسودات المسموح بها |
| A5 | IMPLEMENTED / UNVERIFIED | test_manual_journal_actions_require_the_same_permission_as_the_database؛ test_bank_and_journal_permissions_match_the_server_guards؛ SQL/RLS replay |
| A6 | IMPLEMENTED / UNVERIFIED جزئياً | اختبارات audit/reversal/server-first موجودة؛ يلزم تأكيد جميع لقطات before/after والسبب لكل نوع حركة في الاختبار المتكامل |
| A7 | IMPLEMENTED / UNVERIFIED | test_audit_details_are_structured_and_not_raw_json |
| A8 | IMPLEMENTED / UNVERIFIED | test_audit_log_has_permission_aware_edit_actions_and_uses_the_master_period؛ اختبارات entity/action filters |
| A9 | IMPLEMENTED / UNVERIFIED | test_movement_detail_pages_offer_contextual_edit_actions؛ test_journal_screen_and_edit_entry_flow_hide_source_linked_or_reversed_journals |
| A10 | IN_PROGRESS / UNVERIFIED | تغطية واسعة موجودة، لكن لا يوجد بعد إثبات شامل لكل نوع حركة مع concurrency/failure partial/permissions بعد تشغيل suite |
| B1 | IMPLEMENTED / UNVERIFIED | test_issued_purchase_invoice_edit_is_idempotent_across_the_whole_transaction؛ test_purchase_invoice_edit_blocks_live_payment_allocations_even_if_cached_paid_total_is_zero |
| B2 | IMPLEMENTED / UNVERIFIED جزئياً | SQL integration covers FIFO, stock movements, journal, payments, and allocations; full run still pending |
| B3 | IMPLEMENTED / UNVERIFIED | test_eligible_manager_sales_invoices_are_editable_but_still_server_guarded؛ migration guard الجديدة تمنع المصدر المرتبط بمرتجع/سطر تابع |
| B4 | IMPLEMENTED / UNVERIFIED | test_production_order_edit_button_and_compact_subwarehouse_details؛ update_draft_work_orders migration |
| B5 | IMPLEMENTED / UNVERIFIED جزئياً | test_draft_work_order_keeps_finished_goods_warehouse_separate_from_material_warehouses؛ test_work_order_edit_idempotency_key_is_stable_across_write_queue_retries؛ يلزم تشغيل SQL replay |
| B6 | IN_PROGRESS / UNVERIFIED | سيناريوهات شراء/إنتاج كثيرة موجودة؛ لم تكتمل بعد تغطية كل حالات التزامن والشركة الأخرى والصلاحيات بعد تشغيل الاختبارات |
| B7 | IMPLEMENTED / UNVERIFIED | test_invoice_line_table_keeps_header_and_totals_for_one_or_two_items؛ document form layout tests |
| C1 | IMPLEMENTED / UNVERIFIED | test_warehouse_editor_is_null_safe_and_server_first |
| C2 | IMPLEMENTED / UNVERIFIED | test_warehouse_add_waits_for_write_bridge_commit_before_success_feedback؛ test_wrapped_mutations_wait_for_database_before_success_toasts_or_form_close |
| C3 | IMPLEMENTED / UNVERIFIED | test_reversals_and_draft_deletes_wait_for_server_success_before_refresh_or_success_notice؛ transaction/RPC tests |
| D1 | IMPLEMENTED / UNVERIFIED بصرياً | test_all_screens_share_dashboard_and_summary_layout_primitives؛ test_remaining_screen_families_use_the_shared_tokenized_foundation |
| D2 | IMPLEMENTED / UNVERIFIED بصرياً | test_filter_order_print_overflow_and_desktop_settings_compaction؛ test_remaining_screen_families_use_the_shared_tokenized_foundation |
| D3 | IMPLEMENTED / UNVERIFIED بصرياً | test_row_action_glyphs_are_replaced_with_accessible_svg_icons؛ dark-theme and contrast contract tests |
| D4 | IMPLEMENTED / UNVERIFIED بصرياً | test_portalled_dropdowns_track_and_cleanup_mobile_visual_viewport_events؛ test_searchable_dropdowns_measure_available_space_from_visual_viewport |
| D5 | IMPLEMENTED / UNVERIFIED بصرياً | test_nested_modal_back_uses_the_existing_tab_history_to_restore_parent؛ modal close/listener cleanup contracts |
| D6 | IMPLEMENTED / UNVERIFIED بصرياً | test_mobile_sidebar_expanded_state_matches_the_actual_drawer_state؛ sidebar responsive tests |
| D7 | IMPLEMENTED / UNVERIFIED بصرياً | document form layout tests for row sizing, picker, save/back and phone stacking |
| D8 | IMPLEMENTED / UNVERIFIED بصرياً | mobile layout contracts across home/dashboard/forms/sidebar/tables; actual authenticated screen sweep still pending |
| D9 | IMPLEMENTED / UNVERIFIED بصرياً | test_settings_groups_use_one_grid_not_column_flow؛ test_settings_groups_use_a_shared_grid_not_a_column_flow |
| D10 | IMPLEMENTED / UNVERIFIED جزئياً | audit export/filter tests and financial UI/print contracts; report-source parity/export sweep still pending |
| D11 | IMPLEMENTED / UNVERIFIED جزئياً | assistant responsive layout and master-period summary tests exist; full assistant workflows need runtime verification |
| D12 | IMPLEMENTED / UNVERIFIED جزئياً | account tree/trial balance mobile action contract exists; dynamic expand/collapse height needs visual confirmation |
| D13 | IMPLEMENTED / UNVERIFIED | test_floating_dialog_preserves_the_scroll_position_behind_it؛ modal state restoration tests |
| E1 | IMPLEMENTED / UNVERIFIED | test_financial_statements_zero_account_checkbox_and_rtl_order |
| E2 | IMPLEMENTED / UNVERIFIED | test_financial_statement_detail_state_persists_per_user_and_company |
| E3 | IMPLEMENTED / UNVERIFIED | test_financial_statements_zero_account_checkbox_and_rtl_order |
| E4 | IMPLEMENTED / UNVERIFIED | partner statement debit/credit/running balance contract and statement screen source tests |
| E5 | IMPLEMENTED / UNVERIFIED | partner statement UI debit/credit/document columns contract |
| E6 | IMPLEMENTED / UNVERIFIED | partnerStatementActions permission/status guards; invoice reversal hidden with allocations/returns |
| E7 | IN_PROGRESS / UNVERIFIED | opening balance, simultaneous movements, returns, and dual-role customer/supplier require final integrated SQL/runtime evidence |
| F1 | IMPLEMENTED / UNVERIFIED جزئياً | dashboard chart range/month labels tests; actual chart values vs reports still need verification |
| F2 | IMPLEMENTED / UNVERIFIED | test_dashboard_chart_range_and_month_labels_follow_filter؛ chart monthly axis uses selected date range |
| F3 | IN_PROGRESS / UNVERIFIED | أضيف test_dashboard_donut_percent_labels_stay_inside_the_ring_and_skip_short_arcs لفحص حدود النص داخل الحلقة وتخطي القطاعات القصيرة، مع قواعد Mobile؛ المعاينة المرئية لكل الحالات ما زالت مطلوبة |
| F4 | IN_PROGRESS / UNVERIFIED | أضيف test_dashboard_chart_drilldown_totals_match_posted_documents_and_return_signs للتحقق من تطابق مصدر الأشرطة والتفاصيل وإشارات المرتجعات؛ مطابقة التقارير Runtime الشاملة ما زالت مطلوبة |
| G1 | IMPLEMENTED / UNVERIFIED جزئياً | test_print_resets_all_ancestor_clipping_for_full_document؛ print template tests |
| G2 | IN_PROGRESS / UNVERIFIED | CSS and print contracts exist; actual A4 multipage RTL Preview print has not been visually verified |
| G3 | BLOCKED / PARTIAL | لا يوجد Browser Host permission لجلسة Preview المصادق عليها؛ توجد قياسات مراحل session restore/auth/bootstrap RPC/storage signing/legacy mapping/hydration في console، لكن لا يوجد CPU/Network trace Desktop/Mobile أو قياس قبل/بعد على SHA الحالي |
| G4 | IMPLEMENTED / UNVERIFIED جزئياً | duplicate CSS/JS scans and exact duplicate cleanup done; full cascade/asset payload review remains open |
| G5 | BLOCKED / PARTIAL | instrumentation يسجل أزمنة bootstrap والتحميل، لكن لا توجد جلسة مصادق عليها أو قياسات قبل/بعد ممثلة لحجم Production؛ لا تُستخدم أحجام المصدر بديلاً عن زمن النقل والتنفيذ |
| H1 | IMPLEMENTED / UNVERIFIED | tests updated, including SQL editability probes and migration runner list; no suite run on final SHA yet |
| H2 | NOT RUN on current SHA | تشغيل PR #70 السابق عند merge SHA `e939be6` كشف فشل عقد واحد بسبب اسم شاشة قديم؛ تم إصلاحه في `scripts/test_write_bridge_queue.mjs`، لكن لا توجد إعادة تشغيل بعد الإصلاح أو على الرأس الحالي. CI النهائي مؤجل حتى اكتمال التنفيذ والمراجعة |
| H3 | IN_PROGRESS | branch/tree and major source paths reviewed; complete line-by-line diff review remains pending |
| H4 | PARTIAL | public login page screenshot verified at 1280×800 and 390×844; internal authenticated screens, Dark, 320/430/768 and print remain unverified |
| H5 | IMPLEMENTED / UNVERIFIED | task ledger, Arabic workflow guide, AGENTS v2.5 and branch audit updated; final evidence links pending |
| H6 | PARTIAL | PR57 merged and Preview Worker deployed; Production Worker later deployed from main SHA f911... (separate event), so old no-Production condition was not maintained |
| H7 | PARTIAL | Cloudflare Preview Worker deployment and login smoke screenshot observed; exact source SHA correlation and authenticated smoke tests still pending |

لا تُحوّل هذه الحالات إلى [x] في المستند القديم قبل نجاح الاختبارات المطلوبة أو توثيق BLOCKED بأدلة. البنود G3/G5 وH4/H7 لا يمكن إعلانها مكتملة من فحص صفحة الدخول وحدها.
- **تحديث AC-09:** تم إصلاح اختلاف cache version الذي كان يجعل auth.html وchange-password.html يطلبان fonts.css?v=1 وstyle.css?v=184 بينما Service Worker/التطبيق يحمّلان fonts.css?v=2 وstyle.css?v=185؛ أصبحت الصفحات كلها على الإصدارات نفسها، وتم رفع Service Worker إلى factory-v510 وإضافة test_auth_pages_use_the_same_current_stylesheet_as_the_app_shell. لا توجد صفحة تسجيل عام منفصلة في مجلد legacy؛ إنشاء المستخدمين يتم من صلاحيات/إدارة الشركة، لذا لا توجد صفحة register.html مستقلة لتطبيق الثيم عليها.
- **تحديث AC-50:** تم تصوير صفحة الدخول المنشورة في Preview عند 320×720 و390×844 و1280×800، وكذلك Dark عند 390×844. لم يظهر تجاوز أفقي أو قص في بطاقة الدخول. هذه النتائج تخص صفحة الدخول المنشورة فقط، ولا تمثل فحص الشاشات الداخلية على فرع العمل الحالي.

## تحديث استكمال التنفيذ — 4 ديسمبر 2026

- أحدث SHA بعد إضافة تغطية الخادم: `8fd583435c148a70229bacdd94d196dd7fd868c6`.
- مقارنة فرع التنفيذ مع `preview`: 374 commit ahead / 0 behind، و59 ملفاً متغيراً بحسب مقارنة GitHub الحالية. رقم commits ahead يشمل تاريخ الفرع المشترك ولا يمثل عدد التغييرات المنفردة.
- تمت مراجعة migration `20261204000000_manager_import_sales_invoice_editability_guards.sql` مع مسار تحديث فاتورة Manager.io وقراءة Bootstrap؛ التحقق يظل على DB اختبار معزولة، ولم تُطبق migration على Production.
- أضيف إلى `scripts/test_supabase_migration.py` تحقق إضافي بأن RPC `public.update_invoice_draft` يرفض فعلياً تعديل فاتورة Manager.io عند وجود سطر تابع يشير إلى `source_line_id` الأصلي، وليس فقط إخفاء قابلية التعديل في Bootstrap. الاختبار داخل savepoint/transaction ويُتراجع عنه؛ لم يُشغّل بعد.
- تمت مراجعة صلاحيات الدالة الخاصة: `private.manager_import_sales_invoice_editable` تعمل كـSECURITY DEFINER مع `search_path=''`، وفحص عضوية الشركة وصلاحية شاشة البيع ووجود مصدر Manager.io موثق؛ صلاحية التنفيذ مخصصة لـauthenticated مع منع PUBLIC وanon. `scripts/verify_migrations.py` يحتوي تحقق grants لهذه الدالة.
- تمت مطابقة محتوى `AGENTS.md` و`docs/AI_AGENT_WORKFLOW_AR.md` و`tests/test_project_rules_doc.py` في فرع التنفيذ مع آخر محتوى `main` (AGENTS v2.4 والقسم 18)، رغم اختلاف تاريخ commits بين الفرعين.
- ما زالت اختبارات الحزمة الكاملة وBuild/CI مؤجلة إلى مرحلة التحقق النهائية حسب قاعدة تنفيذ القوائم الكبيرة. لا توجد نتيجة TESTED جديدة على SHA أعلاه، ولا PR جديد أو دمج أو نشر.
- فحص المتصفح المحلي تعذر بسبب عدم امتلاك الإضافة صلاحية الوصول إلى نطاق Preview، وجهاز Desktop Commander غير متصل. لذلك تبقى الشاشات الداخلية والطباعة الفعلية غير متحققة بصرياً؛ قياس الأداء الكامل G3/G5 يظل BLOCKED/PARTIAL، ولا تُستبدل هذه القياسات بحجم الملفات المصدرية فقط.

## Crosswalk لقائمة PR57 — `docs/tasks/2026-12-01-audit-ui-overhaul.md`

| المعيار القديم | ربطه بالتنفيذ الحالي | حالة التنفيذ الحالية |
|---|---|---|
| AC-01 إجراءات سجل التدقيق | AC-45/46؛ `audit-trail.js`, `app.js`, اختبارات إجراءات الحركة والتراجع | IMPLEMENTED / UNVERIFIED |
| AC-02 تفاصيل عربية منظمة | AC-45؛ `renderPayload` واختبار `test_audit_details_are_structured_and_not_raw_json` | IMPLEMENTED / UNVERIFIED |
| AC-03 فلاتر سجل التدقيق | AC-05؛ فلاتر القسم/الإجراء/المستخدم/الفترة ومسحها | IMPLEMENTED / UNVERIFIED |
| AC-04 تعديل فواتير الشراء | AC-47؛ RPC والمigrations واختبارات FIFO/الدفعات/القيود | IMPLEMENTED / UNVERIFIED |
| AC-05 تعديل أوامر الإنتاج | AC-35/47؛ قيود الحالة وعمليات التعديل الذرية | IMPLEMENTED / UNVERIFIED |
| AC-06 حفظ اسم المخزن دون نجاح وهمي | AC-46؛ Write Bridge واستعادة الحالة عند الفشل | IMPLEMENTED / UNVERIFIED |
| AC-07 جدول أصناف الفواتير | AC-32؛ اختبارات الرأس والصفوف والتذييل | IMPLEMENTED / UNVERIFIED |
| AC-08 الأيقونات | AC-16/22؛ أيقونات SVG موحدة وعقود التباين | IMPLEMENTED / UNVERIFIED بصرياً |
| AC-09 Dropdown داخل Dialog | AC-18/22؛ portal وقياس visual viewport والتنظيف | IMPLEMENTED / UNVERIFIED بصرياً |
| AC-10 توحيد الواجهة | AC-07/14/19/22/50؛ مكونات الأساس المشتركة | IMPLEMENTED / UNVERIFIED بصرياً |
| AC-11 Sidebar responsive | AC-10/11؛ عقود حالة القائمة والمساحة | IMPLEMENTED / UNVERIFIED بصرياً |
| AC-12 كثافة محرر الفواتير | AC-31/32؛ عقود تخطيط النموذج | IMPLEMENTED / UNVERIFIED بصرياً |
| AC-13 تعديل من تفاصيل الحركة | AC-38/45؛ `editRef` وصلاحيات الشاشة وسياق الرجوع | IMPLEMENTED / UNVERIFIED |
| AC-14 تكديس النوافذ | AC-18؛ تاريخ الطبقات وإغلاق الطبقة العليا فقط | IMPLEMENTED / UNVERIFIED بصرياً |
| AC-15 Regression/Build/CI والتوثيق | AC-49/51/53؛ اختبارات وتوثيق محدث، تشغيل التحقق مؤجل | IN_PROGRESS / UNVERIFIED |

**تنبيه:** هذا الربط يثبت عدم إسقاط أي بند من قائمة PR57، ولا يحوّل أي بند إلى TESTED أو VERIFIED. تظل حالات الاختبار والـvisual runtime مرتبطة بمرحلة التحقق النهائية.


## تحديث 4 ديسمبر 2026 — إغلاق مراجعة القوائم القديمة وتثبيت آخر تغييرات التنفيذ

- آخر SHA للكود قبل هذا التحديث: `8e5bdde5286d623d8e348a74e56785949f79debd`.
- مقارنة GitHub مع `preview`: 374 commits ahead / 0 behind، و59 ملفاً متغيراً؛ رقم commits ahead يتضمن تاريخ الفرع المشترك ولا يمثل عدد التغييرات الجديدة.
- AC-45 أصبح IMPLEMENTED / UNVERIFIED بعد استكمال crosswalk لجميع بنود A1–H7 ومعايير AC-01–AC-15 من سجل audit-ui-overhaul. لم تُغلق البنود الفرعية التي ما زالت IN_PROGRESS أو BLOCKED.
- AC-47 ما زال IN_PROGRESS / UNVERIFIED؛ أضيف تحقق خادمي صريح لرفض تعديل الفاتورة المستوردة عند وجود مرتجع نشط أو سطر تابع، داخل معاملات اختبار قابلة للتراجع.
- لم تُشغّل Regression أو Build أو CI على SHA أعلاه؛ مرحلة الاختبارات النهائية لم تبدأ بعد. لا PR نهائي أو دمج أو نشر جديد.
- تم التأكد أن ملفات القواعد الثلاثة `AGENTS.md` و`docs/AI_AGENT_WORKFLOW_AR.md` و`tests/test_project_rules_doc.py` تطابق محتوى `main` الحالي، بما فيه AGENTS v2.4 والقسم 18.
- قيود التحقق الخارجي كما هي: الشاشات الداخلية تتطلب جلسة مصادقة مصرحاً بها، وإضافة المتصفح لا تملك Host permission لـPreview، وDesktop Commander Offline. لذلك AC-50/H4 يبقيان PARTIAL، وG3/G5 يبقيان BLOCKED/PARTIAL إلى حين قياس الأداء الحقيقي.

- **مزامنة تاريخ Main قبل التسليم:** أُضيفت أحدث نسخة `main` (SHA `f911110598b0e1d035a5da4189599db3ebb250e2`) كوالد ثانٍ لفرع التنفيذ عبر merge commit `e682322ed0bfa820ed7652d1f705c370fcaba652`، ثم حُرّك ref بتحديث fast-forward مع expected SHA؛ لم يُستخدم Force Push ولم تتغير شجرة الملفات. بذلك يصبح شرط `merge-base --is-ancestor origin/main` في Workflow المعاينة محققاً بعد دمج PR إلى `preview`.

## متابعة التنفيذ — 4 ديسمبر 2026 (تثبيت كشف الحساب ومراجعة رأس الفرع)

- رأس فرع التنفيذ بعد إصلاح كشف الحساب: `4e139a2acca9be78af2a87522b1d70618ea173f6`.
- المقارنة المحدثة مع `preview` عند SHA `51197a6bb46d58560436faf30e2cfd59ff5b983f`: 474 commit ahead / 0 behind، و61 ملفاً في فرق المحتوى. رقم commits يتضمن تاريخ الفرع ولا يساوي عدد التغييرات المنفردة.
- **AC-24 — IMPLEMENTED / UNVERIFIED:** كشفت مراجعة مسار الفرز العام أن صفّي الرصيد الافتتاحي والختامي في كشف حساب العميل/المورد كانا يدخلان ضمن صفوف الحركات القابلة للفرز، لأن كلاً منهما يحتوي خلية TD واحدة. تم تعديل `factoryEnh()` لاستثنائهما من مجموعة الفرز وإعادتهما بعد الحركات، مع الحفاظ على ترتيب الافتتاحي ثم الختامي. أضيفت assertions في `test_partner_statement_ui_has_debit_credit_document_columns_and_closing_row_last`.
- **Cache:** تم تحديث `legacy/index.html` و`legacy/sw.js` إلى `enhancements.js?v=26`، ورفع Service Worker من `factory-v523` إلى `factory-v524`. أضيف اختبار توافق إصدار الأصل بين HTML وService Worker.
- الملفات في هذه الشريحة: `legacy/js/ui/enhancements.js`، `legacy/index.html`، `legacy/sw.js`، `tests/test_ui_ux_contract.py`، `tests/test_shared_module_versions.py`.
- Commits الشريحة: `8aabe9b7`، `f54c18fc`، `5f25a3d4`، `6ad2e1a0`، `4e139a2a`.
- لم تُشغّل أي اختبارات أو Build أو CI على SHA الحالي. الإضافة إلى الاختبارات لا تعني نجاحها حتى تشغيل الحزمة النهائية.
- لا يوجد PR نهائي أو دمج أو نشر جديد. لم تُنفذ كتابة CRUD أو Migrations على قاعدة Production.
- تبقى القيود المفتوحة كما هي: قياس الأداء قبل/بعد يتطلب Browser Performance/Network trace، وفحص الشاشات الداخلية يتطلب جلسة مصادقة صالحة وصلاحية متصفح للنطاق؛ ولا يجوز استبدال هذه الأدلة بتخمينات أو بصور صفحة الدخول.

## متابعة مراجعة الحماية — 4 ديسمبر 2026

- أثناء مطابقة حارس قابلية تعديل فواتير Manager.io في Bootstrap مع حارس RPC، ظهر اختلاف: Bootstrap كان يعتبر المرتجعات ذات الحالة `reversed` أو `cancelled` غير نشطة، بينما مسار `update_invoice_draft` يمنع التعديل عند وجود أي مرتجع حالته ليست `void`. هذا قد يعرض زر التعديل رغم أن الخادم سيرفض العملية.
- تم توحيد الشرط في migration `20261204000000_manager_import_sales_invoice_editability_guards.sql` ليطابق الحارس الخادمي حرفياً: كل مرتجع غير `void` يمنع إعلان الفاتورة قابلة للتعديل.
- أضيف اختبار عقد في `tests/test_audit_trail_and_warehouse_guards.py` يطابق شرط Bootstrap مع شرط RPC ويمنع عودة اختلاف الحالات.
- الملفات المعدلة بهذه الشريحة: migration الجديدة واختبار حراس سجل التدقيق/المخازن.
- Commits: `566b3e52`، `2b6ae1a1`.
- هذا إصلاح مصدر واختبار عقد فقط؛ لم تُشغّل اختبارات SQL أو Regression أو CI على SHA الحالي، ولم تُطبق Migration على Production.

## مراجعة جاهزية النشر إلى Preview — 4 ديسمبر 2026

- تمت مقارنة فرع العمل مجدداً: `preview...work` = 478 commit ahead / 0 behind، و66 ملفاً في فرق المحتوى؛ `main...work` = 818 commit ahead / 0 behind، و107 ملفات في فرق المحتوى. كلا المقارنتين لهما merge-base يساوي رأس الفرع الأساس الحالي؛ الأرقام تشمل التاريخ المشترك ولا تمثل عدد الملفات أو التغييرات المنفردة.
- تم التحقق عبر Supabase read-only من أن مشروع `wgdldjvmjrvpzqivauii` اسمه MSFactory وحالته ACTIVE_HEALTHY. مقارنة سجل المهاجرات الفعلي مع قائمة `scripts/apply_migrations.py` أظهرت 30/31 مطبقة، والوحيدة المتبقية `20261204000000`. هذا يعني أن مسار Preview سيحاول تطبيق migration واحدة فقط بعد نجاح CI، وليس إعادة تشغيل جميع المهاجرات السابقة.
- تم التحقق من Cloudflare account المرتبط بعنوان MSFactory الصحيح، ووجود Workerين فقط في الحساب: `msfactory` و`msfactory-static-preview`. آخر نشر Preview المرصود كان 2026-12-03 15:15 UTC؛ لم يحدث نشر من فرع العمل الحالي.
- راجعت `.github/workflows/deploy-preview.yml`: لا يبدأ النشر إلا بعد نجاح CI على حدث push إلى فرع `preview`، ويتحقق من أن SHA المختبر ما زال رأس الفرع وأنه يحتوي أحدث `main`، ثم يطبق المهاجرات الناقصة ويتحقق من الصلاحيات قبل نشر Worker Preview.
- **تنبيه تشغيلي:** هذا المسار يطبق migration على قاعدة Production المشتركة مع Preview. لن يُسمح بتشغيله قبل نجاح SQL/Regression/Build/CI على قاعدة PostgreSQL اختبارية معزولة ومراجعة diff النهائية.
- لم تُشغّل اختبارات أو Build أو CI، ولم يُفتح PR نهائي أو يُحدّث فرع `preview` أو يُنشر Worker في هذه المرحلة.

## مراجعة التكرار في CSS وتحديث الأصول — 4 ديسمبر 2026

- أظهر فحص CSS أوسع من الفحص السابق تكرارات ناتجة عن قواعد responsive/print متطابقة داخل media queries أضيق، وليست كلها تعارضات حقيقية. راجعت سياق كل قاعدة، وحذفت فقط القواعد التي لا تضيف سلوكاً جديداً:
  - تكرار `.factory-accent-choices` عند 420px لأن قاعدة 760px تغطيه بالقيمة نفسها.
  - تكرار عمودين لـ`.factory-stock-filter-extra` داخل 640px لأن قاعدة 760px تغطيه بالفعل؛ مع الإبقاء على تحويله إلى عمود واحد عند 420px.
  - تكرار `#pr tr` داخل print لأن القاعدة العامة نفسها تنطبق أثناء الطباعة.
  - تكرار padding لخلفية modal عند 420px لأن قاعدة 760px تغطيه.
- فحص ثابت بعد التعديل عبر 8 ملفات CSS: لا توجد قواعد متطابقة تماماً داخل سياق media نفسه. لم يُستخدم هذا الفحص بديلاً عن التحقق المرئي.
- تحديث أصول الواجهة: `msfactory-rebuild.css?v=131`، `dialogs.css?v=28`، وService Worker `factory-v526`. أضيفت assertions لمطابقة إصدارات CSS في HTML وService Worker، واختبار يمنع عودة التكرارات المحددة.
- الملفات: `legacy/css/msfactory-rebuild.css`، `legacy/css/dialogs.css`، `legacy/index.html`، `legacy/sw.js`، `tests/test_shared_module_versions.py`، `tests/test_ui_ux_contract.py`.
- Commits: `2032392d`، `b5ce33ba`، `4babd2c3`، `c1c96e31`، `7e19fbd4`، `438409bd`، `810edf1b`، `79c158aa`، `9e135888`.
- رأس الفرع الحالي `9e1358884cdc4322c8ea8b9e13968cb353edf8a4`؛ المقارنة مع Preview: 489 ahead / 0 behind، و66 ملفاً في فرق المحتوى.
- لم تُشغّل اختبارات أو Build أو CI. هذا تنظيف static source review فقط.

## مراجعة شريط الفلاتر المشترك — 4 ديسمبر 2026

- راجعت التنفيذ الفعلي في `factoryFbar()`: ترتيب الأزرار في DOM هو Excel، مسح الفلاتر، تحديد الفترة، السنة، الشهر، الأسبوع، اليوم؛ و`direction:ltr` على مجموعة الأزرار يحافظ على هذا الترتيب الفيزيائي من اليسار إلى اليمين داخل الواجهة RTL.
- أضيف اختبار عقد على المكوّن المشترك نفسه، وليس شاشة القوائم المالية فقط، للتحقق من ترتيب الفترات واتجاه شريط الأزرار على جميع الشاشات التي تستخدم `fbar`.
- هذا يعزز AC-01/AC-02 وAC-44، لكنه لا يحل محل الفحص المرئي للأحجام الضيقة.
- Commit: `ad9aebea` ثم تصحيح صياغة assertion في `2ed2f34b`. لم تُشغّل الاختبارات.

## تدقيق جميع مسارات الكتابة المباشرة — 4 ديسمبر 2026

- مسح ملفات الشاشات `legacy/js/ui/screens/*.js` و`sidebar.js` لم يجد استدعاءات مباشرة لـ`supabase.rpc` أو `supabase.functions.invoke` أو `supabase.storage.from`.
- ظهر استثناء واحد خارج Write Bridge: حفظ/تعديل الموظف في `legacy/js/app.js::saveE` ينفذ RPCs مباشرة لإنشاء/تعديل الملف والصلاحيات وEdge Function لإنشاء حساب الدخول. هذه المسارات لم تكن تمر بحارس Offline الموجود في `apiJson` أو Write Bridge.
- أضيف رفض صريح قبل استيراد Supabase أو أي طلب شبكة عندما `navigator.onLine === false`، مع رسالة واضحة بأن حفظ الموظفين متوقف حتى عودة الاتصال. لم تتم إضافة أي طابور بديل أو تخزين محلي.
- أضيف اختبار في `tests/test_offline_read_only_contract.py` يضمن أن الحارس يسبق استدعاءات RPC وEdge Function، وتم تحديث `app.js?v=1838` وService Worker إلى `factory-v527` مع اختبار تطابق الأصول.
- الملفات: `legacy/js/app.js`، `legacy/index.html`، `legacy/sw.js`، `tests/test_offline_read_only_contract.py`، `tests/test_shared_module_versions.py`.
- Commits: `18664ecb`، `364b4404`، `faa7e331`، `4362af6c`، `69d53545`، `79cf4d18`.
- هذا حارس Offline فقط؛ لم يُشغّل الاختبار أو الحزمة الكاملة بعد. لم تُجرَ أي كتابة على قاعدة البيانات.

## حماية بيئة الاختبار من الوصول إلى Production — 4 ديسمبر 2026

- المراجعة كشفت فجوة حرجة في حواجز الاختبار: `tests/conftest.py` كان يتحقق من لاحقة اسم قاعدة البيانات `_test` فقط، بينما `scripts/test_supabase_migration.py` ينفذ `DROP DATABASE IF EXISTS msfactory_supabase_test` ثم يعيد إنشائها اعتماداً على المضيف الموجود في `MSFACTORY_DATABASE_URL` من دون التحقق أنه محلي. كان من الممكن نظرياً أن يستهدف DSN بعيداً إذا أُعد خطأً.
- أضيف حارس في `tests/conftest.py` يرفض أي host/hostaddr غير loopback (`localhost` أو `127.0.0.1` أو `::1`) ويرفض أي قاعدة لا تنتهي بـ`_test` قبل استيراد التطبيق/تشغيل `drop_all`.
- أضيف حارس مستقل في `scripts/test_supabase_migration.py` يرفض أي host بعيد ويرفض أي قاعدة مصدر غير `msfactory_test` قبل الاتصال الإداري أو تنفيذ DROP/CREATE لقاعدة الاختبار.
- أضيف اختبار عقد في `tests/test_offline_read_only_contract.py` يثبت ترتيب الحواجز قبل العمليات الهدامة.
- هذا التغيير يمنع توجيه اختبارات إعادة بناء الجداول أو Replay الترحيلات إلى Supabase Production حتى عند تمرير DSN خاطئ. CI الحالي يستخدم PostgreSQL service محلياً باسم `msfactory_test`، لذلك يظل متوافقاً مع الحارس.
- الملفات: `tests/conftest.py`، `scripts/test_supabase_migration.py`، `tests/test_offline_read_only_contract.py`.
- Commits: `59601208`، `49b4d9c2`، `443b9270`.
- لم تُشغّل الاختبارات بعد؛ لم يحدث أي اتصال كتابة أو DROP/CREATE على Production.

## تثبيت قاعدة سلامة الاختبارات في دليل المشروع — 4 ديسمبر 2026

- تم تحديث `AGENTS.md` من الإصدار 2.4 إلى 2.5، وإضافة قاعدة صريحة: كل harness ينفذ DROP/TRUNCATE أو يعيد بناء المخطط يجب أن يتحقق من loopback host/hostaddr واسم قاعدة `_test` قبل الاتصال؛ اسم القاعدة وحده لا يكفي.
- تم تحديث `tests/test_project_rules_doc.py` ليفرض وجود هذا الشرط ضمن القسم 18، ويمنع حذفه أو إضعافه بصمت.
- الملفات: `AGENTS.md`، `tests/test_project_rules_doc.py`.
- Commits: `30c29971`، `4af0aca2`، `1e80dfe3`.
- لم تُشغّل الاختبارات بعد؛ التحقق من صحة هذا التعديل سيحدث ضمن الحزمة النهائية على PostgreSQL محلي معزول.

## تدقيق نسخ الأصول والتكرار البرمجي — 4 ديسمبر 2026

- مقارنة روابط الأصول بين Preview وفرع العمل على 37 ملف JS/CSS متغيراً: كل أصل له query version تغيّر عن Preview. الاستثناء الوحيد `write-bridge-queue.mjs` لا يستخدم query version؛ وهو ضمن CORE في Service Worker الذي تغير cache key الخاص به.
- ظهرت أثناء المقارنة حالتان لم تكن أرقام النسخ قد تغيرت رغم تعديل المحتوى: `ui/dialogs.js` و`ui/screens/settings.js`. تم رفعهما إلى `v18` و`v10`، وتحديث Service Worker إلى `factory-v528`، وإضافة assertions إلى اختبارات تطابق الأصول.
- كان اختبار شاشة الدخول يتوقع `style.css?v=185` و`factory-v510` رغم أن الصفحات والـWorker يستخدمون `v186` و`factory-v528`. تم تصحيح التوقعات وإضافة تحقق من نسخة `auth.js?v=6`.
- فحص static لجميع ملفات JS المتغيرة وعددها 31 لم يجد تكراراً في أسماء function declarations داخل أي ملف. هذا لا يغني عن فحص diff أو اختبارات runtime.
- الملفات الإضافية في هذه الشريحة: `legacy/index.html`، `legacy/sw.js`، `tests/test_shared_module_versions.py`، `tests/test_auth_theme_progress_contract.py`.
- Commits: `d233d1c4`، `a8a4545a`، `945cd0ac`، `9311939a`.
- رأس الفرع `9311939a64bda11d760b97df4e63d743f3715361`؛ المقارنة مع Preview: 513 ahead / 0 behind، و67 ملفاً في فرق المحتوى.
- لم تُشغّل اختبارات أو Build أو CI حتى الآن.

## توحيد قيمة النقدية بين الملخص والرسوم — 4 ديسمبر 2026

- مراجعة مصدر أرقام الملخص والـDashboard كشفت اختلافاً: ملخص Home كان يجمع أرصدة الحسابات المعلّمة نقدية مباشرة، بينما الرسوم كانت تجمع الحساب النقدي الرئيسي مع كل حساباته الفرعية. قد ينتج عن ذلك اختلاف في قيمة النقدية عند وجود حسابات فرعية غير معلّمة نقدية بشكل مستقل.
- أضيف `window.factoryCashBalanceAt(to)` في `app.js` لحساب رصيد الحساب النقدي الرئيسي وكل فروعه مرة واحدة، مع حماية من دورات شجرة الحسابات واستخدام نفس sign normalization والـledger date cutoff.
- أصبح Home Summary وDashboard Charts يستخدمان نفس الدالة؛ واحتُفظ بالمسار الاحتياطي القديم فقط عند غياب الدالة.
- أضيف اختبار عقد في `tests/test_dashboard_kpi_integrity.py` يثبت استخدام الدالة المشتركة في الموضعين.
- تحديث الأصول: `app.js?v=1839`، `home.js?v=23`، `dashboard.js?v=25`، Service Worker `factory-v529`. أضيفت assertions للأصول.
- الملفات: `legacy/js/app.js`، `legacy/js/ui/screens/home.js`، `legacy/js/ui/screens/dashboard.js`، `legacy/index.html`، `legacy/sw.js`، `tests/test_dashboard_kpi_integrity.py`، `tests/test_shared_module_versions.py`، `tests/test_auth_theme_progress_contract.py`.
- Commits: `227d7bd7`، `257f66b5`، `c9364e0d`، `d646e545`، `15ce3579`، `c2c1e848`، `e15979d7`، `f1ca0d24`.
- رأس الفرع `f1ca0d24abf2ab57a57cc621d4449ec525056db4`؛ المقارنة مع Preview: 522 ahead / 0 behind، و68 ملفاً في فرق المحتوى.
- لم تُشغّل الاختبارات أو Build أو CI بعد.

## استكمال مطابقة مؤشرات الملخص والـDashboard — 4 ديسمبر 2026

- أضيفت assertions إضافية في `tests/test_dashboard_kpi_integrity.py` لمصادر قيمة المخزون، أرصدة العملاء والموردين، وصافي الربح؛ لتأكيد أن Home Summary وDashboard يستخدمان نفس مصدر البيانات والمعادلة لهذه المؤشرات.
- لم أغيّر تعريف مبيعات الفواتير أو المشتريات في هذه الخطوة: مؤشرات Dashboard الخاصة بالفواتير مبنية على إجمالي المستندات بعد المرتجعات، بينما بطاقة Home المسماة `صافي المبيعات` مبنية على حساب الإيراد في الأستاذ. يجب الحفاظ على هذا الفرق الدلالي وعدم جمع الرقمين أو وصفهما كأنهما نفس الأساس قبل التحقق المرئي من أسماء البطاقات وتقارير الفواتير.
- Commit: `99e8607f`.
- رأس الفرع `99e8607f65dcfbaaafe3bae180fd42f2956a8043`؛ المقارنة مع Preview: 524 ahead / 0 behind، و68 ملفاً في فرق المحتوى.
- لم تُشغّل الاختبارات بعد.


## تحديث متابعة التنفيذ — 4 ديسمبر 2026 (حواجز Offline ومراجعة الرسوم)

- **رأس فرع العمل الحالي:** `ee3f25e80f26ee94c70fe7bd736c87f0219a63f1`.
- **المقارنة الحالية مع Preview:** `preview...work/full-user-requirements-20261203` = 563 commits ahead / 0 behind، و68 ملفاً في فرق المحتوى. رقم commits يشمل التاريخ المشترك ولا يمثل عدد التغييرات المنفردة. Merge-base يساوي رأس Preview `51197a6bb46d58560436faf30e2cfd59ff5b983f`.
- **PR #70:** أُغلق مؤقتاً عند 2026-12-04 01:12 UTC، ولم يُدمج. الهدف إيقاف تشغيل CI على كل تحديث أثناء التنفيذ؛ سيُعاد فتحه بعد اكتمال التنفيذ والمراجعة النهائية.
- **CI السابق على PR #70:** التشغيل `47236398040` على merge SHA `e939be6f75e69facd8995d0f531db9c9fa65a83b` فشل في اختبار واحد داخل مجموعة `scripts/test_write_bridge_queue.mjs` لأن الاختبار كان يبحث عن `inventoryMastersForm` داخل `app.js` بعد نقل الشاشة إلى `legacy/js/ui/screens/stock.js::itemGroupForm`. تم تحديث الاختبار ليتحقق من مكان التنفيذ الحالي، مع إبقاء اختبار `editItemVariant`. المجموعة الظاهرة في السجل كانت 31 ناجحاً و1 فاشلاً. هذا تشغيل سابق على SHA غير الحالي، وليس نتيجة الحزمة النهائية.
- **AC-26 — توسيع التدقيق:** المسح الأول اقتصر على الشاشات، ثم كشف المسح الكامل لوحدات JavaScript عن كتابات مباشرة خارج Write Bridge في `manager-history.js` و`manager-local-import.js` و`error-tracker.js` بالإضافة إلى Manager Cloud staging. أضيفت حواجز Offline قبل وبعد نقاط الانتظار وقبل RPC/Storage/Edge Function في:
  - تعديل/تطبيق سجلات Manager History.
  - رفع ملفات Manager المحلية، أرشفة النسخة، اعتماد البيانات، ترحيل الحركات، تعديل طرف سطر اليومية، وحفظ خرائط الحسابات.
  - استيراد Manager Cloud وكتابة ملف الموظف/الصلاحيات/صورة البطاقة.
  - تسجيل الأخطاء: لا تُضاف telemetry إلى طابور أثناء Offline، ويعاد فحص الاتصال قبل الإرسال إذا انقطع بعد إدراجها في الطابور.
- أضيفت اختبارات عقد تغطي المسارات السابقة في `tests/test_offline_read_only_contract.py`. لم تُشغّل بعد.
- **AC-43/44/48:** تمت إضافة اختبارات مصدر جديدة لتطابق قيم أعمدة المبيعات/المشتريات مع تفاصيلها، وإشارات المرتجعات، وحدود تسميات النسب داخل حلقات Donut وتخطي القطاعات القصيرة، مع قواعد العرض الضيق. هذه اختبارات مصدر/عقد؛ لا تمثل اختبار رسم مرئي أو مقارنة تقارير Runtime.
- **إصدارات الأصول بعد آخر تغييرات Offline:** `app.js?v=1844`، `manager-history.js?v=15`، `manager-local-import.js?v=15`، `error-tracker.js?v=9`، وService Worker `factory-v535`. تمت مطابقة أرقام HTML وService Worker مصدرًا.
- **حالة الاختبارات:** لم تُشغّل Regression أو Python/JS/SQL/RLS/RPC أو Build بعد آخر التعديلات. تشغيل CI السابق لا يثبت نجاح SHA الحالي. لا يوجد دمج إلى Preview أو نشر جديد.
- **قيد المعاينة والأداء:** Browser connector ما زال يرفض الوصول إلى نطاق Preview لغياب Host permission، ولا توجد جلسة مصادق عليها متاحة لفحص الشاشات الداخلية. لذلك تظل معاينة الشاشات والطباعة الفعلية وقياسات CPU/Network قبل/بعد غير متحققة. توجد بالفعل مؤشرات زمنية للمراحل داخل التطبيق، لكن استخراجها يتطلب جلسة Preview مصادقاً عليها.


## تحديث متابعة التنفيذ — 4 ديسمبر 2026 (توحيد حارس المرتجعات ومراجعة النشر)

- **AC-47 — IMPLEMENTED / UNVERIFIED جزئياً:** المراجعة كشفت عدم تطابق بين واجهة التطبيق وقاعدة البيانات: الواجهة كانت تعتبر حالات `reversed` و`cancelled` للمرتجع غير نشطة، بينما حارس SQL يمنع تعديل الفاتورة الأصلية ما لم تكن حالة المرتجع `void`. تم توحيد `factoryHasActiveInvoiceReturn` بحيث لا يستثني إلا `void`، وإضافة اختبار عقد يثبت تطابق شرط الواجهة مع Migration `20261204000000`. اختبارات SQL الموجودة تتحقق من رفض RPC عند وجود مرتجع نشط أو سطر تابع مرتبط بالمصدر، وتتحقق من أن Bootstrap لا يعرض الفاتورة كقابلة للتعديل في الحالتين. لم تُشغّل هذه الاختبارات بعد.
- تحديث الأصول بعد تعديل `app.js`: `app.js?v=1845` في HTML وService Worker، وService Worker cache key أصبح `factory-v539`. تم تحديث اختبارات تطابق الأصول واختبار الثيم لتوقع النسخ الحالية.
- **Static asset audit:** تمت مراجعة 37 ملف JS/MJS أساسي ضمن Service Worker؛ كل الإشارات المرصودة إلى Supabase/read-bridge/write-bridge متطابقة مع `supabase.js?v=30` و`read-bridge.js?v=17` و`write-bridge.js?v=26`. هذا فحص مصدر وليس تشغيل اختبار.
- **رأس الكود قبل تحديث هذا السجل:** `80097c2760138dcfdedbebce3dd37d89a3d30c98`. مقارنة `preview...work/full-user-requirements-20261203`: 610 commits ahead / 0 behind و71 ملفاً متغيراً؛ رقم commits يشمل التاريخ المشترك ولا يساوي عدد commits الفريدة.
- **مزامنة main المطلوبة قبل PR النهائي:** مقارنة `main...work` تُظهر 950 ahead / 2 behind، وmerge-base هو `f911110598b0e1d035a5da4189599db3ebb250e2`، ورأس main هو `06115ec18b7aa3cedac49e349a32fa2bc6a0c326`. يجب أن يتضمن مسار الدمج النهائي آخر main قبل نشر Preview. لم تتم المزامنة بعد.
- **Cloudflare — قراءة فقط:** الحساب المرتبط بـMSFactory يعرض Worker Preview باسم `msfactory-static-preview` وآخر نشر له في 2026-12-03 15:15:48 UTC (version `53faead5-c57f-44f7-ba1f-98477a5389ee`). Worker الإنتاج `msfactory` آخر نشر له 2026-12-03 20:57:07 UTC؛ لم يتم تغييره في هذه الجولة. نطاق Workers.dev هو `mahmoud-mongi86`، ورابط Preview المتوقع بعد النشر هو `https://msfactory-static-preview.mahmoud-mongi86.workers.dev/app/`.
- **Supabase — قراءة فقط:** المشروع الفعلي `wgdldjvmjrvpzqivauii` باسم MSFactory، وآخر Migration مسجلة حالياً `20261203060000`. Migration `20261204000000_manager_import_sales_invoice_editability_guards` غير مطبقة على Production حتى الآن؛ تحتوي فهارس وحارس دالة فقط، وستُطبق عبر مسار Preview بعد اجتياز الاختبارات. لم يتم تنفيذ أي SQL كتابة أو Migration على Production.
- **التحقق الحالي:** لم تُشغّل الاختبارات النهائية أو Build على الرأس الحالي؛ لا دمج أو نشر جديد. PR #70 ما زال مغلقاً مؤقتاً. لا تزال مراجعة diff الكاملة، ومزامنة main، والفحص البصري للشاشات الداخلية/الطباعة، وقياسات الأداء الفعلية، واختبارات CI والنشر إلى Preview خطوات مفتوحة.


## تحديث متابعة التنفيذ — 4 ديسمبر 2026 (تقوية حواجز قاعدة الاختبار)

- أثناء مراجعة السلامة اكتُشف أن حارس `tests/conftest.py` كان يفحص Host authority و`hostaddr` فقط، ولا يغطي كل قيم `host` و`dbname` في query string. تم إصلاحه ليفحص جميع قيم `host/hostaddr`، ويشترط تطابق أسماء قواعد البيانات الصريحة في URI path وquery وأن تنتهي بـ`_test`، ويرفض القيم الفارغة و`service/servicefile`.
- تم فصل حارس `scripts/test_supabase_migration.py` في `validate_migration_test_connection`، وأصبح يراجع URI صريحاً، وكل قيم host/dbname قبل أي `DROP DATABASE`، ويرفض التكرار/التعارض و`service/servicefile`، ثم يتحقق من القيم الفعلية التي يعيدها `psycopg.conninfo_to_dict`.
- أضيفت اختبارات عقد تغطي Host وdbname في query string، وتكرار القيم المتعارضة، وservice definitions، وdbname الفارغ. هذه اختبارات مضافة فقط ولم تُشغّل بعد.
- تم تحديث قواعد المشروع إلى **AGENTS v2.6** وتحديث دليل سير العمل العربي واختبار وثيقة القواعد ليُلزموا بهذه الحماية.
- **آخر SHA للكود قبل تحديث هذا السجل:** `f8adb8e1cb33e08f8ef36672a41a7c09d68bf983`. لا يوجد تشغيل CI على هذه التغييرات حتى الآن.
- PR #70 مغلق وغير مدمج، كما أن رأسه المسجل قديم (`563f953ad3027058a4c1d8a2b968b4ca770c9c0f)) ولا يعكس آخر تحديثات الفرع؛ لن يُستخدم كدليل على الحالة الحالية. سيُفتح PR تسليم جديد بعد استكمال التنفيذ والمراجعة.
- ما زالت مقارنة الفرع الحالي مع `main` تُظهر أنه متأخر بمقدار commitين (رأس main: `06115ec18b7aa3cedac49e349a32fa2bc6a0c326`، merge-base: `f911110598b0e1d035a5da4189599db3ebb250e2)). يجب تحديث خط Preview من main قبل PR التسليم النهائي حتى ينجح شرط ancestry في Workflow.
- لا تزال الحالة: لا اختبارات نهائية، لا دمج، لا نشر. يجب تنفيذ فحص diff كامل وCI على SHA النهائي، ثم نشر Preview فقط والتحقق منه دون أي عمليات كتابة على قاعدة Production.


## تحديث متابعة التنفيذ — 4 ديسمبر 2026 (كشف الحساب وتطابق حارس الفواتير)

- **AC-24 — IMPLEMENTED / UNVERIFIED:** أُصلح تمرير نوع الطرف من شاشة تفاصيل العميل/المورد إلى كشف الحساب؛ لم يعد يُفسّر `customer/supplier` كتاريخ بداية. نوع الطرف يُحفظ مع فترة الكشف ويُمرر عند تطبيق/مسح الفترة وعند الطباعة والمشاركة. أُصلح كذلك اتجاه الرصيد: العميل الموجب يعني مستحقاً من العميل، والمورد الموجب يعني مستحقاً للمورد؛ بطاقات «مستحق من الطرف/مستحق للطرف» أصبحت مبنية على الرصيد الختامي للفترة، لا مجموع الحركات الخام. أُضيف اختبار عقد لهذا السلوك.
- **AC-47 — IMPLEMENTED / UNVERIFIED جزئياً:** وُسّع `private.manager_import_sales_invoice_editable` ليطابق فحوص `update_manager_import_sales_invoice_internal`: نوع/مصدر القيد الحالي، تاريخ القيد، عدم وجود عكس للقيد الحالي، وجود عكس صحيح مرتبط بقيد Manager.io عند كون القيد الحالي من نوع invoice بعد تعديل سابق، توازن المدين والدائن، والحسابات المسموح بها، إضافة إلى حواجز المرتجعات والأسطر التابعة. اختبار SQL الحالي يثبت بقاء الفاتورة القابلة للتعديل بعد عكس صحيح، ويرفض عرضها/تعديلها عند اختلال توازن القيد. لم تُشغّل اختبارات SQL بعد.
- بعد تغييرات `app.js` الأخيرة، النسخ المتطابقة أصبحت `app.js?v=1847` في HTML وService Worker، و`factory-v541` في Service Worker واختبارات العقود.
- **آخر SHA للكود قبل تحديث هذا السجل:** `051368f833bbb0b4b0c89a48b3d021c3f7664996`.
- **مقارنة Preview:** `preview...work/full-user-requirements-20261203` = 647 ahead / 0 behind، و71 ملفاً متغيراً، +3541/-703 سطراً. عدد commits يتضمن التاريخ المشترك ولا يساوي عدد التغييرات الفعلية.
- **مقارنة Main:** `main...work` = 987 ahead / 2 behind؛ رأس main `06115ec18b7aa3cedac49e349a32fa2bc6a0c326`، وmerge-base `f911110598b0e1d035a5da4189599db3ebb250e2`. لا بد من إدخال آخر main في مسار Preview قبل النشر؛ لا يتم تجاهل هذا الشرط.
- آخر CI مرصود على رأس main فشل: 796 نجاحاً و8 إخفاقات، وكانت الإخفاقات من اختبارات إصدارات الأصول/الثيم على نسخة أقدم. فرع العمل يتضمن تحديثات الاختبارات والأصول والثيم والقواعد التي تعالج هذه الفجوات، لكن لا يوجد CI جديد يثبت ذلك على SHA الحالي.
- **الحالة التشغيلية:** لا اختبارات نهائية على SHA الحالي، لا Build/CI ناجح حديث، لا PR تسليم مفتوح، لا دمج أو نشر جديد. PR #70 مغلق ورأسه قديم؛ سيُنشأ PR تسليم جديد بعد المراجعة ومزامنة main.
- ما زال AC-43 يحتاج قياس أداء فعلي قبل/بعد، وAC-50 يحتاج جلسة متصفح مصرحاً بها للشاشات الداخلية والطباعة والثيمات والمقاسات؛ لم تُعلن هذه الأمور مختبرة.


## تحديث متابعة التنفيذ — 4 ديسمبر 2026 (إغلاق مراجعة كشف الحساب وحارس اليومية)

- **AC-24 — IMPLEMENTED / UNVERIFIED:** نوع الطرف `customer/supplier` يمر من `partyView` إلى كشف الحساب دون تفسيره كتاريخ، ويُحفظ مع فترة الكشف ويُمرر للطباعة والمشاركة. بطاقات المستحقات تعتمد الآن على الرصيد الختامي للفترة؛ اتجاه المورد والعميل مختلف دلالياً: موجب العميل مستحق من العميل، وموجب المورد مستحق للمورد. تم توحيد تسمية الرصيد الافتتاحي/الختامي في الشاشة والطباعة.
- **AC-47 — IMPLEMENTED / UNVERIFIED جزئياً:** حارس Bootstrap صار يطابق فحوص RPC الخاصة بحالة القيد الأصلي أو قيد الفاتورة بعد تعديل سابق، وصحة قيد العكس، وتاريخ القيد، وعدم عكس القيد الحالي، وتوازن المدين/الدائن، والحسابات المسموح بها، والمرتجعات والأسطر التابعة. اختبار SQL يثبت أن الحالة الصحيحة بعد تعديل سابق تظل قابلة للتعديل، بينما القيد غير المتوازن لا يظهر كقابل للتعديل ويرفضه RPC. لم تُشغّل الاختبارات بعد.
- تحديث نسخ الأصول بعد تعديل `app.js`: `app.js?v=1847` في HTML وService Worker، و`factory-v541` في Service Worker واختبارات النسخ.
- **آخر تغيير وظيفي مسجل:** `dafc4bdaeda6cb0ab6bef30230b61075557e6fff`. مقارنة Preview الحالية: 649 ahead / 0 behind، و71 ملفاً متغيراً (+3570/-703). مقارنة main: 989 ahead / 2 behind؛ رأس main `06115ec18b7aa3cedac49e349a32fa2bc6a0c326` وmerge-base `f911110598b0e1d035a5da4189599db3ebb250e2`.
- **التحقق:** لم تُشغّل اختبارات Python/JS/SQL/Build أو CI على الرأس الحالي. CI الوحيد المرصود هو فشل رأس main القديم (796 نجاحاً و8 إخفاقات في اختبارات إصدارات الأصول/الثيم)؛ تغييرات العمل الحالية تعالج تلك الاختبارات لكن لم تُثبت بعد. لا دمج ولا نشر. Preview Worker ما زال على نشر 3 ديسمبر القديم.
- قبل فتح PR التسليم يجب إدخال commits main المتأخرة إلى فرع التكامل، ثم تشغيل CI على النسخة المدمجة، ومراجعة diff كامل، وبعد نجاحه الدمج إلى Preview فقط.


## تحديث متابعة التنفيذ — مزامنة ancestry مع main

- أُنشئ PR #71 من `main` إلى فرع التكامل `work/full-user-requirements-20261203` لمعالجة شرط ancestry قبل النشر. ظهرت تعارضات add/add في ملفي الاختبارات اللذين أُنشئا بصورة مستقلة بعد merge-base.
- حُلّت المزامنة بإنشاء merge commit موثق `8bc371ae9c7ec6f224af21c0997e978969942891` بشجرتي الكود الحالية دون تغيير محتوى الملفات، وبالأبوين: رأس work السابق `e24b9ce78d4f202a7e3184380fa2563e12aa423a` ورأس main `06115ec18b7aa3cedac49e349a32fa2bc6a0c326`. تم تحديث ref باستخدام fast-forward مع expected SHA؛ لا force-push.
- PR #71 أصبح مغلقاً كـMerged إلى فرع work فقط؛ لم يتم الدمج إلى main أو Production.
- التحقق من الرسم البياني بعد المزامنة: `main...work` = 991 ahead / 0 behind، و`preview...work` = 653 ahead / 0 behind، و71 ملفاً متغيراً مقابل Preview. أصبح main وPreview كلاهما ضمن ancestry لفرع التكامل.
- لم يُشغّل CI بعد هذا الدمج على work؛ PR التسليم إلى Preview سيشغّل التحقق على النسخة النهائية. لا نشر حتى نجاح CI ومراجعة diff.


## تحقق مستقل من هوية Supabase قبل النشر — 4 ديسمبر 2026

- تمت مراجعة حساب Supabase المرتبط ببريد MSFactory `mahmoud.mongi86@outlook.com` (رابط Outlook). المشروع النشط المسمى **MSFactory** هو `wgdldjvmjrvpzqivauii` في `eu-west-1` وحالته `ACTIVE_HEALTHY`.
- مشروع الاختبار المنفصل في الحساب نفسه هو **MSFactory-Testing** بالمرجع `lwdoxnetioqtgmkloygp`.
- إعدادا `legacy/api-config.js` و`legacy/api-config.production.js` يشيران إلى `https://wgdldjvmjrvpzqivauii.supabase.co` ويستخدمان نفس المفتاح العام `sb_publishable` النشط الذي أعاده مشروع MSFactory؛ لا يوجد مفتاح `service_role` أو `sb_secret` في إعدادات المتصفح.
- يوجد مشروع باسم `ms-factory` بالمرجع `amtorqmzctshfzaoiovz` في حساب Supabase Primary مختلف؛ لم يُستخدم ولم يُخلط مع مشروع MSFactory المرتبط بحساب Outlook.
- سجل Production الحالي في مشروع MSFactory ينتهي عند migration `20261203060000` (111 migration). migration `20261204000000` الجديدة لم تُطبّق بعد؛ ستُطبّق فقط عبر مسار Preview بعد نجاح CI.

## تحديث التحقق والتسليم — 8 ديسمبر 2026

- الرأس الذي اجتاز التحقق الآلي: 6b6811282b987cccc249459096d06db9690c222c.
- CI run 48079061665: SUCCESS على الرأس نفسه. اجتازت Build وWorker configuration وJavaScript modules وWrite Bridge reconciliation وDeno typecheck وLint وPII guard وUnified UI contracts وProduction read-only API contract واختبارات Supabase migration/RLS وإعادة تشغيل تاريخ Production المستعاد مع الترحيلات اللاحقة.
- Regression: 988 اختباراً ناجحاً، 0 إخفاق، Coverage ‏88.39% (الحد الأدنى 80%).
- Manager source decoder run 48079061610: SUCCESS على الرأس نفسه.
- أثناء المراجعة النهائية للـMigration 20261204000000 اكتُشف أن مرتجع المشتريات كان يحسب متوسط التكلفة ويستهلك/يحدّث طبقات مخزون من جميع المخازن، رغم ارتباط حركة المرتجع بمخزن محدد. تم إصلاح استعلام التوفر ومتوسط التكلفة واختيار طبقات FIFO وتحديث تكلفة الطبقات لتكون جميعها مقيدة بالمخزن المصدر.
- أضيف اختبار SQL تكاملي على PostgreSQL مؤقت يضع طبقات للصنف نفسه ومتغيره في مخزنين بتكاليف مختلفة، ثم ينشئ مرتجع شراء بنظام weighted average؛ نجح الاختبار وتأكد أن الاستهلاك والتكلفة وتحديث الطبقات محصورة في مخزن الفاتورة وأن المخزن الآخر لم يتغير.
- تم استكمال تصحيح اختبارات عقود الواجهة الستة، وضُبط حجم CSS الأولي إلى 296,919 بايت من حد 300,000 مع الإبقاء على مسافات CSS عند اختصار التعليقات الطويلة حتى لا تتغير حدود الرموز.
- تم التحقق من أن Migration الرصيد الافتتاحي وسعر الجملة يحفظهما RPC إنشاء الصنف ذرياً مع حركة المخزون والقيد، وأن اختبارها موجود. تحميل الهالك على أمر إنتاج لا يُرسل كعملية ناجحة غير مدعومة؛ مسار الحفظ يرفضه برسالة صريحة ويستعيد الحالة المحلية بدلاً من إظهار نجاح زائف.
- PR #72 مفتوح ويستهدف فرع preview، ورأسه هو SHA أعلاه؛ GitHub يؤكد أنه قابل للدمج. لم يحدث دمج أو نشر حتى كتابة هذا التحديث.
- Production: لم تُطبق Migration على قاعدة Production ولم تُكتب بيانات اختبار عليها. كل اختبارات SQL/RLS وإعادة التشغيل تمت على PostgreSQL مؤقت معزول؛ اختبار Production كان قراءة فقط.
- ما زال غير متحقق بصرياً/تشغيلياً: فحص الشاشات الداخلية يتطلب جلسة مصادقة وصلاحية متصفح للنطاق؛ محاولة قراءة المتصفح المتصل حالياً فشلت لأن Browser runtime غير متاح. لذلك تبقى معاينة Desktop/Tablet/Mobile وLight/Dark والطباعة الفعلية متعددة الصفحات غير متحققة. قياسات CPU/Network قبل/بعد (AC-43/G3/G5) غير متاحة، ولا يجوز اعتبار حجم ملفات المصدر بديلاً عنها.
- الخطوة التالية: مراجعة بوابة التسليم على SHA الحالي ثم دمج PR #72 إلى preview فقط، والتحقق من نشر Worker Preview وSmoke Tests للقراءة فقط. لا ترقية إلى main ولا نشر Production Worker ضمن هذه المهمة. بعد النشر، تظل مراجعة الشاشات الداخلية والطباعة والأداء معلقة إلى أن تتاح جلسة متصفح مصادق عليها.
