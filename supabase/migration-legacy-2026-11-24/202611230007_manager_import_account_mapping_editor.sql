-- Secure, owner/admin-only Manager account mapping editor.
drop policy if exists manager_import_account_maps_select_owner_admin on public.manager_import_account_maps;
create policy manager_import_account_maps_select_owner_admin
on public.manager_import_account_maps for select to authenticated
using (
  exists (
    select 1 from public.memberships m
    join public.profiles p on p.id=m.user_id
    where m.company_id=manager_import_account_maps.company_id
      and p.auth_user_id=auth.uid() and p.is_active=true
      and m.is_active=true and m.role in ('owner','admin')
  )
);
grant select on public.manager_import_account_maps to authenticated;

create or replace function public.save_manager_import_account_maps(p_job_id integer,p_mappings jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_uid uuid:=auth.uid();
  v_profile_id integer;
  v_company_id integer;
  v_role text;
  v_mapping jsonb;
  v_source text;
  v_account_id integer;
  v_map public.manager_import_account_maps%rowtype;
  v_account public.accounts%rowtype;
  v_maps integer:=0;
  v_lines integer:=0;
  v_payments integer:=0;
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول أولاً' using errcode='42501'; end if;
  select id into v_profile_id from public.profiles where auth_user_id=v_uid and is_active=true;
  if v_profile_id is null then raise exception 'حساب المستخدم غير مرتبط بملف مستخدم نشط' using errcode='42501'; end if;
  select company_id into v_company_id from public.import_jobs
    where id=p_job_id and source='manager_local_file' and status='completed';
  if v_company_id is null then raise exception 'عملية استيراد Manager غير موجودة أو لم تعتمد بعد'; end if;
  select role into v_role from public.memberships
    where company_id=v_company_id and user_id=v_profile_id and is_active=true limit 1;
  if coalesce(v_role,'') not in ('owner','admin') then
    raise exception 'مطابقة حسابات Manager متاحة لمالك المصنع أو المدير فقط' using errcode='42501';
  end if;
  if jsonb_typeof(p_mappings)<>'array' then raise exception 'قائمة المطابقة غير صحيحة'; end if;

  for v_mapping in select value from jsonb_array_elements(p_mappings) loop
    v_source:=btrim(coalesce(v_mapping->>'source_name',''));
    v_account_id:=nullif(v_mapping->>'account_id','')::integer;
    if v_source='' or v_account_id is null then raise exception 'اسم الحساب والحساب المقابل مطلوبان'; end if;
    select * into v_map from public.manager_import_account_maps
      where company_id=v_company_id and job_id=p_job_id and source_name=v_source for update;
    if not found then raise exception 'الحساب المصدر غير موجود: %',v_source; end if;
    select * into v_account from public.accounts
      where id=v_account_id and company_id=v_company_id and is_active=true and is_group=false;
    if not found then raise exception 'الحساب المختار غير نشط أو تجميعي: %',v_source; end if;
    if v_account.type<>v_map.account_class then
      raise exception 'نوع الحساب المختار لا يطابق طبيعة الحساب المصدر «%»',v_source using errcode='23514';
    end if;
    update public.manager_import_account_maps set account_id=v_account_id,account_class=v_account.type
      where id=v_map.id;
    v_maps:=v_maps+1;
  end loop;

  with source_lines as (
    select p.record_id entry_id,src.ordinality::integer line_no,map.account_id
    from public.manager_import_postings p
    join public.manager_import_staging s on s.id=p.staging_id and s.job_id=p.job_id and s.company_id=p.company_id
    cross join lateral jsonb_array_elements(s.payload->'lines') with ordinality src(line,ordinality)
    join public.manager_import_account_maps map
      on map.company_id=p.company_id and map.job_id=p.job_id
     and map.source_name=case
       when btrim(coalesce(src.line->>'الحساب',''))='النقد و ما في حكمه'
         and nullif(btrim(src.line->>'حساب بنكي أو نقدي'),'') is not null
       then btrim(src.line->>'حساب بنكي أو نقدي')
       else btrim(coalesce(nullif(src.line->>'الحساب',''),'حساب غير محدد')) end
    where p.company_id=v_company_id and p.job_id=p_job_id and p.record_type='journal'
  ), posted_lines as (
    select jl.id,jl.entry_id,row_number() over(partition by jl.entry_id order by jl.id)::integer line_no
    from public.journal_lines jl join public.journal_entries je on je.id=jl.entry_id
    where jl.company_id=v_company_id and je.company_id=v_company_id and je.source_type='manager_import'
  )
  update public.journal_lines jl set account_id=src.account_id
  from posted_lines pl join source_lines src on src.entry_id=pl.entry_id and src.line_no=pl.line_no
  where jl.id=pl.id and jl.account_id is distinct from src.account_id;
  get diagnostics v_lines=row_count;

  with cash_accounts as (
    select distinct on (p.record_id) p.record_id payment_id,map.account_id
    from public.manager_import_postings p
    join public.manager_import_staging s on s.id=p.staging_id and s.job_id=p.job_id and s.company_id=p.company_id
    cross join lateral jsonb_array_elements(s.payload->'lines') with ordinality src(line,ordinality)
    join public.manager_import_account_maps map
      on map.company_id=p.company_id and map.job_id=p.job_id
     and map.source_name=coalesce(nullif(btrim(src.line->>'حساب بنكي أو نقدي'),''),'النقد و ما في حكمه')
    where p.company_id=v_company_id and p.job_id=p_job_id and p.record_type='payment'
    order by p.record_id,src.ordinality
  )
  update public.payments pay set bank_account_id=c.account_id,updated_at=now()
  from cash_accounts c where pay.id=c.payment_id and pay.company_id=v_company_id
    and pay.bank_account_id is distinct from c.account_id;
  get diagnostics v_payments=row_count;

  insert into public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  values('manager_import.account_maps.updated','manager_import',p_job_id,
    'تحديث مطابقة حسابات Manager وإعادة ربط القيود والسندات',
    jsonb_build_object('maps_updated',v_maps,'journal_lines_updated',v_lines,'payments_updated',v_payments)::text,
    v_profile_id,v_company_id,now());

  update public.import_jobs set report=jsonb_set(coalesce(report,'{}'::jsonb),'{financial_import}',
    coalesce(report->'financial_import','{}'::jsonb)||jsonb_build_object(
      'account_mapping_updated_at',now(),'account_maps_updated',v_maps,
      'journal_lines_remapped',v_lines,'payments_remapped',v_payments),true),
    updated_at=now() where id=p_job_id and company_id=v_company_id;

  return jsonb_build_object('success',true,'maps_updated',v_maps,
    'journal_lines_updated',v_lines,'payments_updated',v_payments);
end;
$function$;

revoke all on function public.save_manager_import_account_maps(integer,jsonb) from public;
revoke all on function public.save_manager_import_account_maps(integer,jsonb) from anon;
grant execute on function public.save_manager_import_account_maps(integer,jsonb) to authenticated;
