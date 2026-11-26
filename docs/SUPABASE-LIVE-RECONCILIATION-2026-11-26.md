# تقرير مطابقة Supabase الفعلي — 26 نوفمبر 2026

**المستودع:** Mahmoudmongy/MSFactory  
**الفرع المرجعي:** main عند بدء المراجعة: `55899008da46936625f123b7c9e5725db9a1f65a`  
**الحساب:** تم اختيار اتصال Supabase المسمى outlook، وتأكد وجود المشروعين أدناه.  
**نوع الفحص:** قراءة فقط؛ لم تُنفذ أي Migration أو كتابة بيانات.

## 1. المشاريع وسجلات الهجرات

| البيئة | Project Ref | عدد migrations المسجل |
|---|---|---:|
| Production — MSFactory | `wgdldjvmjrvpzqivauii` | 66 |
| Testing — MSFactory-Testing | `lwdoxnetioqtgmkloygp` | 70 |
| Main — `supabase/migrations` | — | 73 ملف SQL |

يوجد migration إضافي في سجل Testing باسم `invoice_reference` لا يقابله ملف بالاسم نفسه في Main. اتضح أنه قادم من PR #16 المفتوح وغير المدمج، ويضيف عمود `invoices.reference` ويعدل RPCs الفواتير والمرتجعات. العمود موجود في Testing وغير موجود في Production أو Main. لم يظهر طلب سابق من مالك المشروع لإضافة هذا الحقل؛ لذلك يُعامل كتغيير غير معتمد، ولا يُنقل إلى Main أو Production ضمن هذه المهمة.

## 2. فروق مؤكدة بين الملفات والسجل الحي

### Production يفتقد في سجل الهجرات

| الملف المحلي | التحقق من الحالة الحية | الأهمية |
|---|---|---|
| `20261125003000_secure_manager_import_search_path.sql` | غير مسجل، لكن الدوال الست المستهدفة لديها بالفعل `search_path=''` في Production وTesting | اختلاف سجل، والأثر الأمني موجود |
| `20261125080000_fix_balance_sheet_current_earnings.sql` | غير مسجل؛ تعريف `get_balance_sheet` الحي في Production يحسب المصروفات بعكس الإشارة الصحيحة | **مرتفع — محاسبي** |
| `20261125140000_refresh_runtime_error_schema_cache.sql` | غير مسجل في Production | متوسط؛ يلزم مراجعة أثره على PostgREST |
| `20261125150000_runtime_error_least_privilege.sql` | غير مسجل؛ authenticated ما زال يملك INSERT وUPDATE على `runtime_errors` في Production، بينما هاتان الصلاحيتان غير ممنوحتين في Testing | **مرتفع — أقل صلاحية** |
| `20261125233000_backend_screen_permissions.sql` | غير مسجل؛ الدالة `private.has_screen_access` غير موجودة، وعدد سياسات RLS التي تستعملها صفر | **مرتفع — وظيفة مطلوبة غير فعالة** |

### Testing يفتقد في سجل الهجرات

| الملف المحلي | التحقق من الحالة الحية | الأهمية |
|---|---|---|
| `202611240003_guard_runtime_error_tenant.sql` | فحص تعريف `log_runtime_error` أكد وجود شرط عضوية الشركة؛ الأثر موجود ضمن migration لاحقة | أثر مطبق/مكرر في التاريخ |
| `202611240004_stock_value_by_warehouse.sql` | تعريف `stock_on_hand` الحي ما زال يجمع قيمة كل الصنف في `value_by_item` ويوزعها حسب الكمية؛ لا يستخدم `value_by_warehouse` وطبقات المخزون المسندة للمخزن | **مرتفع — تكلفة المخزون حسب المخزن** |
| `20261125003000_secure_manager_import_search_path.sql` | غير مسجل، لكن الدوال الست لديها `search_path=''` بالفعل | اختلاف سجل فقط |
| `20261125233000_backend_screen_permissions.sql` | الدالة غير موجودة ولا توجد سياسات تستعملها | **مرتفع — وظيفة مطلوبة غير فعالة** |

ملفا `202611240003` و`202611240004` يبدأان ببادئة رقمية من 12 رقمًا، ولا يظهر لكل منهما إدخال مستقل مطابق في سجل Production أو Testing. فحص `log_runtime_error` أكد أن شرط عضوية الشركة من الملف الأول موجود فعليًا في الدالة الحية عبر migration لاحقة `20261124235415`. أما منطق تقييم المخزون حسب المخزن في الملف الثاني فلا يظهر في تعريف `stock_on_hand` الحي في أي من البيئتين. لا تُعدّل أو تعِد تسمية هذه الملفات مباشرة؛ يجب أولًا تحديد ما إذا كانت آثارها مدمجة في migrations لاحقة، ثم إنشاء migration جديدة بالطريقة المعتمدة إذا لزم الأمر.

## 3. فروق في تعريفات قاعدة البيانات الفعلية

### أ. صلاحيات القراءة والكتابة لكل شاشة

في Production وTesting:
- `to_regprocedure('private.has_screen_access(integer,text,text)')` يعيد غير موجود.
- عدد سياسات RLS التي تحتوي على `has_screen_access` يساوي صفرًا.

النتيجة: كود PR20 موجود في Main، لكن فرض خريطة القراءة/الكتابة لكل شاشة لم يُفعّل على أي من القاعدتين بعد. لا تعتبر هذه الميزة مكتملة تشغيليًا قبل تسوية migration واختبار أدوار المستخدمين.

### ب. ميزانية الأرباح في الميزانية العمومية

