# البناء والمعاينة والنشر — MSFactory

**المرجع الحالي:** [دليل الحالة والبنية](PROJECT_GUIDE_AR.md)، [دليل Cloudflare](../cloudflare/README.md)، و[AGENTS.md](../AGENTS.md).

## مسار البناء الحالي

- المصدر الفعلي للواجهة: `legacy/`.
- ناتج البناء: `dist/app/` عبر `npm run build` (يستدعي `scripts/build_static.sh`).
- لا تعدّل `dist/` يدوياً.
- مجلد `app/` ليس ناتج بناء الواجهة؛ هو تطبيق FastAPI تاريخي ما زال مستخدماً في اختبارات Python ومراجع الترحيل، وليس مسار نشر Workers الحالي.

## فصل واجهتي النشر ومشاركة قاعدة البيانات

| البيئة | Supabase | إعداد البناء | Worker |
|---|---|---|---|
| Preview | `wgdldjvmjrvpzqivauii` | `MSFACTORY_ENV=preview` | `msfactory-static-preview` |
| Production | `wgdldjvmjrvpzqivauii` | `MSFACTORY_ENV=production` | `msfactory` |

- Preview: `legacy/api-config.js` و`cloudflare/wrangler.jsonc`.
- Production: `legacy/api-config.production.js` و`cloudflare/wrangler.production.jsonc`.
- الملفان يستخدمان مشروع Supabase Production نفسه ومفتاح Publishable العام نفسه؛ اختلافهما خاص بمسار البناء وليس بقاعدة البيانات.
- لا تستخدم proxy `/supabase` القديم أو خطوات `.openhands/preview/build.sh` لمسار النشر الحالي.

## المعاينة

المعاينة المنشورة هي Worker مستقل بواجهة منفصلة، لكنه متصل مباشرة بقاعدة Supabase Production نفسها مثل التطبيق الرئيسي:
https://msfactory-static-preview.mahmoud-mongi86.workers.dev/app/

يؤدي Push إلى الفرع `preview` إلى تشغيل CI في `.github/workflows/ci.yml`. لا يبدأ `.github/workflows/deploy-preview.yml` إلا بعد نجاح CI على نفس SHA؛ ويتحقق من أن `preview` ما زال عند SHA المختبَر وأنه يحتوي أحدث Main. ينفذ Workflow البناء والتحقق من إعداد Supabase وحساب Cloudflare أولاً، ثم يطبق Migrations على Production، وبعدها ينشر Worker المعاينة. لا تنشر فروع الميزات أو PRs إلى Workers منفصلة.

فرع `preview` هو فرع التكامل الوحيد للمعاينة: تُدمج إليه التغييرات المراد اختبارها، ويجب أن يحتوي أحدث `main` قبل النشر. بعد اكتمال الاختبار، تُرقّى النسخة المختبرة إلى `main` عبر Pull Request. لا تنشر فروع الميزات أو Pull Requests مباشرةً إلى Workers.

## الإنتاج

رابط الإنتاج:
https://msfactory.mahmoud-mongi86.workers.dev/app/

يتم النشر حصرياً عبر GitHub Actions في `.github/workflows/deploy-production.yml` بعد نجاح CI الناتج عن Push إلى `main`، مع فحوص SHA الحالي وحساب Cloudflare وProject Ref. لا يوجد تشغيل يدوي أو نشر من فرع آخر إلى Production.

## الكاش وPWA

عند تعديل أصول الواجهة:
1. حدّث query version للأصل إذا كان مستخدماً في HTML.
2. ارفع `factory-vNNN` في `legacy/sw.js` حتى لا يستمر المتصفح في استخدام Cache قديم.
3. اختبر تحديث Service Worker بعد النشر على متصفح فعلي.

## الاختبارات

CI يشغّل بناء Workers، اختبارات JavaScript وDeno، فحوص SQL/RLS، واختبارات Python مع قاعدة PostgreSQL مؤقتة. لا تستخدم Production لتشغيل الاختبارات.

للتفاصيل الدقيقة وأوامر التحقق، راجع [دليل الحالة الحالي](PROJECT_GUIDE_AR.md) و[دليل Cloudflare](../cloudflare/README.md).
