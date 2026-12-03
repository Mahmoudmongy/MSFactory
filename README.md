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

يوجد مساران دائمَان للنشر، بالإضافة إلى معاينات مؤقتة معزولة للفروع وPull Requests:

1. **Preview الرئيسي:** Push إلى `preview` ← CI ناجح على SHA نفسه ← GitHub Actions `deploy-preview.yml` ← Migrations المعتمدة ثم Worker `msfactory-static-preview` ← Supabase Production (`wgdldjvmjrvpzqivauii`).
2. **Branch / PR Preview:** نجاح اختبارات CI لفرع أو Pull Request داخلي ← `wrangler preview` ← بيئة Preview مستقلة تحت Worker `msfactory-static-preview`. لا تشغّل هذه المعاينات Migrations ولا تستبدل Preview الرئيسي.
3. **Production:** فرع `main` فقط بعد نجاح CI ← GitHub Actions `deploy-production.yml` ← Worker `msfactory` ← Supabase Production نفسها (`wgdldjvmjrvpzqivauii`).

المعاينة والإنتاج واجهتان منفصلتان لكنهما تقرآن وتكتبان في قاعدة البيانات الحية نفسها؛ جميع الكتابات والحذوفات من المعاينة تؤثر على Production وتخضع إلى RLS وصلاحيات المستخدم.

لا يوجد نشر يدوي أو نشر من فروع أخرى إلى Production، ولا توجد Workers دائمة إضافية. معاينات الفروع وPull Requests تستخدم Worker Preview نفسه مع بيئة مستقلة لكل فرع/PR. رغم عزل بيئة Worker، تظل واجهة التطبيق متصلة بقاعدة Supabase Production المشتركة؛ لذلك قد تؤثر الكتابات المصرح بها عبر RLS على بيانات Production. لا تُنفذ كتابات استكشافية أو حذفاً تجريبياً، ولا تُطبق Migrations من معاينات الفروع.

## ملاحظة حول المكونات القديمة

مجلدا `app/` و`alembic/` يحتفظان بمصدر FastAPI القديم لاختبارات Python ومراجع الترحيل فقط، ولا يدخلان في نشر Workers. أزيلت ملفات تشغيل الحاويات وبيانات Demo القديمة بعد التحقق من عدم استخدامها في مسار الإنتاج.
