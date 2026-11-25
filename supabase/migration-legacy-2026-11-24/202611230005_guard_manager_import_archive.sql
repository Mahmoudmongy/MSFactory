-- Prevent deleting the Manager source/staging copy until every transaction group is posted.
-- The completion flag is written only by the controlled financial-import RPC.
create or replace function public.archive_manager_import_copy(p_job_id integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_uid uuid := auth.uid();
  v_profile_id integer;
  v_company_id integer;
  v_role text;
  v_status text;
  v_report jsonb;
  v_paths text[];
  v_transaction_count integer := 0;
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;

  select id into v_profile_id
  from public.profiles
  where auth_user_id = v_uid and is_active = true;

  if v_profile_id is null then raise exception 'ملف المستخدم غير موجود أو غير نشط'; end if;

  select j.company_id, j.status, coalesce(j.report,'{}'::jsonb)
    into v_company_id, v_status, v_report
  from public.import_jobs j
  where j.id = p_job_id and j.source = 'manager_local_file'
  for update;

  if v_company_id is null then raise exception 'نسخة الاستيراد غير موجودة'; end if;

  select m.role into v_role
  from public.memberships m
  where m.company_id = v_company_id
    and m.user_id = v_profile_id
    and m.is_active = true
  limit 1;

  if coalesce(v_role,'') not in ('owner','admin') then
    raise exception 'حذف نسخة الاستيراد متاح لمالك المصنع أو المدير فقط';
  end if;

  if v_status = 'running' then
    raise exception 'لا يمكن حذف نسخة استيراد ما زالت قيد التنفيذ';
  end if;

  if coalesce((v_report->>'archived')::boolean,false) then
    return jsonb_build_object('success',true,'already_archived',true,'storage_paths','[]'::jsonb,
      'message','النسخة محذوفة بالفعل والعدادات محفوظة.');
  end if;

  v_transaction_count := coalesce((v_report->'counts'->>'transaction')::integer,0);
  if v_transaction_count > 0
     and coalesce(v_report->'financial_import'->>'status','') <> 'completed' then
    raise exception 'لا يمكن حذف نسخة Manager قبل اكتمال ترحيل ومطابقة جميع الحركات المالية والمخزون والإنتاج. احتفظ بملفات المصدر حتى اعتماد نتيجة الترحيل.';
  end if;

  select coalesce(array_agg(storage_path), array[]::text[])
    into v_paths
  from public.manager_import_source_files
  where company_id = v_company_id and job_id = p_job_id;

  delete from public.manager_import_staging
  where company_id = v_company_id and job_id = p_job_id;

  delete from public.manager_import_source_files
  where company_id = v_company_id and job_id = p_job_id;

  update public.import_jobs
  set report = v_report || jsonb_build_object(
      'archived', true,
      'archived_at', now(),
      'archived_counts', coalesce(v_report->'counts','{}'::jsonb),
      'source_payload_removed', true,
      'storage_cleanup_pending', cardinality(v_paths) > 0
    ),
    updated_at = now()
  where id = p_job_id and company_id = v_company_id;

  return jsonb_build_object(
    'success',true,
    'already_archived',false,
    'storage_paths',to_jsonb(v_paths),
    'counts',coalesce(v_report->'counts','{}'::jsonb),
    'message','تم حذف نسخة البيانات وحفظ العدادات فقط. لم يتم حذف أي بيانات تشغيلية.'
  );
end;
$function$;

revoke all on function public.archive_manager_import_copy(integer) from public;
grant execute on function public.archive_manager_import_copy(integer) to authenticated;
