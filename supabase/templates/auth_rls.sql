-- Supabase Auth profile mapping, tenant isolation, and safe defaults.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.current_profile_id()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p.id FROM public.profiles p
  WHERE p.auth_user_id = auth.uid() AND p.is_active LIMIT 1
$$;

CREATE OR REPLACE FUNCTION private.has_permission(p_company_id integer, p_permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT COALESCE(bool_or(
    CASE m.role
      WHEN 'owner' THEN TRUE WHEN 'admin' THEN TRUE
      WHEN 'accountant' THEN p_permission = ANY(ARRAY[
        'account:manage','contact:view','contact:manage','item:view','item:manage',
        'warehouse:manage','stock:view','stock:manage','production:view','production:manage',
        'invoice:view','invoice:manage','payment:view','payment:manage','journal:manage',
        'report:view','period:manage','audit:view'])
      WHEN 'sales' THEN p_permission = ANY(ARRAY[
        'contact:view','contact:manage','item:view','stock:view','invoice:view',
        'invoice:manage','payment:view','payment:manage','report:view'])
      WHEN 'storekeeper' THEN p_permission = ANY(ARRAY[
        'item:view','item:manage','warehouse:manage','stock:view','stock:manage',
        'production:view','production:manage','contact:view','report:view'])
      WHEN 'viewer' THEN p_permission = ANY(ARRAY[
        'contact:view','item:view','stock:view','production:view','invoice:view',
        'payment:view','report:view'])
      ELSE FALSE
    END
  ), FALSE)
  FROM public.memberships m
  WHERE m.company_id = p_company_id
    AND m.user_id = private.current_profile_id()
    AND m.is_active
$$;

CREATE OR REPLACE FUNCTION private.is_company_member(p_company_id integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.company_id = p_company_id
      AND m.user_id = private.current_profile_id()
      AND m.is_active
  )
$$;

CREATE OR REPLACE FUNCTION private.can_view_profile(p_profile_id integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p_profile_id = private.current_profile_id()
     OR EXISTS (
       SELECT 1
       FROM public.memberships mine
       JOIN public.memberships theirs ON theirs.company_id = mine.company_id
       WHERE mine.user_id = private.current_profile_id()
         AND theirs.user_id = p_profile_id
         AND mine.is_active AND theirs.is_active
         AND private.has_permission(mine.company_id, 'user:manage')
     )
$$;

REVOKE ALL ON FUNCTION private.current_profile_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_permission(integer,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_company_member(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_view_profile(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_profile_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_permission(integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_company_member(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_profile(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles(auth_user_id,email,full_name,is_active)
  VALUES (NEW.id,COALESCE(NEW.email,''),COALESCE(NEW.raw_user_meta_data->>'full_name',''),TRUE)
  ON CONFLICT(auth_user_id) DO UPDATE SET email=EXCLUDED.email,updated_at=now();
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_created_ms_factory ON auth.users;
CREATE TRIGGER on_auth_user_created_ms_factory AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
DROP TRIGGER IF EXISTS on_auth_user_updated_ms_factory ON auth.users;
CREATE TRIGGER on_auth_user_updated_ms_factory AFTER UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

CREATE OR REPLACE FUNCTION public.create_company(
  p_name text, p_country text DEFAULT 'EG', p_base_currency text DEFAULT 'EGP'
) RETURNS public.companies
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_profile_id integer; v_company public.companies;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL THEN RAISE EXCEPTION 'Authenticated profile not found' USING ERRCODE='42501'; END IF;
  IF length(trim(COALESCE(p_name,''))) < 2 THEN RAISE EXCEPTION 'Company name must contain at least 2 characters' USING ERRCODE='22023'; END IF;
  IF EXISTS(SELECT 1 FROM public.memberships WHERE user_id=v_profile_id AND is_active) THEN
    RAISE EXCEPTION 'This account already belongs to a company' USING ERRCODE='23505';
  END IF;
  INSERT INTO public.companies(name,legal_name,tax_number,commercial_register,country,base_currency,timezone,is_active)
  VALUES(trim(p_name),trim(p_name),'','',upper(left(COALESCE(p_country,'EG'),2)),
    upper(left(COALESCE(p_base_currency,'EGP'),3)),'Africa/Cairo',TRUE)
  RETURNING * INTO v_company;
  INSERT INTO public.memberships(user_id,company_id,role,is_active)
  VALUES(v_profile_id,v_company.id,'owner',TRUE);

  INSERT INTO public.accounts(code,name,name_ar,type,parent_id,is_group,is_active,currency,description,company_id)
  SELECT x.code,x.name,x.name_ar,x.type,NULL,TRUE,TRUE,v_company.base_currency,'',v_company.id
  FROM (VALUES
    ('1000','Assets','الأصول','asset'),('2000','Liabilities','الالتزامات','liability'),
    ('3000','Equity','حقوق الملكية','equity'),('4000','Revenue','الإيرادات','income'),
    ('5000','Expenses','المصروفات','expense')
  ) x(code,name,name_ar,type);
  INSERT INTO public.accounts(code,name,name_ar,type,parent_id,is_group,is_active,currency,description,company_id)
  SELECT x.code,x.name,x.name_ar,x.type,p.id,FALSE,TRUE,v_company.base_currency,'',v_company.id
  FROM (VALUES
    ('1010','Cash on Hand','النقدية بالصندوق','asset','1000'),('1020','Bank Account','الحساب البنكي','asset','1000'),
    ('1100','Accounts Receivable','العملاء (مدينون)','asset','1000'),('1200','Inventory','المخزون','asset','1000'),
    ('1210','Damaged Inventory','مخزون هالك','asset','1000'),('1220','Work in Progress','إنتاج تحت التشغيل','asset','1000'),
    ('1300','VAT Receivable','ضريبة القيمة المضافة (مدخلات)','asset','1000'),('1400','Fixed Assets','الأصول الثابتة','asset','1000'),
    ('1500','Accumulated Depreciation','مجمع الإهلاك','asset','1000'),('2100','Accounts Payable','الموردون (دائنون)','liability','2000'),
    ('2200','VAT Payable','ضريبة القيمة المضافة (مخرجات)','liability','2000'),('2300','Withholding Tax Payable','ضريبة الخصم والإضافة','liability','2000'),
    ('2400','Payroll Payable','أجور مستحقة','liability','2000'),('3100','Owner Capital','رأس المال','equity','3000'),
    ('3200','Retained Earnings','الأرباح المحتجزة','equity','3000'),('4100','Sales','المبيعات','income','4000'),
    ('4200','Other Income','إيرادات أخرى','income','4000'),('5100','Cost of Goods Sold','تكلفة البضاعة المباعة','expense','5000'),
    ('5200','Salaries','الرواتب والأجور','expense','5000'),('5300','Rent','الإيجارات','expense','5000'),
    ('5400','Utilities','المرافق والخدمات','expense','5000'),('5500','Depreciation Expense','مصروف الإهلاك','expense','5000'),
    ('5600','Inventory Shrinkage','فقد/هالك المخزون','expense','5000'),('5700','Manufacturing Overhead','تكاليف صناعية غير مباشرة','expense','5000'),
    ('5800','Bank Charges','مصاريف بنكية وعمولات','expense','5000'),('5900','General Expenses','مصروفات عمومية','expense','5000')
  ) x(code,name,name_ar,type,parent_code)
  JOIN public.accounts p ON p.company_id=v_company.id AND p.code=x.parent_code;

  INSERT INTO public.units_of_measure(code,name,name_ar,is_active,company_id) VALUES
    ('PCS','Piece','قطعة',TRUE,v_company.id),('MTR','Metre','متر',TRUE,v_company.id),
    ('KGM','Kilogram','كيلو',TRUE,v_company.id),('LTR','Litre','لتر',TRUE,v_company.id),
    ('BOX','Box','علبة',TRUE,v_company.id),('SET','Set','طقم',TRUE,v_company.id);
  INSERT INTO public.warehouses(code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id,kind)
  VALUES('MAIN','Main Warehouse','المخزن الرئيسي',NULL,TRUE,'','',TRUE,v_company.id,'');
  INSERT INTO public.warehouses(code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id,kind)
  SELECT x.code,x.name,x.name_ar,w.id,FALSE,'','',TRUE,v_company.id,''
  FROM (VALUES ('RAW','Raw Materials','مستلزمات'),('FABRIC','Fabric','قماش'),
    ('FG','Finished Goods','منتج نهائي'),('DMG','Damaged','هالك المخزن')) x(code,name,name_ar)
  CROSS JOIN public.warehouses w WHERE w.company_id=v_company.id AND w.code='MAIN';
  INSERT INTO public.tax_codes(name,name_ar,rate,kind,account_id,is_active,company_id)
  SELECT x.name,x.name_ar,x.rate,x.kind,a.id,TRUE,v_company.id
  FROM (VALUES ('VAT 14%','ضريبة قيمة مضافة 14%',14::numeric,'vat','2200'),
    ('VAT 5%','ضريبة قيمة مضافة 5%',5::numeric,'vat','2200'),
    ('Zero Rated','معفاة (صفرية)',0::numeric,'vat',NULL::text),
    ('Exempt','معفاة',0::numeric,'vat',NULL::text),
    ('WHT 1%','خصم وإضافة 1%',1::numeric,'withholding','2300'),
    ('WHT 3%','خصم وإضافة 3%',3::numeric,'withholding','2300')
  ) x(name,name_ar,rate,kind,account_code)
  LEFT JOIN public.accounts a ON a.company_id=v_company.id AND a.code=x.account_code;
  INSERT INTO public.company_settings(company_id,key,value) VALUES
    (v_company.id,'company_name',v_company.name),(v_company.id,'currency',v_company.base_currency),
    (v_company.id,'vat_rate','14'),(v_company.id,'fiscal_year_start','01-01'),
    (v_company.id,'invoice_terms_days','30'),(v_company.id,'invoice_footer',''),
    (v_company.id,'app_name','MS-Factory'),(v_company.id,'costing_method','fifo'),
    (v_company.id,'vat_enabled','1');
  INSERT INTO public.sequences(name,prefix,next_value,padding,company_id) VALUES
    ('invoice_sales','INV',1,5,v_company.id),('invoice_purchase','BILL',1,5,v_company.id),
    ('return_sales','SRET',1,5,v_company.id),('return_purchase','PRET',1,5,v_company.id),
    ('payment_receive','RCV',1,5,v_company.id),('payment_spend','PAY',1,5,v_company.id);
  RETURN v_company;
END
$$;
REVOKE ALL ON FUNCTION public.create_company(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_company(text,text,text) TO authenticated;

-- Tenant foreign-key checks prevent linking a row in company A to a hidden row in company B.
CREATE OR REPLACE FUNCTION private.validate_tenant_references()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_TABLE_NAME='accounts' THEN
    IF NEW.parent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.accounts p WHERE p.id=NEW.parent_id AND p.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Account parent must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='contacts' THEN
    IF NEW.portal_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.memberships m WHERE m.user_id=NEW.portal_user_id AND m.company_id=NEW.company_id AND m.is_active)
      THEN RAISE EXCEPTION 'Portal user must be an active member of the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='tax_codes' THEN
    IF NEW.account_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.accounts a WHERE a.id=NEW.account_id AND a.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Tax account must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='fiscal_periods' THEN
    IF NEW.closed_by_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.memberships m WHERE m.user_id=NEW.closed_by_id AND m.company_id=NEW.company_id AND m.is_active)
      THEN RAISE EXCEPTION 'Period closer must be an active member of the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='warehouses' THEN
    IF NEW.parent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.warehouses w WHERE w.id=NEW.parent_id AND w.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Warehouse parent must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='items' THEN
    IF NEW.item_group_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.item_groups x WHERE x.id=NEW.item_group_id AND x.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Item group must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.base_unit_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.units_of_measure x WHERE x.id=NEW.base_unit_id AND x.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Unit must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.tax_code_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.tax_codes x WHERE x.id=NEW.tax_code_id AND x.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Tax code must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.default_warehouse_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.warehouses x WHERE x.id=NEW.default_warehouse_id AND x.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Default warehouse must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='item_variants' THEN
    IF NOT EXISTS(SELECT 1 FROM public.items i WHERE i.id=NEW.item_id AND i.company_id=NEW.company_id)
      THEN RAISE EXCEPTION 'Variant item must belong to the same company' USING ERRCODE='23503'; END IF;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.validate_tenant_references() FROM PUBLIC, anon, authenticated;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['accounts','contacts','tax_codes','fiscal_periods','warehouses','items','item_variants'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.validate_tenant_references()','trg_'||t||'_tenant_refs',t);
  END LOOP;
END
$$;

CREATE OR REPLACE FUNCTION private.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$ BEGIN NEW.updated_at:=now(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION private.touch_updated_at() FROM PUBLIC, anon, authenticated;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','companies','contacts','fiscal_periods','tax_codes',
    'invoices','payments','item_groups','units_of_measure','warehouses','items','item_variants','work_orders',
    'import_jobs','import_mappings'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at()','trg_'||t||'_updated_at',t);
  END LOOP;
END
$$;

-- Turn RLS on for every tenant table, including internal tables without direct API grants.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['accounts','idempotency_keys','sequences','audit_logs','company_settings','contacts',
    'fiscal_periods','memberships','tax_codes','journal_entries','invoices','journal_lines','payments',
    'invoice_lines','payment_allocations','item_groups','units_of_measure','warehouses','items','item_variants',
    'stock_movements','stock_layers','stock_consumptions','work_orders','work_order_materials','import_jobs','import_mappings'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  END LOOP;
END
$$;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.profiles, public.companies, public.memberships TO authenticated;
GRANT UPDATE (full_name) ON public.profiles TO authenticated;
GRANT UPDATE (name,legal_name,tax_number,commercial_register,country,base_currency,timezone) ON public.companies TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.accounts,public.company_settings,public.contacts,public.fiscal_periods,
  public.tax_codes,public.item_groups,public.units_of_measure,public.warehouses,public.items,public.item_variants TO authenticated;
GRANT SELECT ON public.journal_entries,public.invoices,public.journal_lines,public.payments,public.invoice_lines,
  public.payment_allocations,public.stock_movements,public.stock_layers,public.stock_consumptions,public.work_orders,
  public.work_order_materials,public.import_jobs,public.import_mappings,public.audit_logs TO authenticated;
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
REVOKE ALL ON public.sequences,public.idempotency_keys FROM anon,authenticated;

CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING(private.can_view_profile(id));
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated
USING(auth_user_id=auth.uid()) WITH CHECK(auth_user_id=auth.uid());
CREATE POLICY companies_read_member ON public.companies FOR SELECT TO authenticated USING(private.is_company_member(id));
CREATE POLICY companies_update_owner ON public.companies FOR UPDATE TO authenticated
USING(private.has_permission(id,'company:manage')) WITH CHECK(private.has_permission(id,'company:manage'));
CREATE POLICY memberships_read_self_or_manager ON public.memberships FOR SELECT TO authenticated
USING(user_id=private.current_profile_id() OR private.has_permission(company_id,'user:manage'));

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('accounts','report:view','account:manage'),
    ('contacts','contact:view','contact:manage'),
    ('tax_codes','invoice:view','account:manage'),
    ('fiscal_periods','report:view','period:manage'),
    ('journal_entries','report:view',NULL),('journal_lines','report:view',NULL),
    ('invoices','invoice:view',NULL),('invoice_lines','invoice:view',NULL),
    ('payments','payment:view',NULL),('payment_allocations','payment:view',NULL),
    ('item_groups','item:view','item:manage'),('units_of_measure','item:view','item:manage'),
    ('items','item:view','item:manage'),('item_variants','item:view','item:manage'),
    ('warehouses','stock:view','warehouse:manage'),
    ('stock_movements','stock:view',NULL),('stock_layers','stock:view',NULL),('stock_consumptions','stock:view',NULL),
    ('work_orders','production:view',NULL),('work_order_materials','production:view',NULL),
    ('import_jobs','account:manage',NULL),('import_mappings','account:manage',NULL),
    ('audit_logs','audit:view',NULL)
  ) AS p(table_name,read_permission,write_permission)
  LOOP
    EXECUTE format('CREATE POLICY %I_read ON public.%I FOR SELECT TO authenticated USING(private.has_permission(company_id,%L))',
      r.table_name,r.table_name,r.read_permission);
    IF r.write_permission IS NOT NULL THEN
      EXECUTE format('CREATE POLICY %I_manage ON public.%I FOR ALL TO authenticated USING(private.has_permission(company_id,%L)) WITH CHECK(private.has_permission(company_id,%L))',
        r.table_name,r.table_name,r.write_permission,r.write_permission);
    END IF;
  END LOOP;
END
$$;

CREATE POLICY company_settings_read ON public.company_settings FOR SELECT TO authenticated USING(private.is_company_member(company_id));
CREATE POLICY company_settings_manage ON public.company_settings FOR ALL TO authenticated
USING(private.has_permission(company_id,'settings:manage')) WITH CHECK(private.has_permission(company_id,'settings:manage'));

-- No direct PostgREST writes for invoices, journal, payments, stock, production, or import ledgers.
-- These tables are SELECT-only until their validated atomic RPCs are installed.
CREATE OR REPLACE VIEW public.stock_on_hand WITH (security_invoker=true) AS
WITH qty_by_warehouse AS (
  SELECT company_id,item_id,variant_id,warehouse_id,
    SUM(quantity)::numeric(18,4) AS quantity
  FROM public.stock_movements
  GROUP BY company_id,item_id,variant_id,warehouse_id
  HAVING SUM(quantity) <> 0
),
qty_by_item AS (
  SELECT company_id,item_id,variant_id,SUM(quantity)::numeric(18,4) AS total_quantity
  FROM qty_by_warehouse
  GROUP BY company_id,item_id,variant_id
),
value_by_item AS (
  SELECT company_id,item_id,variant_id,
    SUM(quantity_remaining*unit_cost)::numeric(18,4) AS total_value
  FROM public.stock_layers
  GROUP BY company_id,item_id,variant_id
)
SELECT q.company_id,q.item_id,i.code AS item_code,i.name AS item_name,i.name_ar AS item_name_ar,
  q.variant_id,v.code AS variant_code,COALESCE(v.colour,'') AS colour,COALESCE(v.size,'') AS size,
  COALESCE(u.name_ar,u.name,'') AS unit,q.warehouse_id,w.name AS warehouse_name,
  q.quantity,
  CASE WHEN t.total_quantity=0 THEN 0
       ELSE (COALESCE(vv.total_value,0)*q.quantity/t.total_quantity)::numeric(18,4) END AS value,
  CASE WHEN t.total_quantity=0 THEN 0
       ELSE (COALESCE(vv.total_value,0)/t.total_quantity)::numeric(18,6) END AS unit_cost,
  i.reorder_level
FROM qty_by_warehouse q
JOIN qty_by_item t ON t.company_id=q.company_id AND t.item_id=q.item_id
  AND t.variant_id IS NOT DISTINCT FROM q.variant_id
LEFT JOIN value_by_item vv ON vv.company_id=q.company_id AND vv.item_id=q.item_id
  AND vv.variant_id IS NOT DISTINCT FROM q.variant_id
JOIN public.items i ON i.id=q.item_id AND i.company_id=q.company_id
JOIN public.warehouses w ON w.id=q.warehouse_id AND w.company_id=q.company_id
LEFT JOIN public.item_variants v ON v.id=q.variant_id AND v.company_id=q.company_id
LEFT JOIN public.units_of_measure u ON u.id=i.base_unit_id AND u.company_id=q.company_id
WHERE q.quantity <> 0;
GRANT SELECT ON public.stock_on_hand TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon,authenticated;
