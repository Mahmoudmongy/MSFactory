# الحالة الحالية لمشروع MSFactory

**آخر تحديث:** 1 ديسمبر 2026  
**المستودع:** Mahmoudmongy/MSFactory  
**الفرع المعتمد:** main  
**آخر Main عند إعداد هذا الدليل:** 51fcec8e4131614400c6e197db9d5f0008463d88

## 1. هوية المشروع ومصادر الحقيقة

- Main هو مصدر الحقيقة الوحيد للكود المعتمد.
- التطبيق المنشور هو PWA عربية RTL داخل legacy/، ويُبنى إلى dist/app.
- قاعدة البيانات والمصادقة في Supabase؛ ملفات بيانات الشركة لا تُحفظ في المتصفح كقاعدة تشغيل.
- الاستضافة الحالية Cloudflare Workers Static Assets، وليست FastAPI Container.
- رابط التطبيق: https://msfactory.mahmoud-mongi86.workers.dev/app/

## 2. البيئات

| البيئة | Supabase Project Ref | إعداد البناء | Worker |
|---|---|---|---|
| Preview / Testing | lwdoxnetioqtgmkloygp | legacy/api-config.js وMSFACTORY_ENV=preview | msfactory-static-preview |
| Production | wgdldjvmjrvpzqivauii | legacy/api-config.production.js وMSFACTORY_ENV=production | msfactory |

لا تنشر حزمة Preview إلى Production. Workflow الإنتاج يتحقق من أن البناء يستخدم Project Ref الإنتاج، ويتحقق من حساب Cloudflare، ويعمل تلقائياً بعد نجاح CI على Main. النشر اليدوي له مسار منفصل محمي بتأكيد صريح.

## 3. مسار البناء والتشغيل

1. npm run build ينشئ dist ويضع واجهة PWA في dist/app.
2. سكربت البناء يختار api-config.js أو api-config.production.js حسب MSFACTORY_ENV.
3. ملفات HTML داخل dist/app تشير إلى إعداد الاتصال الموجود في جذر dist.
4. Cloudflare Wrangler ينشر dist كـ Static Assets باستخدام cloudflare/wrangler.production.jsonc للإنتاج.
5. نقطة دخول التطبيق بعد المصادقة هي legacy/index.html.

أوامر CI الأساسية:
- npm ci
- npm run build
- npm ci --prefix cloudflare
- فحوص Wrangler وJavaScript وDeno وPostgreSQL/RLS
- pytest مع تغطية لا تقل عن 80%

## 4. بنية الملفات الفعلية

- legacy/index.html وlegacy/auth.html وlegacy/change-password.html: صفحات التطبيق.
- legacy/js/app.js: runtime وحالة التطبيق وواجهات التوافق القديمة.
- legacy/js/ui/: وحدات الواجهة والقائمة والشاشات.
- legacy/js/supabase.js: المصادقة وقراءة البيانات وعمليات Supabase.
- legacy/js/read-bridge.js: تحويل بيانات قاعدة البيانات إلى نموذج الحالة الذي تستخدمه الشاشات.
- legacy/js/write-bridge.js وwrite-bridge-queue.mjs: حفظ البيانات وتسلسل الكتابات داخل الذاكرة.
- legacy/sw.js: تخزين ملفات التطبيق الثابتة للفتح السريع والعمل دون اتصال؛ لا يخزن استجابات API أو بيانات Supabase.
- legacy/vendor/supabase-js.mjs: نسخة Supabase JS المجمعة محلياً والمستخدمة من المتصفح.
- supabase/migrations/: سجل تغييرات قاعدة البيانات؛ لا تحذف أو تعِد ترتيب migrations التاريخية.
- supabase/functions/: وظائف Supabase Edge.
- cloudflare/: إعدادات Workers Static Assets.
- scripts/ وtests/: البناء والتحقق والاختبارات.
- app/ وalembic/: مصدر FastAPI القديم ما زال مستخدماً في اختبارات Python ومراجع الترحيل، لكنه ليس مسار نشر Workers الحالي.
- أزيلت آثار التشغيل بالحاويات غير المستخدمة (Dockerfile و.dockerignore وrender.yaml وscripts/start.sh وscripts/seed_demo.py وapp/seed.py وcloudflare/worker.js) بعد تحديث اختبارات الحراسة والتوثيق.

## 5. استيراد Manager.io

PR #38 مدمج في Main. يحفظ الأرشيف المنظم داخل PostgreSQL في:
- manager_import_source_objects
- manager_import_source_changes
- manager_import_source_object_versions

الملف الأصلي يبقى في Storage الخاص دون تغيير. تتوفر شاشة بحث وتعديل وسجل إصدارات، وربط آمن للأصناف وجهات الاتصال والحسابات، مع تطبيق صريح على السجلات الرئيسية المرتبطة. لا يغير الأرشيف القيود أو الفواتير أو الدفعات أو حركات المخزون أو أوامر الإنتاج.

ملف المصدر الموثق: 9,760,768 بايت، SHA-256:
8fdf074ce35bc29de91810f54479b98f01f89367d068afb2413295d16a4230cb

جرد SQLite: 1,315 Objects، و3,147 Changes، و24 Images. تحقق Supabase Production من وجود 1,315 كائناً و3,147 تغييراً و1,315 إصداراً، وجميع الكائنات والتغييرات بحالة decoded. جميع الكائنات حالياً mapping_status=unreviewed حتى تتم مراجعتها وربط ما يطابق السجلات الرئيسية. بقي تحديث أعلام semantic_decode في metadata بعد إصلاح Workflow خطوة تشغيلية تالية. الصور تظل داخل الملف الأصلي الخاص في Storage.

