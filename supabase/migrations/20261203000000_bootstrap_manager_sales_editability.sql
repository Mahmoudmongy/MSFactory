-- This predicate is consumed by the SECURITY INVOKER bootstrap reader.
-- It returns no information to users outside the requested active company.
CREATE OR REPLACE FUNCTION private.journal_entry_is_cash_only(
  p_company_id integer,
  p_entry_id integer
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $function$
  SELECT private.is_company_member(p_company_id)
    AND EXISTS(
      SELECT 1
      FROM public.journal_entries je
      WHERE je.id=p_entry_id
        AND je.company_id=p_company_id
        AND je.source_type='manual'
        AND je.source_id IS NULL
        AND je.reverses_entry_id IS NULL
    )
    AND count(*)>0
    AND COALESCE(bool_and(private.is_cash_account(p_company_id,jl.account_id)),FALSE)
  FROM public.journal_lines jl
  WHERE jl.company_id=p_company_id
    AND jl.entry_id=p_entry_id
$function$;

REVOKE ALL ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  TO authenticated;

CREATE OR REPLACE FUNCTION private.manager_import_sales_invoice_editable(
  p_company_id integer,
  p_invoice_id integer
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND private.is_company_member(p_company_id)
    AND private.has_screen_access(p_company_id,'sale','write')
    AND EXISTS(
      SELECT 1 FROM public.invoices i
      WHERE i.id=p_invoice_id
        AND i.company_id=p_company_id
        AND i.kind='sales'
        AND i.status IN ('issued','partially_paid','paid')
        AND i.journal_entry_id IS NOT NULL
        AND i.reversal_journal_id IS NULL
    )
    AND (
      SELECT count(*)=1
      FROM public.manager_import_postings invoice_map
      JOIN public.import_jobs job
        ON job.id=invoice_map.job_id
       AND job.company_id=invoice_map.company_id
      WHERE invoice_map.company_id=p_company_id
        AND invoice_map.record_type='invoice'
        AND invoice_map.record_id=p_invoice_id
        AND job.source='manager_local_file'
        AND job.status='completed'
    )
    AND (
      SELECT count(*)=1
      FROM public.manager_import_postings invoice_map
      JOIN public.import_jobs job
        ON job.id=invoice_map.job_id
       AND job.company_id=invoice_map.company_id
      JOIN public.manager_import_postings journal_map
        ON journal_map.job_id=invoice_map.job_id
       AND journal_map.company_id=invoice_map.company_id
       AND journal_map.staging_id=invoice_map.staging_id
       AND journal_map.record_type='journal'
      JOIN public.journal_entries source_journal
        ON source_journal.id=journal_map.record_id
       AND source_journal.company_id=journal_map.company_id
      WHERE invoice_map.company_id=p_company_id
        AND invoice_map.record_type='invoice'
        AND invoice_map.record_id=p_invoice_id
        AND job.source='manager_local_file'
        AND job.status='completed'
        AND source_journal.source_type='manager_import'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.invoices child
      WHERE child.company_id=p_company_id
        AND child.return_of_id=p_invoice_id
        AND child.status<>'void'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.invoice_lines child_line
      WHERE child_line.company_id=p_company_id
        AND child_line.source_line_id IN (
          SELECT source_line.id FROM public.invoice_lines source_line
          WHERE source_line.company_id=p_company_id
            AND source_line.invoice_id=p_invoice_id
        )
    )
$function$;

REVOKE ALL ON FUNCTION private.manager_import_sales_invoice_editable(integer,integer)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.manager_import_sales_invoice_editable(integer,integer)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.factory_load_bootstrap(p_company_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    JOIN public.memberships AS m ON m.user_id = p.id
    JOIN public.companies AS c ON c.id = m.company_id
    WHERE p.auth_user_id = auth.uid()
      AND p.is_active IS TRUE
      AND m.company_id = p_company_id
      AND m.is_active IS TRUE
      AND c.is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Active company membership required'
      USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'accounts', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',a.id,'code',a.code,'name',a.name,'name_ar',a.name_ar,
        'type',a.type,'currency',a.currency,'parent_id',a.parent_id,
        'is_group',a.is_group,'is_active',a.is_active
      ) ORDER BY a.code,a.id)
      FROM public.accounts AS a WHERE a.company_id=p_company_id
    ),'[]'::jsonb),

    'contacts', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',c.id,'name',c.name,'kind',c.kind,'phone',c.phone,
        'address',c.address,'is_active',c.is_active,
        'governorate',c.governorate,'city',c.city,'trade_type',c.trade_type
      ) ORDER BY c.name,c.id)
      FROM public.contacts AS c WHERE c.company_id=p_company_id
    ),'[]'::jsonb),

    'invoices', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',i.id,'kind',i.kind,'number',i.number,'contact_id',i.contact_id,
          'issue_date',i.issue_date,'due_date',i.due_date,'status',i.status,
          'manager_editable',private.manager_import_sales_invoice_editable(p_company_id,i.id),
          'notes',i.notes,'currency',i.currency,'subtotal',i.subtotal,
          'discount_total',i.discount_total,'tax_total',i.tax_total,
          'total',i.total,'amount_paid',i.amount_paid,'journal_entry_id',i.journal_entry_id,'return_of_id',i.return_of_id,
          'lines',COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'id',il.id,'description',il.description,'quantity',il.quantity,
              'unit_price',il.unit_price,'discount_rate',il.discount_rate,
              'tax_rate',il.tax_rate,'item_id',il.item_id,'variant_id',il.variant_id,
              'warehouse_id',il.warehouse_id,'source_line_id',il.source_line_id
            ) ORDER BY il.id)
            FROM public.invoice_lines AS il
            WHERE il.invoice_id=i.id AND il.company_id=p_company_id
          ),'[]'::jsonb)
        )
        ORDER BY i.issue_date,i.id
      )
      FROM public.invoices AS i WHERE i.company_id=p_company_id
    ),'[]'::jsonb),

    'payments', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',p.id,'kind',p.kind,'number',p.number,'contact_id',p.contact_id,
          'date',p.date,'amount',p.amount,'bank_account_id',p.bank_account_id,
          'reference',p.reference,'journal_entry_id',p.journal_entry_id,
          'batch_key',p.batch_key,'reversed_at',p.reversed_at,
          'allocations',COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'invoice_id',pa.invoice_id,'amount',pa.amount,'reversed_at',pa.reversed_at
            ) ORDER BY pa.id)
            FROM public.payment_allocations AS pa
            WHERE pa.payment_id=p.id AND pa.company_id=p_company_id
          ),'[]'::jsonb)
        )
        ORDER BY p.date,p.id
      )
      FROM public.payments AS p WHERE p.company_id=p_company_id
    ),'[]'::jsonb),

    'journal', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',je.id,'entry_date',je.entry_date,'reference',je.reference,
          'memo',je.memo,'source_type',je.source_type,'source_id',je.source_id,
          'reversed_by_entry_id',je.reversed_by_entry_id,
          'reverses_entry_id',je.reverses_entry_id,
          'is_cash_only',private.journal_entry_is_cash_only(p_company_id,je.id),
          'lines',COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'id',jl.id,'description',jl.description,'account_id',jl.account_id,
              'debit',jl.debit,'credit',jl.credit,'contact_id',jl.contact_id
            ) ORDER BY jl.id)
            FROM public.journal_lines AS jl
            WHERE jl.entry_id=je.id AND jl.company_id=p_company_id
          ),'[]'::jsonb)
        )
        ORDER BY je.entry_date,je.id
      )
      FROM public.journal_entries AS je WHERE je.company_id=p_company_id
    ),'[]'::jsonb),

    'items', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',i.id,'code',i.code,'name',i.name,'name_ar',i.name_ar,
          'item_group_id',i.item_group_id,'base_unit_id',i.base_unit_id,
          'purchase_price',i.purchase_price,'sale_price',i.sale_price,
          'variants',COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'id',v.id,'code',v.code,'colour',v.colour,'size',v.size,
              'barcode',v.barcode,'is_active',v.is_active
            ) ORDER BY v.id)
            FROM public.item_variants AS v
            WHERE v.item_id=i.id AND v.company_id=p_company_id
          ),'[]'::jsonb)
        )
        ORDER BY i.code,i.id
      )
      FROM public.items AS i WHERE i.company_id=p_company_id
    ),'[]'::jsonb),

    'units', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',u.id,'code',u.code,'name',u.name,'name_ar',u.name_ar,'is_active',u.is_active
      ) ORDER BY u.code,u.id)
      FROM public.units_of_measure AS u WHERE u.company_id=p_company_id
    ),'[]'::jsonb),

    'item_groups', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',g.id,'name',g.name,'parent_id',g.parent_id
      ) ORDER BY g.name,g.id)
      FROM public.item_groups AS g WHERE g.company_id=p_company_id
    ),'[]'::jsonb),

    'stock', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'item_id',s.item_id,'item_code',s.item_code,'item_name',s.item_name,
        'item_name_ar',s.item_name_ar,'variant_id',s.variant_id,
        'variant_code',s.variant_code,'colour',s.colour,'size',s.size,
        'unit',s.unit,'warehouse_id',s.warehouse_id,'quantity',s.quantity,
        'value',s.value,'unit_cost',s.unit_cost
      ) ORDER BY s.item_id,s.variant_id,s.warehouse_id)
      FROM public.stock_on_hand AS s WHERE s.company_id=p_company_id
    ),'[]'::jsonb),

    'movements', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',sm.id,'movement_date',sm.movement_date,'item_id',sm.item_id,
        'variant_id',sm.variant_id,
        'variant',CASE WHEN iv.id IS NULL THEN NULL ELSE jsonb_build_object('colour',iv.colour,'size',iv.size) END,
        'warehouse_id',sm.warehouse_id,'quantity',sm.quantity,
        'unit_cost',sm.unit_cost,'total_cost',sm.total_cost,
        'reference',sm.reference,'notes',sm.notes,
        'kind',sm.kind,'source_type',sm.source_type,'source_id',sm.source_id,
        'reverses_movement_id',sm.reverses_movement_id,
        'reversed_by_movement_id',sm.reversed_by_movement_id
      ) ORDER BY sm.movement_date,sm.id)
      FROM public.stock_movements AS sm
      LEFT JOIN public.item_variants AS iv
        ON iv.id=sm.variant_id AND iv.company_id=sm.company_id
      WHERE sm.company_id=p_company_id
    ),'[]'::jsonb),

    'warehouses', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',w.id,'code',w.code,'name',w.name,'name_ar',w.name_ar,
        'parent_id',w.parent_id,'is_group',w.is_group,'kind',w.kind,
        'is_active',w.is_active
      ) ORDER BY w.code,w.id)
      FROM public.warehouses AS w WHERE w.company_id=p_company_id
    ),'[]'::jsonb),

    'work_orders', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',wo.id,'number',wo.number,'status',wo.status,'item_id',wo.item_id,
          'warehouse_id',wo.warehouse_id,'start_date',wo.start_date,
          'due_date',wo.due_date,'notes',wo.notes,'material_cost',wo.material_cost,
          'materials',COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'item_id',wm.item_id,'quantity',wm.quantity,
              'warehouse_id',wm.warehouse_id,'variant_id',wm.variant_id,
              'cost_amount',wm.cost_amount
            ) ORDER BY wm.id)
            FROM public.work_order_materials AS wm
            WHERE wm.work_order_id=wo.id AND wm.company_id=p_company_id
          ),'[]'::jsonb),
          'outputs',COALESCE((
            SELECT jsonb_agg(
              jsonb_build_object(
                'variant_id',oo.variant_id,
                'planned_quantity',oo.planned_quantity,
                'produced_quantity',oo.produced_quantity,
                'variant',(
                  SELECT jsonb_build_object('colour',v.colour,'size',v.size)
                  FROM public.item_variants AS v
                  WHERE v.id=oo.variant_id AND v.company_id=p_company_id
                )
              ) ORDER BY oo.id
            )
            FROM public.work_order_outputs AS oo
            WHERE oo.work_order_id=wo.id AND oo.company_id=p_company_id
          ),'[]'::jsonb),
          'costs',COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'account_id',wc.account_id,'amount',wc.amount,'notes',wc.notes
            ) ORDER BY wc.id)
            FROM public.work_order_costs AS wc
            WHERE wc.work_order_id=wo.id AND wc.company_id=p_company_id
          ),'[]'::jsonb)
        )
        ORDER BY wo.start_date,wo.id
      )
      FROM public.work_orders AS wo WHERE wo.company_id=p_company_id
    ),'[]'::jsonb),

    'damage_events', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',d.id,'movement_date',d.movement_date,
        'total_cost',d.total_cost,'reason',d.reason,'reversed_at',d.reversed_at
      ) ORDER BY d.movement_date,d.id)
      FROM public.stock_damage_events AS d WHERE d.company_id=p_company_id
    ),'[]'::jsonb),

    'team', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',ep.id,'full_name',ep.full_name,'email',p.email,
        'phone1',ep.phone1,'phone2',ep.phone2,'governorate',ep.governorate,
        'city',ep.city,'address',ep.address,'id_image_path',ep.id_image_path,
        'permissions',ep.permissions,'auth_user_id',p.auth_user_id,
        'username',ep.username,'role',m.role
      ) ORDER BY ep.id)
      FROM public.employee_profiles AS ep
      LEFT JOIN public.profiles AS p ON p.id=ep.profile_id
      LEFT JOIN LATERAL (
        SELECT membership.role
        FROM public.memberships AS membership
        WHERE membership.user_id=ep.profile_id
          AND membership.company_id=p_company_id
        ORDER BY membership.id
        LIMIT 1
      ) AS m ON true
      WHERE ep.company_id=p_company_id
    ),'[]'::jsonb),

    'settings', COALESCE((
      SELECT jsonb_object_agg(cs.key,cs.value)
      FROM public.company_settings AS cs
      WHERE cs.company_id=p_company_id
        AND cs.key IN (
          'company_name','logo','currency','profit_margin_wholesale',
          'profit_margin_retail','sidebar_hidden_screens','tax_number',
          'phone','address','report_period_from','report_period_to'
        )
    ),'{}'::jsonb),

    'periods', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',fp.id,'year',fp.year,'month',fp.month,'status',fp.status
      ) ORDER BY fp.year,fp.month,fp.id)
      FROM public.fiscal_periods AS fp WHERE fp.company_id=p_company_id
    ),'[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.factory_load_bootstrap(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.factory_load_bootstrap(integer) TO authenticated;
