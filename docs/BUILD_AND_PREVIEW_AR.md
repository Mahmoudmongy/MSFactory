# البناء والمعاينة والنشر — MSFactory

**المرجع الحالي:** [دليل الحالة والبنية](PROJECT_GUIDE_AR.md)، [دليل Cloudflare](../cloudflare/README.md)، و[AGENTS.md](../AGENTS.md).

## مسار البناء الحالي

- المصدر الفعلي للواجهة: `legacy/`.
- ناتج البناء: `dist/app/` عبر `npm run build` (يستدعي `scripts/build_static.sh`).
- لا تعدّل `dist/` يدوياً.
- مجلد `app/` ليس ناتج بناء الواجهة؛ هو تطبيق FastAPI تاريخي ما زال مستخدماً في اختبارات Python ومراجع الترحيل، وليس مسار نشر Workers الحالي.

## فصل البيئات

| البيئة | Supabase | إعداد البناء | Worker |
|---|---|---|---|
| Preview | `lwdoxnetioqtgmkloygp` | `MSFACTORY_ENV=preview` | `msfactory-static-preview` |
| Production | `wgdldjvmjrvpzqivauii` | `MSFACTORY_ENV=production` | `msfactory` |

- Preview: `legacy/api-config.js` و`cloudflare/wrangler.jsonc`.
- Production: `legacy/api-config.production.js` و`cloudflare/wrangler.production.jsonc`.
- لا تستخدم proxy `/supabase` القديم أو خطوات `.openhands/preview/build.sh` لمسار النشر الحالي.

## المعاينة

المعاينة المنشورة هي Worker مستقل متصل بقاعدة Testing:
https://msfactory-static-preview.mahmoud-mongi86.workers.dev/app/

يتم النشر عبر GitHub Actions في `.github/workflows/deploy-preview.yml`. لا تنشر حزمة Preview إلى Worker الإنتاج.

## الإنتاج

رابط الإنتاج:
https://msfactory.mahmoud-mongi86.workers.dev/app/

يتم النشر عبر GitHub Actions في `.github/workflows/deploy-production.yml` بعد نجاح CI على Main، مع فحوص حساب Cloudflare وProject Ref. النشر اليدوي يتطلب التأكيد الموجود في Workflow.

## الكاش وPWA

عند تعديل أصول الواجهة:
1. حدّث query version للأصل إذا كان مستخدماً في HTML.
2. ارفع `factory-vNNN` في `legacy/sw.js` حتى لا يستمر المتصفح في استخدام Cache قديم.
3. اختبر تحديث Service Worker بعد النشر على متصفح فعلي.

## الاختبارات

CI يشغّل بناء Workers، اختبارات JavaScript وDeno، فحوص SQL/RLS، واختبارات Python مع قاعدة PostgreSQL مؤقتة. لا تستخدم Production لتشغيل الاختبارات.

للتفاصيل الدقيقة وأوامر التحقق، راجع [دليل الحالة الحالي](PROJECT_GUIDE_AR.md) و[دليل Cloudflare](../cloudflare/README.md).
