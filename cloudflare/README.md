# نشر MSFactory على Cloudflare

## المسار المعتمد

MSFactory يُنشر كتطبيق **Cloudflare Workers Static Assets**. الواجهة النشطة هي Supabase-backed PWA داخل legacy/، ويحوّلها scripts/build_static.sh إلى dist/app. لا يستخدم مسار النشر الحالي FastAPI Containers أو Docker.

## البيئات والموارد

| البيئة | Worker | Wrangler config | Supabase |
|---|---|---|---|
| Preview | msfactory-static-preview | cloudflare/wrangler.jsonc | MSFactory-Testing: lwdoxnetioqtgmkloygp |
| Production | msfactory | cloudflare/wrangler.production.jsonc | MSFactory: wgdldjvmjrvpzqivauii |

حساب Cloudflare المعتمد للمشروع: b104119c82a95a362525a2c1467cf7e0. Workflow الإنتاج يطابق الحساب الذي يعيده wrangler whoami مع متغير المستودع MSFACTORY_CLOUDFLARE_ACCOUNT_ID، ويوقف النشر عند عدم التطابق.

## البناء

من جذر المستودع:
1. npm ci
2. npm run build
3. npm ci --prefix cloudflare

- Preview يستخدم MSFACTORY_ENV=preview ويختار legacy/api-config.js.
- Production يستخدم MSFACTORY_ENV=production ويختار legacy/api-config.production.js.
- scripts/build_static.sh يمنع إعدادات غير preview أو production، ولا يسمح بإدراج إعدادات الاتصال داخل dist/app.

## النشر

- CI يعمل على Pull Requests وpush إلى Main.
- بعد نجاح CI على push إلى Main، يقوم Workflow Deploy MSFactory Production بفحوص freshness وProject Ref وحساب Cloudflare ثم ينشر Worker msfactory.
- النشر اليدوي متاح عبر workflow_dispatch ويتطلب تأكيد YES.
- Preview له Workflow منفصل ويستخدم Worker msfactory-static-preview.
- لا تتجاوز فحوص CI أو مطابقة الحساب أو فصل Supabase بين Preview وProduction.

## التحقق بعد النشر

لا يكفي نجاح Wrangler. تحقق من:
1. أحدث Deployment في Cloudflare Worker msfactory، ورقم Version وتوزيع الزيارات.
2. أن dist/api-config.js يشير إلى Supabase Production.
3. فتح /app/ والتحقق من تسجيل الدخول وتحميل بيانات الشركة.
4. فحص Console وNetwork وعدم وجود أخطاء JavaScript أو 401/403 غير متوقعة.
5. اختبار القراءة والكتابة المسموح بها وحفظ سجل التدقيق.
6. اختبار PWA بعد تحديث Service Worker على Desktop وMobile.

## مراجع

- [دليل الحالة الحالية](../docs/PROJECT_GUIDE_AR.md)
- [تقرير الأداء والتنظيف](../docs/PERFORMANCE-AND-CLEANUP-2026-12-01.md)
- [قواعد المشروع](../AGENTS.md)
