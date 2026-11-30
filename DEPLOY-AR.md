# تم إيقاف دليل النشر القديم

هذا الملف كان يشرح نشر MSFactory كخادم FastAPI داخل Containers. هذا لم يعد مسار النشر المعتمد.

المسار الحالي هو **Cloudflare Workers Static Assets** مع واجهة PWA داخل `legacy/` وقاعدة Supabase.

راجع الدليل الحالي الوحيد: [docs/PROJECT_GUIDE_AR.md](docs/PROJECT_GUIDE_AR.md) وقواعد النشر في [cloudflare/README.md](cloudflare/README.md).

لا تستخدم أوامر Docker/Containers أو تعليمات إنشاء قاعدة Alembic الواردة في النسخة التاريخية السابقة لنشر التطبيق الحالي.
