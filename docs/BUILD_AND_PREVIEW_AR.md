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

- عنوان `workers.dev` نفسه قابل للوصول العام؛ الدخول إلى بيانات الشركة يظل مشروطاً بتسجيل الدخول إلى Supabase وصلاحيات RLS. لا تعتبر رابط المعاينة حاجز وصول بحد ذاته.

يبدأ النشر بعد اكتمال Workflow `CI` بنجاح لحدث Push على الفرع `preview`، عبر `workflow_run` في `.github/workflows/deploy-preview.yml` الموجود على الفرع الافتراضي `main`. وجود ملف النشر على `preview` وحده لا يكفي لتفعيل `workflow_run`.

قبل النشر يتحقق المسار من أن SHA الذي اجتاز CI ما زال رأس `preview`، وأنه يحتوي أحدث `main`، وأن إعدادات Supabase وCloudflare صحيحة. يبني نسخة Preview، ثم يطبق ويراجع الـMigrations المعلقة على قاعدة Production، وبعدها ينشر Worker المعاينة المستقل. يوجد قفل تزامن يمنع تشغيل ترحيلات قاعدة البيانات بالتوازي مع نشر Production. لا ينشر هذا المسار Worker الإنتاج.

تحديث ملفات Workflow فقط على `main` بعلامة commit `[preview-only:PR-57]` يتخطى ترقية Production لهذا الإصدار وحده؛ أما دفعات `main` العادية فتظل خاضعة لمسار نشر Production المعتاد. لا تنشر فروع الميزات أو PRs إلى Workers منفصلة. المعاينة تقرأ وتكتب مباشرة على Production؛ أي تعديل أو حذف منها يؤثر على البيانات الحية.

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


عند فتح PR هدفه `preview`، يختبر CI نتيجة الدمج بين الفرعين (merge commit) حتى تشمل الاختبارات migrations وملفات التكامل الموجودة على Preview. أما PRs المتجهة إلى `main` فتختبر رأس فرع PR نفسه.