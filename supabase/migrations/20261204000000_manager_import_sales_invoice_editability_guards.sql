-- Tighten editability for Manager.io imported sales invoices.
-- Support the dependent-record lookups performed for each imported invoice.
CREATE INDEX IF NOT EXISTS ix_invoice_lines_company_source_line_id
  ON public.invoice_lines (company_id,source_line_id)
  WHERE source_line_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_manager_import_postings_company_record
  ON public.manager_import_postings (company_id,record_type,record_id);
CREATE INDEX IF NOT EXISTS ix_manager_import_postings_company_job_staging_type
  ON public.manager_import_postings (company_id,job_id,staging_id,record_type);

-- Do not advertise a source invoice as editable while a return or dependent
-- invoice line still references it. This is a new migration because the
-- bootstrap_manager_sales_editability migration is already applied remotely.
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
        AND child.status NOT IN ('void','reversed','cancelled')
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.invoice_lines child_line
      WHERE child_line.company_id=p_company_id
        AND child_line.invoice_id<>p_invoice_id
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
