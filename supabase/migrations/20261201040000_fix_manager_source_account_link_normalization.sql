-- Repair normalization in the Manager source-object to master-record linker.
-- The previous query selected lower(source_name) but grouped by lower(btrim(source_name)),
-- which PostgreSQL rejects because the selected expression is not grouped. Normalize
-- both expressions consistently so the idempotent archive workflow can finish linking.
CREATE OR REPLACE FUNCTION public.link_manager_import_source_objects_to_masters(
  p_company_id integer,
  p_job_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $link$
DECLARE
  v_items integer:=0;
  v_contacts integer:=0;
  v_accounts integer:=0;
BEGIN
  IF coalesce(auth.role(),'') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required for source-object linking' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.import_jobs
    WHERE id=p_job_id AND company_id=p_company_id AND source='manager_local_file'
  ) THEN
    RAISE EXCEPTION 'Manager import job not found' USING ERRCODE='P0002';
  END IF;

  UPDATE public.manager_import_source_objects o
  SET mapped_entity='items',mapped_local_id=m.item_id,mapping_status='matched',
      applied_version=CASE WHEN o.mapped_entity IS DISTINCT FROM 'items' OR o.mapped_local_id IS DISTINCT FROM m.item_id THEN 0 ELSE o.applied_version END,
      applied_at=CASE WHEN o.mapped_entity IS DISTINCT FROM 'items' OR o.mapped_local_id IS DISTINCT FROM m.item_id THEN NULL ELSE o.applied_at END,
      applied_by_profile_id=CASE WHEN o.mapped_entity IS DISTINCT FROM 'items' OR o.mapped_local_id IS DISTINCT FROM m.item_id THEN NULL ELSE o.applied_by_profile_id END
  FROM public.manager_import_item_master m
  WHERE m.company_id=p_company_id AND m.job_id=p_job_id
    AND m.item_id IS NOT NULL
    AND o.company_id=p_company_id AND o.job_id=p_job_id
    AND o.source_type='InventoryItem' AND o.decode_status='decoded'
    AND lower(o.source_object_key::text)=lower(m.source_object_key);
  GET DIAGNOSTICS v_items=ROW_COUNT;

  UPDATE public.manager_import_source_objects o
  SET mapped_entity='contacts',mapped_local_id=m.contact_id,mapping_status='matched',
      applied_version=CASE WHEN o.mapped_entity IS DISTINCT FROM 'contacts' OR o.mapped_local_id IS DISTINCT FROM m.contact_id THEN 0 ELSE o.applied_version END,
      applied_at=CASE WHEN o.mapped_entity IS DISTINCT FROM 'contacts' OR o.mapped_local_id IS DISTINCT FROM m.contact_id THEN NULL ELSE o.applied_at END,
      applied_by_profile_id=CASE WHEN o.mapped_entity IS DISTINCT FROM 'contacts' OR o.mapped_local_id IS DISTINCT FROM m.contact_id THEN NULL ELSE o.applied_by_profile_id END
  FROM public.manager_import_contact_master m
  WHERE m.company_id=p_company_id AND m.job_id=p_job_id
    AND m.contact_id IS NOT NULL
    AND o.company_id=p_company_id AND o.job_id=p_job_id
    AND o.source_type IN ('Customer','Supplier') AND o.decode_status='decoded'
    AND lower(o.source_object_key::text)=lower(m.source_object_key);
  GET DIAGNOSTICS v_contacts=ROW_COUNT;

  UPDATE public.manager_import_source_objects o
  SET mapped_entity='accounts',mapped_local_id=m.account_id,mapping_status='matched',
      applied_version=CASE WHEN o.mapped_entity IS DISTINCT FROM 'accounts' OR o.mapped_local_id IS DISTINCT FROM m.account_id THEN 0 ELSE o.applied_version END,
      applied_at=CASE WHEN o.mapped_entity IS DISTINCT FROM 'accounts' OR o.mapped_local_id IS DISTINCT FROM m.account_id THEN NULL ELSE o.applied_at END,
      applied_by_profile_id=CASE WHEN o.mapped_entity IS DISTINCT FROM 'accounts' OR o.mapped_local_id IS DISTINCT FROM m.account_id THEN NULL ELSE o.applied_by_profile_id END
  FROM (
    SELECT lower(btrim(a.source_name)) AS source_key,min(a.account_id) AS account_id,min(a.account_class) AS account_class
    FROM public.manager_import_account_maps a
    WHERE a.company_id=p_company_id AND a.job_id=p_job_id
    GROUP BY lower(btrim(a.source_name))
    HAVING count(DISTINCT a.account_id)=1
       AND count(DISTINCT lower(btrim(a.source_name)))=1
       AND count(DISTINCT a.account_class)=1
  ) m
  WHERE o.company_id=p_company_id AND o.job_id=p_job_id
    AND o.source_type IN ('BalanceSheetAccount','ProfitAndLossStatementAccount','BankOrCashAccount')
    AND o.decode_status='decoded'
    AND (
      lower(btrim(o.source_label))=m.source_key
      OR lower(btrim(o.source_code))=m.source_key
      OR lower(btrim(o.payload->>'Name'))=m.source_key
      OR lower(btrim(concat_ws(' - ',NULLIF(o.source_code,''),NULLIF(o.payload->>'Name',''))))=m.source_key
    )
    AND (
      (o.source_type='BankOrCashAccount' AND m.account_class='asset')
      OR (o.source_type='BalanceSheetAccount' AND m.account_class IN ('asset','liability','equity'))
      OR (o.source_type='ProfitAndLossStatementAccount' AND m.account_class IN ('income','expense'))
    )
    AND (
      SELECT count(DISTINCT lower(btrim(a2.source_name)))
      FROM public.manager_import_account_maps a2
      WHERE a2.company_id=p_company_id AND a2.job_id=p_job_id
        AND a2.account_id=m.account_id
    )=1
    AND (
      SELECT count(*)
      FROM public.manager_import_source_objects o2
      WHERE o2.company_id=p_company_id AND o2.job_id=p_job_id
        AND o2.source_type IN ('BalanceSheetAccount','ProfitAndLossStatementAccount','BankOrCashAccount')
        AND o2.decode_status='decoded'
        AND (
          lower(btrim(o2.source_label))=m.source_key
          OR lower(btrim(o2.source_code))=m.source_key
          OR lower(btrim(o2.payload->>'Name'))=m.source_key
          OR lower(btrim(concat_ws(' - ',NULLIF(o2.source_code,''),NULLIF(o2.payload->>'Name',''))))=m.source_key
        )
        AND (
          (o2.source_type='BankOrCashAccount' AND m.account_class='asset')
          OR (o2.source_type='BalanceSheetAccount' AND m.account_class IN ('asset','liability','equity'))
          OR (o2.source_type='ProfitAndLossStatementAccount' AND m.account_class IN ('income','expense'))
        )
    )=1;
  GET DIAGNOSTICS v_accounts=ROW_COUNT;

  RETURN jsonb_build_object(
    'success',true,'items_linked',v_items,'contacts_linked',v_contacts,'accounts_linked',v_accounts
  );
END
$link$;

REVOKE ALL ON FUNCTION public.link_manager_import_source_objects_to_masters(integer,integer)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.link_manager_import_source_objects_to_masters(integer,integer)
  TO service_role;
