# واجهة Production للقراءة فقط — MSFactory Preview

## الغرض
تمكين فرع المعاينة من عرض بيانات الشركة الفعلية من Production دون توصيل مسار الحفظ في التطبيق بقاعدة Production.

## المسار
1. تظل جلسة Preview الأساسية متصلة بمشروع Test.
2. يسجل المستخدم الدخول إلى Production من الإعدادات باسم المستخدم وكلمة المرور؛ يُستخدم endpoint تسجيل الدخول الموجود في Production لإصدار جلسة Auth.
3. تحفظ جلسة Production في Supabase client منفصل بمفتاح تخزين مستقل. لا تُحفظ كلمة المرور.
4. يرسل المتصفح JWT الخاص بمستخدم Production إلى:
   `/functions/v1/msfactory-readonly-bootstrap`
5. تتحقق بوابة Supabase من JWT (`verify_jwt=true`). تتحقق الدالة أيضًا من المستخدم والعضوية النشطة باستخدام Supabase client يحمل JWT نفسه.
6. تقرأ الدالة البيانات من خلال `factory_load_bootstrap` أو موارد GET محددة. الدالة SQL الأساسية `STABLE` و`SECURITY INVOKER`؛ لذلك تستمر RLS في فرض نطاق العضوية.

## حدود الأمان
- لا يوجد `service_role` في الدالة أو كود المتصفح.
- لا تقبل الدالة إلا GET وOPTIONS؛ كل الموارد محددة بقائمة سماح داخل الدالة.
- لا توجد عمليات INSERT أو UPDATE أو DELETE أو RPCs للكتابة. كما يمنع عميل Preview الأساسي RPC وStorage uploads وEdge Function invokes وapiJson writes أثناء وضع القراءة فقط.
- تقارير القراءة تستخدم RPCs ثبت أنها `STABLE` و`SECURITY INVOKER` في Production وقت التنفيذ.
- كل استدعاء يحتاج JWT صالحًا من Production وعضوية نشطة للشركة. الشركة المطلوبة، إن أرسلت، يجب أن تكون ضمن عضويات المستخدم.
- التطبيق يفعّل وضع القراءة فقط: يمنع صلاحيات edit/delete، ويرفض أي طلب كتابة من `apiJson`، ولا يحوّل طلبات القراءة إلى مشروع Test عند الاتصال بProduction.
- قطع الاتصال يمسح جلسة Production المنفصلة ويعيد مصدر البيانات إلى Test. عميل Preview الأساسي يظل على Test للمصادقة الافتراضية ولا يتصل بقاعدة Production مباشرة.

## الموارد
- `bootstrap`
- `inventory/units`
- `inventory/groups`
- `inventory/damage-events`
- `employee-profiles`
- `reports/trial-balance`
- `reports/profit-loss`
- `reports/balance-sheet`
- `reports/stock-valuation`

## التحقق المطلوب
- اختبار رفض الطلب دون JWT أو بجلسة من مشروع آخر.
- اختبار قبول حساب Production نشط وعضو في الشركة.
- مقارنة أعداد وسجلات أساسية مع Main/Production.
- اختبار GET فقط ورفض POST/PATCH/DELETE.
- التحقق من عدم وجود أي mutation في سجلات قاعدة Production أثناء استخدام Preview.
- مراجعة واجهة Preview على Desktop وMobile بعد الاتصال.

## الحالة
الدالة منشورة على Production بالإصدار 2 والحالة ACTIVE مع verify_jwt=true، ولم تُجر أي كتابة أو migration على قاعدة البيانات. اختبار القراءة المصادق عليه يحتاج جلسة المستخدم الفعلية؛ لا تُسجل كلمة المرور في المحادثة أو التوثيق.
