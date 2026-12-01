# سجل Supabase Migrations

هذا المجلد يحتوي ملفات SQL مرتبة زمنياً لتغييرات مخطط MSFactory. وجود Migration في Git لا يعني وحده أنها طُبقت على Production أو Testing.

## المشاريع

| البيئة | Project Ref |
|---|---|
| Production | `wgdldjvmjrvpzqivauii` |
| Testing | `lwdoxnetioqtgmkloygp` |

## قواعد إلزامية

- اقرأ `AGENTS.md` وراجع تقرير مطابقة المخطط قبل أي تغيير.
- لا تستخدم `supabase db push` على Production.
- اختبر السلسلة على PostgreSQL مؤقت، ثم قارن سجل migrations والمخطط الحي والدوال والصلاحيات وRLS.
- لا تحذف أو تعيد تسمية migrations مطبقة أو ملفات recovery/legacy؛ فهي جزء من تاريخ إعادة البناء والمصالحة.
- استخدم Workflow تطبيق migrations المعتمد، وتحقق من النتيجة بعد التنفيذ.
- لا تنفذ DDL أو تغييرات بيانات عبر حساب/مشروع غير محدد بوضوح.

## Manager.io

Migration `20261130230356_manager_source_objects` تضيف جداول أرشيف كائنات Manager وتاريخ التغييرات وإصدارات التحرير. Migration `20261201020000_compact_factory_bootstrap_payload` تقلص حقول استجابة تحميل الشركة دون تغيير البيانات أو صلاحيات القراءة. Migration `20261201030000_optimize_rls_screen_access_checks` تقلل تكرار استدعاءات فحص صلاحيات الشاشات داخل RLS مع الحفاظ على نفس منطق الوصول. Migration `20261201040000_fix_manager_source_account_link_normalization` تصلح تطبيع أسماء حسابات Manager أثناء ربط الأرشيف بسجلات النظام، دون تعديل سجلات التشغيل. Migration `20261201091254_consolidate_select_rls_policies` تدمج سياسات SELECT المتداخلة في 11 جدولاً؛ تفصل أوامر الكتابة عن القراءة وتحافظ على نفس شروط الصلاحية وسياسات الحذف التقييدية. Migration `20261201170000_manager_source_images_in_postgres` تحفظ الصور الثنائية لقاعدة Manager في PostgreSQL كـbytea مع سجل إصدارات، وRPCs محمية للاستيراد والعرض والتعديل. راجع `docs/manager-source-archive.md` لمعرفة نطاقها وحالة الاستيراد. لا تكتب هذه الجداول مباشرة من المتصفح؛ استخدم RPCs المحمية وService Role داخل Workflow الاستيراد فقط.

## مراجع المطابقة

- `docs/SUPABASE-LIVE-RECONCILIATION-2026-11-26.md` تقرير تاريخي للمصالحة في ذلك التاريخ، وليس وصفاً تلقائياً للحالة الحية اليوم.
- `supabase/migration-recovery/` و`supabase/migration-legacy-2026-11-24/` مواد استرداد تاريخية، وليست مجلدات migrations إضافية للتطبيق المباشر.
