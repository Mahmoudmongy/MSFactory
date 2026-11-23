-- Enrich imported customer/supplier master data from the known Manager protobuf objects.
-- Only fill empty phone/address fields; never overwrite existing contact details.
create table if not exists public.manager_import_contact_master (
  id bigserial primary key,
  company_id integer not null references public.companies(id) on delete cascade,
  job_id integer not null references public.import_jobs(id) on delete cascade,
  source_object_key text not null,
  source_type_guid text not null,
  source_kind text not null,
  source_name text not null,
  source_code text,
  source_address text,
  source_phone text,
  contact_id integer references public.contacts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(job_id,source_object_key)
);
alter table public.manager_import_contact_master enable row level security;
revoke all on public.manager_import_contact_master from anon,authenticated;
grant select on public.manager_import_contact_master to service_role;

with source_contacts(source_object_key,source_kind,source_name,source_address,source_phone,source_code) as (
 values
 ('23642816-e7de-435a-9038-e12a2ac1f0a0','customer','MS - Factory - مستلزمات','','',null),
 ('d3bc0a96-2608-4078-85ac-301d58d94b3e','customer','احمد الحيوي','بجوار مسجد الهداية - دمنهور - البحيرة','01091106474',null),
 ('9ff07d61-bc0e-4bbd-b006-ddd6d7018862','customer','احمد الدسونسي','ش صوت الحب - مشتل كرم - دمنهور - البحيرة','01094205371',null),
 ('0b15d6f7-a9c6-4b12-a403-626b58a93221','customer','احمد السباخي','ش البنك الاهلي - ايتاي البارود - البحيرة','01002695064',null),
 ('d2de9a37-4d0d-406a-b4fc-f3c178376994','customer','احمد المغربي','','',null),
 ('0823cb6a-7036-45d0-8b18-f6ca6844f2af','customer','الحاج/ يسري "Plaza"','ش المركز - دسوق - كفر الشيخ','01098793565',null),
 ('6ce02f36-ebb2-47d3-9742-5c4cb115b6c7','customer','بدر النشار','ش عبد العزيز - دسوق - كفر الشيخ','01026326958',null),
 ('175d51ac-e92f-463d-b1a2-8f32e0427075','customer','حمادة عقدة','بجوار مسجد الهداية - دمنهور - البحيرة','',null),
 ('4426a211-cb56-4e8f-8851-cdd456809204','customer','خالد فياض','','01064949318',null),
 ('019da222-953d-7375-bcc6-10684277aa5b','customer','عبد الرحمن الجمل','','01142018535',null),
 ('019dc6eb-9449-77a1-aaf1-5ecfa3417e30','customer','كرم سيد','','',null),
 ('f9161940-b23b-4299-b559-ee96e6bd68ec','customer','محمد البطاط " Secret"','ش طور سيناء - دمنهور - البحيرة','01096694499',null),
 ('8397ec26-0a99-4792-b2a9-65aeeef31d47','customer','محمد الزمراني','ش 23 يوليو - دمنهور - البحيرة','01099671244',null),
 ('77e6dd78-1dff-4b0b-bfad-daaa027eae6e','customer','محمد خليل(Mu Store)','الزقازيق طريق موقف المنصوره شارع بيم محل mu','01113396090',null),
 ('351e9a8b-cbd5-4a36-a6c0-0c6053d812fb','customer','محمد شاكر"غاوي خسارة"','ش المركز - دسوق- كفر الشيخ','01015401711',null),
 ('d1049a51-3d81-46b0-b9f5-edc3b2803b13','customer','محمد طعيمة (هارلي)','ابو حمص - البحيرة','01128750623',null),
 ('39f4f2ce-f269-4f31-97d8-a366c79a3100','customer','محمد فياض','المدينة الصناعية - دمنهور - البحيرة','01009498905',null),
 ('e724265f-f59c-4476-94c4-dd6e7e116f2e','customer','مكتب الرحمة','امام بوابة 1 موقف دمنهور - البحيرة','01012624477',null),
 ('c69396f7-938e-4312-90c2-4b120abea356','customer','مكتب خوليو','الزقازيق القوميه شارع مستشفي المعلمين محل خوليو','01113396090',null),
 ('c6017672-e995-4de3-b44e-231d88c50db6','customer','سعد الجندي','ش الجيش اعلى اسماك ادكو ورشيد','',null),
 ('f0525319-3fe5-4dc7-b126-049474b2c0bb','supplier','وجدي جرجس','','','0001'),
 ('be501d36-99cb-4a80-8cc7-f887d6a0d63b','supplier','عبد الرحمن الدهشوري','','','0002'),
 ('79bc56b6-4673-4207-b69e-e9d390329668','supplier','MS Factory','','01011550189','0000'),
 ('f68d052a-ac36-4426-97ff-79099ab594f2','supplier','سعد الجندي"Kinzo"','','01000434880',null),
 ('1701f926-062f-4db7-98f7-45b3cab3d2b1','supplier','الميس تكس','','',null),
 ('835b730d-7816-4a89-9af8-3183e9cb4b5e','supplier','جاري تكس','','',null),
 ('0e4ab37f-e968-4668-926f-fb5dbd5dbd7a','supplier','زكريا زراير','','',null),
 ('b8ac7452-b42a-48ff-8927-2715d959ddab','supplier','مستلزمات','','',null),
 ('6c584b0c-dec4-49e3-b427-b56b4a89b7a1','supplier','شركة الجود تكستايل','','01098145048',null),
 ('125a85f5-0130-4e13-8ad9-eeaa6bf73ea9','supplier','شكري اسعد','','01282005998',null),
 ('f607dc5d-513e-4358-94f5-8a6fc886fd95','supplier','الحمد تكس','','',null),
 ('0984b0d4-fdef-4b90-aad7-2535d9e3c35e','supplier','كرم السيد','','01015211155',null),
 ('5f875f44-ff37-4d3d-8647-0a7a3a6a15cf','supplier','عبد الرحمن الجمل','','01142018535',null),
 ('019d8b49-13d9-746d-b243-e83a101366c9','supplier','علاء صفار','','',null),
 ('01a14165-134b-749b-b8bc-a605f79cc632','supplier','محمد علامة','','01013177707',null)
),
matched as (
 select s.*,c.id contact_id
 from source_contacts s
 left join lateral (
  select ct.id from public.contacts ct
  where ct.company_id=1 and ct.kind=s.source_kind
    and regexp_replace(lower(btrim(ct.name)),'[[:space:]]+',' ','g')
      =regexp_replace(lower(btrim(s.source_name)),'[[:space:]]+',' ','g')
  order by ct.id limit 1
 ) c on true
)
insert into public.manager_import_contact_master(
 company_id,job_id,source_object_key,source_type_guid,source_kind,
 source_name,source_code,source_address,source_phone,contact_id
)
select 1,5,source_object_key,
 case when source_kind='customer' then 'ec37c11e-2b67-49c6-8a58-6eccb7dd75ee'
      else '6d2dc48d-2053-4e45-8330-285ebd431242' end,
 source_kind,source_name,source_code,source_address,source_phone,contact_id
