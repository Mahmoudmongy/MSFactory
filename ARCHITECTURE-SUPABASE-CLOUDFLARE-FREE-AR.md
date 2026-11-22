# إعادة الهيكلة المعتمدة — Supabase Auth + Cloudflare Workers Static Assets

## الهدف

تشغيل MSFactory بأقل تكلفة ممكنة، مع:
- المصدر الوحيد للكود والتعديلات: GitHub.
- قاعدة البيانات وتسجيل الدخول: Supabase.
- استضافة الواجهة: Cloudflare Workers Static Assets.
- الحفاظ على واجهة MSFactory العربية RTL وسلوكها الحالي قدر الإمكان، مع إزالة الاعتماد التشغيلي على خادم Python دائم.

## البنية المستهدفة

```
المتصفح / PWA
   |
   | ملفات الواجهة الثابتة
   v
Cloudflare Workers Static Assets
   |
   | supabase-js عبر HTTPS
   v
Supabase Auth
   |
   | JWT المستخدم + publishable key
   v
Supabase Postgres + PostgREST
   |
   +-- RLS: عزل بيانات كل شركة وصلاحيات المستخدمين
   +-- SQL functions/RPC: العمليات المحاسبية والمخزنية الذرّية
   +-- Storage: مستندات الموظفين الخاصة عند الحاجة
```

لا يعتمد مسار التشغيل المستهدف على FastAPI أو Cloudflare Containers أو Durable Objects أو Redis أو Hyperdrive. تُخدم ملفات الواجهة من Workers Static Assets، وتتصل الواجهة مباشرة بمشروع Supabase عبر المفتاح العام فقط.

## قواعد التنفيذ والأمان

- نقل مخطط البيانات إلى SQL migrations محفوظة تحت `supabase/migrations/`.
- استبدال FastAPI endpoints باستدعاءات Supabase آمنة أو RPCs.
- العمليات متعددة الجداول (الفواتير، القيود، السندات، المخزون، الإنتاج والعكس) تنفذ داخل PostgreSQL transactions عبر RPC.
- يمنع وضع `service_role` أو مفاتيح إدارية في الواجهة أو ملفات GitHub.
- كل جدول مكشوف عبر API يجب أن يفعّل RLS مع سياسات صريحة.
- لا يُعتمد على إخفاء عناصر الواجهة كوسيلة صلاحيات؛ التحقق يتم في RLS وداخل الدوال.
- يجب أن تكون عمليات الكتابة المالية والمخزنية idempotent وتكتب audit events.
- لا يُزال كود Python القديم قبل إثبات عدم وجود اعتماد تشغيلي عليه واكتمال تكافؤ الوظائف.

## موارد المشروع المعتمدة

- GitHub: `Mahmoudmongy/MSFactory`.
- فرع التنفيذ: `refactor/supabase-auth-cloudflare-free`.
- Pull Request: `#5` مقابل `main`.
- Supabase project: `MSFactory` — ref `wgdldjvmjrvpzqivauii`.
- Cloudflare account المستهدف للنشر: `d6d9e923e57e3b039156162fc231617e`.
- حساب Cloudflare أعلاه هو الحساب الذي أكدته جلسة الاتصال الحالية. لا تستخدم أي Account ID قديم وارد في تقارير سابقة.
- Workers subdomain الذي أعادته واجهة الحساب: `msfactory`. أسماء Workers الموجودة وقت المراجعة: `garment-factory-system` و`ms-factory` و`ms-factory-pr-107-preview`. لم يُنشر MSFactory من هذا الفرع بعد، ولا يُفترض أن أي Worker من هذه القائمة هو النسخة الجديدة دون فحص محتواه.

## إعدادات البناء والنشر

- البناء: `npm run build`.
- ناتج الواجهة: `dist/`.
- إعداد Wrangler: `cloudflare/wrangler.jsonc`.
- نوع النشر: Workers Static Assets، وليس Cloudflare Containers أو Pages Functions.
- يجب أن يستخدم GitHub Actions صلاحية Cloudflare API Token محدودة بالحساب الصحيح، وألا تُحفظ قيمة التوكن داخل المستودع.
- يجب فصل Preview عن Production وعدم استبدال Worker قائم قبل التحقق من اسمه ومحتواه.
- لا تُطبق SQL migrations على Supabase ولا تُنشر نسخة Production إلا بعد اكتمال المراجعة والاختبارات وقبول فحص Preview.

## حالة التحقق المعروفة وقت تحديث هذه الوثيقة

- GitHub Actions على PR head `1b8ff084a8241797df77b30cd488b2577cabea59` نجح: بناء الواجهة، فحص JavaScript، اختبار write queue، فحص Deno، lint، migrations/RLS على PostgreSQL مؤقت، ومجموعة الاختبارات.
- نتيجة المجموعة: 403 اختبار ناجح وتغطية 88.44%.
- مشروع Supabase متاح وحالته `ACTIVE_HEALTHY`، لكن قائمة migrations البعيدة فارغة وجدول public لم يُرجع أي جداول عند المراجعة؛ أي أن اختبارات CI لا تعني أن قاعدة Supabase الحقيقية قد أُنشئت.
- لا يوجد حتى الآن تحقق من تسجيل الدخول الحقيقي أو استعادة كلمة المرور أو صلاحيات الأدوار على Preview.
- لم يُنفذ نشر Cloudflare من هذا الفرع.

## المتبقي قبل اعتبار المشروع جاهزاً

1. إكمال الفجوات الوظيفية المسجلة في `docs/FEATURE-MIGRATION-MATRIX.md` و`FOLLOW-UP-ISSUES.md`، خصوصاً حركات المخزون اليدوية، مجموعات الأصناف والوحدات، تعديل/إيقاف المتغيرات، تقارير SQL، واستيراد Manager.io.
2. حل توافق لوحة Manager.io التاريخية مع المخطط الجديد دون حذف الوظيفة بصمت.
3. إعداد Auth URL/redirect/SMTP على Supabase والتحقق من دورة الدعوات واستعادة كلمة المرور.
4. نشر نسخة Preview على Worker منفصل داخل حساب Cloudflare الصحيح، ثم اختبار Auth/RLS والعمليات من المتصفح.
5. بعد قبول Preview فقط: مراجعة وتطبيق migrations ونشر Production والتحقق من التطبيق.

## قيود السلامة

- لا تُستخدم أي Project IDs أو Account IDs قديمة.
- لا يُنشأ مورد مدفوع أو يُفعّل Workers Paid أو Containers.
- لا تُنشر Production ولا تُدمج PR قبل نجاح Preview والاختبارات المطلوبة.
- لا يُنشأ حساب مدير بكلمة مرور مؤقتة قبل اكتمال Auth/RLS والتحقق من التسجيل والدخول.
