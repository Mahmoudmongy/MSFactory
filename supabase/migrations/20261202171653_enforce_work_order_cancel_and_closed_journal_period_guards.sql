-- Protect cancellation at the database boundary; UI permission checks are not sufficient.
CREATE OR REPLACE FUNCTION public.cancel_work_order(
  p_company_id integer,
  p_work_order_id integer,
  p_reason text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Separate document delete permission is required to cancel a work order'
      USING ERRCODE='42501';
  END IF;

  PERFORM private.assert_manager_work_order_mutable(p_company_id,p_work_order_id);
  RETURN private.cancel_work_order_manager_atomic_internal(p_company_id,p_work_order_id,p_reason);
END
$function$;

REVOKE ALL ON FUNCTION public.cancel_work_order(integer,integer,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_work_order(integer,integer,text) TO authenticated;

-- Prevent edits to a manual journal entry originating in a closed period.
-- Reversal only changes reversed_by_entry_id, so legitimate reversals remain possible.
CREATE OR REPLACE FUNCTION private.prevent_closed_manual_journal_entry_edit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF OLD.source_type='manual'
     AND EXISTS (
       SELECT 1
       FROM public.fiscal_periods AS fp
       WHERE fp.company_id=OLD.company_id
         AND fp.year=extract(year FROM OLD.entry_date)::integer
         AND fp.month=extract(month FROM OLD.entry_date)::integer
         AND fp.status <> 'open'
     ) THEN
    RAISE EXCEPTION 'Cannot edit a journal entry originating in a closed fiscal period'
      USING ERRCODE='55000';
  END IF;
  RETURN NEW;
END
$function$;

REVOKE ALL ON FUNCTION private.prevent_closed_manual_journal_entry_edit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_manual_journal_entry_closed_period ON public.journal_entries;
CREATE TRIGGER guard_manual_journal_entry_closed_period
BEFORE UPDATE OF entry_date,memo,reference
ON public.journal_entries
FOR EACH ROW
EXECUTE FUNCTION private.prevent_closed_manual_journal_entry_edit();