from matched
where exists(
  select 1 from public.import_jobs j
  where j.id=5 and j.company_id=1
)
on conflict(job_id,source_object_key) do update set
 source_name=excluded.source_name,source_code=excluded.source_code,
 source_address=excluded.source_address,source_phone=excluded.source_phone,
 contact_id=excluded.contact_id;

update public.contacts c
set phone=case when nullif(c.phone,'') is null and nullif(m.source_phone,'') is not null
                then m.source_phone else c.phone end,
    address=case when nullif(c.address,'') is null and nullif(m.source_address,'') is not null
                  then m.source_address else c.address end,
    updated_at=now()
from public.manager_import_contact_master m
where m.job_id=5 and m.company_id=1 and m.contact_id=c.id and c.company_id=1;

update public.import_jobs
set report=coalesce(report,'{}'::jsonb) ||
 jsonb_build_object(
  'manager_contact_master',jsonb_build_object(
   'status','partially_decoded',
   'source_contacts',(select count(*) from public.manager_import_contact_master where job_id=5),
   'matched_contacts',(select count(*) from public.manager_import_contact_master where job_id=5 and contact_id is not null),
   'contacts_with_phone',(select count(*) from public.manager_import_contact_master where job_id=5 and contact_id is not null and nullif(source_phone,'') is not null),
   'contacts_with_address',(select count(*) from public.manager_import_contact_master where job_id=5 and contact_id is not null and nullif(source_address,'') is not null),
   'source','MS-Factory.manager Customer and Supplier objects'
  ),
  'financial_import',coalesce(report->'financial_import','{}'::jsonb) ||
   jsonb_build_object(
    'manager_database_semantic_decode','partial_master_data_only',
    'manager_database_note','تم فك بيانات 67 صنفاً من نوع InventoryItem وبيانات 35 جهة اتصال Customer/Supplier (الهاتف والعنوان حيث توفر). بقية أنواع الكائنات والأسعار والباركود ومتغيرات اللون والمقاس لم تُفك دلالياً. الحركات المالية رُحّلت من Book1.xlsx.'
   )
 ),
 updated_at=now()
where id=5 and company_id=1;
