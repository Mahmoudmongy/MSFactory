# تشغيل ونشر MSFactory بأمان

## مصدر الحقيقة

- الكود: GitHub repository `Mahmoudmongy/MSFactory`، فرع `main`.
- قاعدة البيانات: Supabase PostgreSQL، ويُدار مخططها بواسطة Alembic داخل الريبو.
- التشغيل المقصود: Cloudflare Worker يمرر الطلبات إلى Cloudflare Container الذي يشغل FastAPI. ملفات الواجهة موجودة داخل صورة التطبيق وتُقدّم من FastAPI.
- لا تعتبر رفع ملفات static إلى Worker وحده نشرًا كاملاً للتطبيق؛ يجب أن يكون إصدار Worker مرتبطًا بـ `MSFACTORY_CONTAINER` وأن يمرر أسرار التطبيق إلى الـContainer.

## بوابات ما قبل الإنتاج

1. افتح Pull Request من فرع الإصلاح إلى `main`.
2. انتظر نجاح CI: Ruff، ترحيلات Alembic على PostgreSQL تجريبي، والاختبارات.
3. نفّذ فحص Wrangler dry-run على نفس commit الذي سيُنشر.
4. تحقق من الحساب واسم Worker والفرع/commit المستهدف قبل النشر.
5. في Worker النشط يجب أن تظهر binding باسم `MSFACTORY_CONTAINER`، ويجب وجود secret bindings باسم `MSFACTORY_DATABASE_URL` و`MSFACTORY_SECRET_KEY`. لا تطبع قيمها أو تنسخها إلى GitHub.
6. تحقق أن إصدار Worker يحتوي module entrypoint، لا أصول static فقط، وأن Container image مبني من نفس commit.
7. تحقق من `/health`، ثم سجّل الدخول وأنشئ سجلًا تجريبيًا في شركة اختبار، وتأكد من بقائه بعد إعادة تحميل الصفحة.

## نشر تدريجي

- ابدأ ببيئة Preview منفصلة لا تشارك قاعدة الإنتاج ولا مفاتيحها.
- بعد اجتياز اختبارات Preview، انشر إلى production في نافذة هادئة.
- نفّذ فحص smoke tests: `/health`، تسجيل الدخول، قراءة لوحة التحكم، إنشاء/تعديل مستند تجريبي، تقرير المخزون، ثم تحقق من السجلات.
- لا تنفذ Alembic migrations يدويًا على الإنتاج قبل مراجعة SQL وخطة التراجع. سكربت التشغيل الحالي يطبق `alembic upgrade head` عند بدء الـContainer، لذلك أي نشر قد يطبق migrations المرفقة.

## التراجع

- Worker: أعد توزيع آخر إصدار معروف أنه سليم من صفحة Deployments/Versions، وتحقق من health بعد التراجع. تراجع Worker لا يعكس تغييرات قاعدة البيانات.
- قاعدة البيانات: لا تنفذ `alembic downgrade` تلقائيًا كجزء من rollback؛ قد تفقد بيانات أو تتعارض مع التطبيق القديم. خذ snapshot قبل أي migration إنتاجية، واستخدم migration تصحيحية forward-only ما لم تكن migration قابلة للعكس ومراجعة تحديدًا.
- إذا فشل health أو smoke test، أوقف التوسع إلى بقية المستخدمين، أعد Worker إلى الإصدار السابق، واحتفظ بسجلات منقحة للسبب.

## ملاحظات أمنية

- لا تستخدم `MSFACTORY_SEED_DEMO=true` في الإنتاج؛ بيانات دخول الديمو منشورة في README.
- لا تسمح بـ `MSFACTORY_MANAGER_ALLOW_PRIVATE_URLS=true` في الإنتاج.
- استخدم HTTPS لخادم Manager. الاستيراد يرفض DNS الذي يشير إلى loopback أو الشبكات الخاصة أو link-local، ويمنع اتباع redirects.
- Redis اختياري؛ عند غيابه يعمل محدد الطلبات بذاكرة العملية، ويظل قفل الحساب محفوظًا في PostgreSQL.
- التطبيق يستخدم مصادقة خاصة به (Argon2 + JWT)، وليس Supabase Auth. لا تخلط بين إعدادات Supabase Auth وبين تسجيل دخول التطبيق.
