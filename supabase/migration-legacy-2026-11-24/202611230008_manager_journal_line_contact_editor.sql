create or replace function public.update_manager_import_journal_line_contact(
 p_entry_id integer,
 p_line_id integer,
 p_contact_id integer
) returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
 v_uid uuid:=auth.uid();
 v_profile_id integer;
 v_company_id integer;
 v_role text;
 v_line public.journal_lines%rowtype;
begin
 if v_uid is null then raise exception 'يجب تسجيل الدخول أولاً' using errcode='42501'; end if;
 select p.id into v_profile_id from public.profiles p
 where p.auth_user_id=v_uid and p.is_active=true;
 if v_profile_id is null then raise exception 'حساب المستخدم غير مرتبط بملف نشط' using errcode='42501'; end if;
 select je.company_id into v_company_id from public.journal_entries je
 where je.id=p_entry_id and je.source_type='manager_import';
 if v_company_id is null then raise exception 'القيد غير موجود أو ليس قيد Manager مستوردًا'; end if;
 select m.role into v_role from public.memberships m
 where m.company_id=v_company_id and m.user_id=v_profile_id and m.is_active=true limit 1;
 if coalesce(v_role,'') not in ('owner','admin') then
   raise exception 'تعديل الحركات المستوردة متاح لمالك المصنع أو المدير فقط' using errcode='42501';
 end if;
 select * into v_line from public.journal_lines jl
 where jl.id=p_line_id and jl.entry_id=p_entry_id and jl.company_id=v_company_id for update;
 if not found then raise exception 'سطر الحركة غير موجود'; end if;
 if p_contact_id is not null and not exists(
   select 1 from public.contacts c where c.id=p_contact_id and c.company_id=v_company_id and c.is_active=true
 ) then raise exception 'الطرف المختار غير موجود أو غير نشط'; end if;
 update public.journal_lines set contact_id=p_contact_id where id=p_line_id;
 insert into public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
 values('manager_import.journal_line.contact_updated','journal_line',p_line_id,
 'تعديل الطرف المرتبط بسطر قيد مستورد من Manager',
 jsonb_build_object('entry_id',p_entry_id,'old_contact_id',v_line.contact_id,'new_contact_id',p_contact_id)::text,
 v_profile_id,v_company_id,now());
 return jsonb_build_object('success',true,'entry_id',p_entry_id,'line_id',p_line_id,'contact_id',p_contact_id);
end;
$function$;
revoke all on function public.update_manager_import_journal_line_contact(integer,integer,integer) from public;
revoke all on function public.update_manager_import_journal_line_contact(integer,integer,integer) from anon;
grant execute on function public.update_manager_import_journal_line_contact(integer,integer,integer) to authenticated;