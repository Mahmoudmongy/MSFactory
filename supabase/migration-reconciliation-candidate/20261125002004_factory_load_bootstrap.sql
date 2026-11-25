-- Consolidate the authenticated startup read into one PostgREST RPC.
-- SECURITY INVOKER is intentional: every underlying SELECT continues to obey
-- the caller's grants and the existing row-level security policies.
CREATE OR REPLACE FUNCTION public.factory_load_bootstrap(p_company_id integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, private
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
      SELECT jsonb_agg(to_jsonb(a) ORDER BY a.code, a.id)
      FROM public.accounts AS a WHERE a.company_id = p_company_id
    ), '[]'::jsonb),
    'contacts', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY c.name, c.id)
      FROM public.contacts AS c WHERE c.company_id = p_company_id
    ), '[]'::jsonb),
    'invoices', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(i) || jsonb_build_object('lines', COALESCE((
          SELECT jsonb_agg(to_jsonb(il) ORDER BY il.id)
          FROM public.invoice_lines AS il
          WHERE il.invoice_id = i.id AND il.company_id = p_company_id
        ), '[]'::jsonb))
        ORDER BY i.issue_date, i.id
      )
      FROM public.invoices AS i WHERE i.company_id = p_company_id
    ), '[]'::jsonb),
    'payments', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(p) || jsonb_build_object('allocations', COALESCE((
          SELECT jsonb_agg(to_jsonb(pa) ORDER BY pa.id)
          FROM public.payment_allocations AS pa
          WHERE pa.payment_id = p.id AND pa.company_id = p_company_id
        ), '[]'::jsonb))
        ORDER BY p.date, p.id
      )
      FROM public.payments AS p WHERE p.company_id = p_company_id
    ), '[]'::jsonb),
    'journal', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(je) || jsonb_build_object('lines', COALESCE((
          SELECT jsonb_agg(to_jsonb(jl) ORDER BY jl.id)
          FROM public.journal_lines AS jl
          WHERE jl.entry_id = je.id AND jl.company_id = p_company_id
        ), '[]'::jsonb))
        ORDER BY je.entry_date, je.id
      )
      FROM public.journal_entries AS je WHERE je.company_id = p_company_id
    ), '[]'::jsonb),
    'items', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(i) || jsonb_build_object('variants', COALESCE((
          SELECT jsonb_agg(to_jsonb(v) ORDER BY v.id)
          FROM public.item_variants AS v
          WHERE v.item_id = i.id AND v.company_id = p_company_id
        ), '[]'::jsonb))
        ORDER BY i.code, i.id
      )
      FROM public.items AS i WHERE i.company_id = p_company_id
    ), '[]'::jsonb),
    'units', COALESCE((
      SELECT jsonb_agg(to_jsonb(u) ORDER BY u.code, u.id)
      FROM public.units_of_measure AS u WHERE u.company_id = p_company_id
    ), '[]'::jsonb),
    'item_groups', COALESCE((
      SELECT jsonb_agg(to_jsonb(g) ORDER BY g.name, g.id)
      FROM public.item_groups AS g WHERE g.company_id = p_company_id
    ), '[]'::jsonb),
    'stock', COALESCE((
      SELECT jsonb_agg(to_jsonb(s) ORDER BY s.item_id, s.variant_id, s.warehouse_id)
      FROM public.stock_on_hand AS s WHERE s.company_id = p_company_id
    ), '[]'::jsonb),
    'movements', COALESCE((
      SELECT jsonb_agg(to_jsonb(sm) ORDER BY sm.movement_date, sm.id)
      FROM public.stock_movements AS sm WHERE sm.company_id = p_company_id
    ), '[]'::jsonb),
    'warehouses', COALESCE((
      SELECT jsonb_agg(to_jsonb(w) ORDER BY w.code, w.id)
      FROM public.warehouses AS w WHERE w.company_id = p_company_id
    ), '[]'::jsonb),
    'work_orders', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(wo) ||
        jsonb_build_object(
          'materials', COALESCE((
            SELECT jsonb_agg(to_jsonb(wm) ORDER BY wm.id)
            FROM public.work_order_materials AS wm
            WHERE wm.work_order_id = wo.id AND wm.company_id = p_company_id
          ), '[]'::jsonb),
          'outputs', COALESCE((
            SELECT jsonb_agg(
              to_jsonb(oo) || jsonb_build_object('variant', (
                SELECT to_jsonb(v)
                FROM public.item_variants AS v
                WHERE v.id = oo.variant_id AND v.company_id = p_company_id
              ))
              ORDER BY oo.id
            )
            FROM public.work_order_outputs AS oo
            WHERE oo.work_order_id = wo.id AND oo.company_id = p_company_id
          ), '[]'::jsonb),
          'costs', COALESCE((
            SELECT jsonb_agg(to_jsonb(wc) ORDER BY wc.id)
            FROM public.work_order_costs AS wc
            WHERE wc.work_order_id = wo.id AND wc.company_id = p_company_id
          ), '[]'::jsonb)
        )
        ORDER BY wo.start_date, wo.id
      )
      FROM public.work_orders AS wo WHERE wo.company_id = p_company_id
    ), '[]'::jsonb),
    'damage_events', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', d.id,
          'movement_date', d.movement_date,
          'total_cost', d.total_cost,
          'reason', d.reason,
          'reversed_at', d.reversed_at
        )
        ORDER BY d.movement_date, d.id
      )
      FROM public.stock_damage_events AS d WHERE d.company_id = p_company_id
    ), '[]'::jsonb),
    'team', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(ep) || jsonb_build_object(
          'profile', (
            SELECT jsonb_build_object(
              'id', p.id,
              'auth_user_id', p.auth_user_id,
              'email', p.email
            )
            FROM public.profiles AS p
            WHERE p.id = ep.profile_id
          ),
          'membership', (
            SELECT jsonb_build_object(
              'user_id', m.user_id,
              'role', m.role,
              'is_active', m.is_active
            )
            FROM public.memberships AS m
            WHERE m.user_id = ep.profile_id
              AND m.company_id = p_company_id
            ORDER BY m.id
            LIMIT 1
          )
        )
        ORDER BY ep.id
      )
      FROM public.employee_profiles AS ep
      WHERE ep.company_id = p_company_id
    ), '[]'::jsonb),
    'settings', COALESCE((
      SELECT jsonb_object_agg(cs.key, cs.value)
      FROM public.company_settings AS cs
      WHERE cs.company_id = p_company_id
    ), '{}'::jsonb),
    'periods', COALESCE((
      SELECT jsonb_agg(to_jsonb(fp) ORDER BY fp.year, fp.month, fp.id)
      FROM public.fiscal_periods AS fp WHERE fp.company_id = p_company_id
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.factory_load_bootstrap(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.factory_load_bootstrap(integer) TO authenticated;