## 6. الأداء واستهلاك الإنترنت

- تحميل البداية يستدعي factory_load_bootstrap، وهو حالياً يعيد مجموعات الشركة في استجابة JSON واحدة غير مقسمة إلى صفحات. هذا يقلل عدد الرحلات الشبكية لكنه يزيد زمن قاعدة البيانات وحجم الاستجابة ومعالجة JSON مع نمو السجلات.
- لا يجوز إضافة LIMIT عشوائي للفواتير أو القيود أو الحركات؛ قد يفسد ذلك كشوف الحساب والتقارير. الحل الصحيح هو فصل بيانات لوحة البداية عن تفاصيل الشاشات مع استعلامات صفحات مستقلة، مع إبقاء الحسابات المجمعة على كامل البيانات.
- توقيع صور مستندات الموظفين أصبح مجمعاً في طلب Storage واحد مع إزالة المسارات المكررة بدلاً من طلب لكل موظف.
- localStorage لا يحتفظ ببيانات التشغيل أو طوابير مزامنة؛ المفتاح mgr6pref فقط لتفضيلات واجهة معزولة حسب الحساب. بعد التحقق من الحساب، تُحذف مرة واحدة مفاتيح مساحة العمل القديمة mgr6 وطوابيرها ونسخ cloud/backup ومفتاح branding القديم. شاشة الدخول والتمهيد لا تقرآن بيانات العلامة التجارية القديمة.
- Service Worker يخزن ملفات التطبيق الثابتة فقط. لا يخزن بيانات المصادقة أو استجابات Supabase.
- الحفظ الناجح لا يعيد تحميل bootstrap الكامل؛ إعادة المصالحة الكاملة تحدث عند فشل الكتابة فقط.
- إعادة فتح التطبيق دون اتصال غير مدعومة حالياً: auth-bootstrap يشترط الاتصال للتحقق من الجلسة والعضوية. لا توجد لقطة IndexedDB معتمدة للقراءة فقط، ولا توجد طوابير كتابة offline.
- أحجام ملفات المصدر في آخر جرد: 942,662 بايت JavaScript و290,741 بايت CSS. أكبر ملف هو app.js بحجم 462,145 بايت. هذه ليست أحجام النقل المضغوطة.
- index.html يحمّل 32 script عند فتح الصفحة، لذلك التحميل الكسول لوحدات الشاشات هو التحسين التالي الأهم بعد ضغط bootstrap. لم يُنفذ بعد لعدم وجود اختبار مرئي شامل يثبت عدم كسر تسجيل الشاشات.
- أول تحميل بعد تحديث نسخة التطبيق يحتاج تنزيل الأصول الثابتة؛ بعد ذلك يعيد Service Worker استخدام Cache API للأصول المخزنة. الكاش يقلل النقل المتكرر لكنه لا يقلل تنزيل أول مرة.
- لا يوجد حالياً قياس موثق حديث من Lighthouse أو CPU/Network trace على جهاز فعلي. يجب عدم وصف الأداء على أنه تم قياسه على الهاتف أو الكمبيوتر حتى يتوفر هذا الدليل.

## 7. الملفات القديمة وسياسة التنظيف

- README وأدلة النشر القديمة التي تصف FastAPI Containers تم استبدالها بإحالات إلى هذا الدليل.
- app/ وalembic/ ما زالا مستخدمين في اختبارات Python ومراجع الترحيل. آثار Docker/Container entrypoint القديمة أزيلت بعد استبدال اختبارها بحارس يثبت غيابها.
- ملفات migrations وmigration-recovery وmigration-legacy أدلة تاريخية للترحيل ومطابقة قواعد البيانات؛ لا تحذفها لمجرد أنها لا تُنفذ عند بناء الواجهة.
- لا توجد في Main عند SHA أعلاه ملفات preview-ui أو preview.html أو ملفات مؤقتة/نسخ احتياطية واضحة من أنماط .bak/.old/.tmp/.pyc.
- جرد Main عند SHA أعلاه: 540 ملفاً متتبعاً، منها 64 ملفاً تحت legacy/. لم ينتج الفحص الآلي وحده قائمة ملفات آمنة للحذف؛ لذلك لم تُحذف ملفات دون إثبات عدم وجود مراجع أو استخدام في الاختبارات.

## 8. الوثائق التاريخية

الملفات ذات التواريخ القديمة مثل تقارير المراجعة والمصالحة وخطط التنظيف محفوظة كسجل تدقيق. لا تمثل حالة Main أو Production الحالية، ولا تُنفذ تعليماتها دون مقارنة مع هذا الدليل وAGENTS.md. تم استبدال تعليمات النشر القديمة في README وDEPLOY-AR وDEPLOY-CLOUDFLARE-AR وBUILD_AND_PREVIEW_AR بالمسار الحالي.

## 9. قواعد التطوير والتسليم

اقرأ AGENTS.md كاملاً قبل أي تغيير. ابدأ دائماً من أحدث main، واعمل في فرع وPR، وافحص كل الملفات والاعتماديات. لا تغير الواجهة دون طلب. لا تحذف migrations أو ملفات مرجعية دون إثبات. نفذ الاختبارات وBuild على SHA الحالي، ثم ادمج وانشر بعد نجاح الفحوص، وتحقق من النشر فعلياً.
