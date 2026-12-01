# MSFactory

نظام إدارة ومحاسبة للمصانع، يعمل كتطبيق ويب تقدمي عربي RTL.

## الحالة الحالية

- التطبيق النشط: Supabase-backed PWA داخل `legacy/`.
- الاستضافة: Cloudflare Workers Static Assets.
- قاعدة البيانات والمصادقة: Supabase PostgreSQL/Auth مع RLS.
- بيئة الاختبار: `lwdoxnetioqtgmkloygp`.
- بيئة الإنتاج: `wgdldjvmjrvpzqivauii`.
- رابط الإنتاج: https://msfactory.mahmoud-mongi86.workers.dev/app/

## ابدأ من هنا

1. [دليل الحالة والبنية الحالية](docs/PROJECT_GUIDE_AR.md)
2. [قواعد التطوير الإلزامية](AGENTS.md)
3. [تدقيق الأداء واستهلاك الإنترنت](docs/PERFORMANCE-AND-CLEANUP-2026-12-01.md)
4. [أرشيف بيانات Manager.io](docs/manager-source-archive.md)
5. [إعداد Cloudflare الحالي](cloudflare/README.md)

## البناء والتحقق

```bash
npm ci
npm run build
pytest -q
```

CI يشغّل أيضاً اختبارات JavaScript وDeno، وفحوص PostgreSQL/RLS، وبناء Wrangler. لا تشغّل الاختبارات على قاعدة Production.

## البيئات

- Preview: `MSFACTORY_ENV=preview` ويستخدم `legacy/api-config.js` وWorker `msfactory-static-preview`.
- Production: `MSFACTORY_ENV=production` ويستخدم `legacy/api-config.production.js` وWorker `msfactory`.

لا ترفع إعداد Preview إلى Production. استخدم GitHub Actions المعتمدة للنشر.

## ملاحظة حول المكونات القديمة

مجلدا `app/` و`alembic/` يحتفظان بمصدر FastAPI القديم لاختبارات Python ومراجع الترحيل فقط، ولا يدخلان في نشر Workers. أزيلت ملفات تشغيل الحاويات وبيانات Demo القديمة بعد التحقق من عدم استخدامها في مسار الإنتاج.