- Production: تعريف `get_balance_sheet` يستخدم `CASE WHEN account.type='income' THEN credit-debit ELSE debit-credit END`. هذا يجعل المصروفات موجبة بدل خصمها من الأرباح.
- Testing: التعريف يستخدم `sum(credit-debit)` لكل حسابات الدخل والمصروفات، وهو المنطق الصحيح لصافي الربح.

لا تُجرِ أي تصحيح مباشر قبل اختبار حالات دخل ومصروف وربح/خسارة على قاعدة اختبار وقيود معروفة، ثم ترحيل migration المعتمدة إلى Production بموافقة صريحة.

### ج. تقييم المخزون حسب المخزن

تعريف `stock_on_hand` في القاعدتين يستخدم إجمالي قيمة طبقات الصنف `value_by_item` ويوزعها على المخازن حسب الكمية. الملف المحلي `202611240004_stock_value_by_warehouse.sql` يحتوي منطقًا مختلفًا يعتمد `value_by_warehouse` مع توزيع الطبقات غير المسندة فقط.

النتيجة: قيمة المخزون حسب المخزن في البيئة الحية قد تختلف عن المنطق المقصود في Main. هذه مسألة محاسبية/مخزنية، وليست مجرد تحسين أداء.

### د. سجل الأخطاء

- شرط عضوية الشركة في `log_runtime_error` موجود في Production وTesting.
- في Production يملك دور `authenticated` صلاحية INSERT وUPDATE على `runtime_errors`.
- في Testing لا يملك authenticated هاتين الصلاحيتين.

يجب توحيد أقل صلاحية بعد مراجعة سياسة الإدخال والـ RPC؛ لا تُلغِ صلاحيات قبل التأكد أن تسجيل الأخطاء عبر `log_runtime_error` يظل يعمل.

### هـ. Manager.io search_path

الدوال الست التالية لديها بالفعل `search_path=''` في القاعدتين:
- `approve_manager_import`
- `archive_manager_import_copy`
- `import_manager_transactions`
- `value_manager_import_stock`
- `allocate_manager_import_payments`
- `reconcile_manager_import_stock`

إذًا migration `20261125003000` غائبة من سجل الهجرات لكن أثرها موجود. لا تنفذها عشوائيًا أو تعتبرها تغييرًا جديدًا دون تسوية تاريخ migration.

## 4. قياسات الأداء الفعلية

إحصاءات `pg_stat_statements` في Production بدأت منذ `2026-11-21 22:05:41 UTC`.

| الاستعلام | Calls | متوسط التنفيذ | أقصى تنفيذ |
|---|---:|---:|---:|
| `factory_load_bootstrap` — Production | 286 | 1,090.74 ms | 2,369.73 ms |
| `factory_load_bootstrap` — Testing | 40 | 133.39 ms | 299.65 ms |
| `manager_import_staging` — Production | 46 | 429.86 ms | 966.55 ms |

هذه أزمنة قاعدة البيانات وليست زمن الصفحة كاملًا. لا تشمل الشبكة أو فك JSON أو تحويل الحالة أو الرسم.

## 5. Supabase Advisors

### Security

في كل من Production وTesting:
- 53 تحذيرًا لدوال `SECURITY DEFINER` قابلة للاستدعاء من authenticated.
- 5 جداول RLS مفعّل عليها دون policies.
- تحذير واحد بأن Leaked Password Protection غير مفعّل.

تحذير SECURITY DEFINER لا يعني وحده أن الدالة ضعيفة؛ هذه الدوال قد تكون RPC مقصودة للتطبيق. فحص pg_proc أكد أن 65 دالة SECURITY DEFINER في كل مشروع لديها search_path صريح، وأن جميع الدوال الـ53 الممنوحة لـauthenticated تحتوي على auth/permission marker مباشر. هذا فحص static وليس إثباتًا لصحة كل شرط؛ لا يزال يلزم مراجعة authorization logic لكل RPC، وعدم سحب EXECUTE جماعيًا.

### Performance

| التحذير | Production | Testing |
|---|---:|---:|
| Foreign keys دون فهرس يغطيها | 61 | 61 |
| RLS initplan | 2 | 2 |
| مجموعات multiple permissive policies | 12 | 12 |
| فهارس غير مستخدمة حسب الإحصاءات | 33 | 36 |

لا تضف فهرسًا لكل FK أو تحذف الفهارس غير المستخدمة آليًا. راجع EXPLAIN (ANALYZE, BUFFERS) والاستعلامات الفعلية وحجم الجداول قبل أي تعديل.

## 6. خطة التسوية الآمنة

1. اختبار إصلاح `get_balance_sheet` في Testing على قيود دخل ومصروف معروفة، ثم اعتماد migration Production.
2. مراجعة `runtime_errors` privileges والتأكد من أن RPC تسجيل الأخطاء يعمل قبل تطبيق least privilege على Production.
3. مراجعة migration صلاحيات الشاشة (82 KB، 39 سياسة و32 تعريف دالة تقريبًا) وتشغيل اختبارات RLS لكل دور على Testing؛ لا تعتبر PR20 فعالًا قبل ذلك.
4. إنشاء migration timestamp صحيحة لتقييم المخزون حسب المخزن بعد مقارنة view الحي مع SQL المحلي واختبارات FIFO.
5. تسوية migration `secure_manager_import_search_path` التي أثرها موجود بالفعل، وتحديد مصدر `invoice_reference` في Testing.
6. مراجعة الفهارس وتحذيرات Advisor بالاستناد إلى query plans لا إلى العدادات وحدها.

## 7. حدود التنفيذ

- لم تُنفذ أي كتابة SQL.
- لم تُطبق أي Migration على Testing أو Production.
- لم تُعدل بيانات مالية أو مخزنية.
- لم يُنشر أي Worker.
- جميع النتائج أعلاه من سجلات migrations وقراءات schema وAdvisors وpg_stat_statements فقط.
