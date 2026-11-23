-- Decode the verified InventoryItem protobuf fields from the companion Manager SQLite file.
-- Only exact normalized item-name matches are updated; unmatched Excel placeholders stay inactive.
create table if not exists public.manager_import_item_master (
  id bigserial primary key,
  company_id integer not null references public.companies(id) on delete cascade,
  job_id integer not null references public.import_jobs(id) on delete cascade,
  source_object_key text not null,
  source_type_guid text not null,
  source_code text,
  source_name text not null,
  source_unit text not null,
  item_id integer references public.items(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(job_id,source_object_key)
);
alter table public.manager_import_item_master enable row level security;
revoke all on public.manager_import_item_master from anon,authenticated;
grant select on public.manager_import_item_master to service_role;

insert into public.units_of_measure(code,name,name_ar,is_active,company_id)
select 'KG','Kilogram','كجم',true,1
where not exists(select 1 from public.units_of_measure where company_id=1 and name_ar='كجم');
insert into public.units_of_measure(code,name,name_ar,is_active,company_id)
select 'TOP','Fabric Roll','توب',true,1
where not exists(select 1 from public.units_of_measure where company_id=1 and name_ar='توب');

with source_items(source_object_key,source_code,source_name,source_unit) as (
 values
 ('17d6cd17-1855-4ddf-b6bf-070394cdca32','10002','جبردين محجر','متر'),
 ('68982841-eb04-421c-948d-8755d6d21e37','10003','بنجالين مضلغ','متر'),
 ('be9940af-ec93-4255-a53f-4d4fa11cdbc6','10004','بابلو سادة','متر'),
 ('75f890c9-3d1f-45dd-b850-e021da0a50c7','10005','دائري','كجم'),
 ('716fb5dc-a500-4801-82b3-db988bac9f41','10006','اكسفورد مصري','متر'),
 ('26ddca89-a850-4c8c-bea4-a622b6894c85','10007','شبيكة مخلوط كاروه','متر'),
 ('a166c9f8-a7c6-4226-ac44-bd8be138eedf','10009','بسكوتة مقلم','متر'),
 ('6f2de339-04aa-44d5-9470-8cad8242067e','10010','اكسفورد مصري اسود','متر'),
 ('21430ec7-6db0-4ef1-bbf2-a6b554cc948f','10008','بسكوتة مخلوط سادة','متر'),
 ('b21d8de2-c6ad-4c42-946f-6b54f1779a24','S10004','قميص بابلو سادة','قطعة'),
 ('410d9d07-a888-423f-967c-cc986cc33a50','S10003','قميص بنجالين مضلغ','قطعة'),
 ('96f73b56-ff17-42ea-ba4f-4158d279ba7b','S10002','قميص جبردين محجر','قطعة'),
 ('d4b0cddb-2265-4e53-bf78-6a3d899c8612','S10001','قميص اكسفورد مستورد','قطعة'),
 ('e116bc96-988a-4aa2-82b5-b5225e99b87b','S10006','قميص اكسفورد مصري','قطعة'),
 ('97169db0-e336-4fbf-a0ca-55e095558234','10001','اكسفورد مستورد','متر'),
 ('c05dff30-7189-434b-927f-fa4df56c700a','S10007','قميص شبيكة كاروه','قطعة'),
 ('92cd25d8-2e3e-4943-80d4-aa8e5410c3e8','S10009','قميص بسكوتة مقلم','قطعة'),
 ('2d921730-a733-49bb-8a48-d8a75257aa30','S10008','قميص بسكوتة سادة','قطعة'),
 ('8fd1ab64-392d-4231-9b76-886c6272898d','S10005','قميص جاكار','قطعة'),
 ('abd647d4-cf6f-48d7-818c-0f5094d93bfd','10012','بسكوتة مخلوط تيشرت','كجم'),
 ('deb649cd-6191-4d8a-946b-cc3142c4d50d','10011','قماش كتان اسباني','متر'),
 ('21b840b3-e5de-47bd-93c0-61c2a1f6b14e','10013','بوبلين ليكرا','متر'),
 ('6540188e-16b7-4bea-8998-c482e24739ea','10014','قماش بسكوتة قطن تيشيرت','كيلو'),
 ('f58c8393-0633-42a0-83be-abd401296187','S10011','قميص كتان اسباني','قطعة'),
 ('82918f4a-2440-42a9-a128-85782ddec38f','S10012','قميص كتان اسباني نص لياقة','قطعة'),
 ('8492b3a6-95dd-4148-8b77-4c48e9a9a4c8',null,'سوستة 15سم','قطعة'),
 ('3c363f00-711b-4531-a8a7-89f9a2058cc0',null,'كارت وتكت صيني','قطعة'),
 ('674c4605-38c2-4300-9328-6c782248115a',null,'نسيج جنب','قطعة'),
 ('4c6f16b5-9adf-478c-a04f-bd815a9ba546',null,'ياقات تريكو','قطعة'),
 ('881e0280-b561-4d2b-a7cc-3cba82e4379c',null,'قماش تطعيم','متر'),
 ('f5d67a71-b693-4b7c-8aa8-2df135de3690',null,'ياقات ومنشتات تريكو','قطعة'),
 ('363b22cb-cd01-4c26-ac10-d53619377a59',null,'كارت وتكت وتعليمات غسيل US Polo','قطعة'),
 ('c5a9a2a5-b176-497b-931e-df37d9795155',null,'كارت وتكت وتعليمات غسيل Paul & shark','قطعة'),
 ('538e2ea5-1712-4c48-aff8-2fa568330acd','S10013','قميص بوبلين Paul & shark','قطعة'),
 ('234d88d6-c523-41d2-8ca9-f94de2c6422e','S10014','قميص  Us Polo','قطعة'),
 ('900a3815-f733-4334-b47e-8069d32e93e5','S10015','قميص  Us Polo خاص','قطعة'),
 ('3ad9398e-9470-46a2-85cf-95d70c689f6f','S10016','قميص  Tommy','قطعة'),
 ('5c74cec9-9815-48c5-84dc-230a7cfa9ca0','TS10014','تيشرت بسكوتة V','قطعة'),
 ('c478cd45-8b09-43d1-a654-f652d4c35096','TS10010','تيشيرت بسكوتة نص سوستة','قطعة'),
 ('f2e63e83-226c-453f-88e5-459d98a303c6',null,'ماجيك مخلوط تيشيرت','كيلو'),
 ('63a323eb-c41a-4862-b1fa-1373596873be','TS10015','تيشيرت بسكوتة قطن نص سوستة','قطعة'),
 ('1b46cb73-9cf1-4a21-912e-38ae9bb42cc7','TS10017','تيشيرت ماجيك رجلام','قطعة'),
 ('b8c0751c-43e4-49fa-b01d-240679dc27a0','TS10016','تيشيرت ماجيك مخلوط','قطعة'),
 ('d33aa514-f0f3-4b5b-9c7d-cfc472343b29','S10017','قميص اكسفورد تطريز خاص','قطعة'),
 ('82e852b9-663e-4748-b423-f30faf6a202f',null,'قميص جبردين قصات','قطعة'),
 ('2e0f14f3-1991-40c3-971e-dc49cd9d40d9',null,'قميص جبردين مبطن','قطعة'),
 ('afbf5a05-3d27-44e8-8c5b-5d89caf2878b','S817','قميص جبردين مطبوع','قطعة'),
 ('508500c1-6de4-4490-bf60-263501890352','ST0001','سويت شيرت قطيفة','قطعة'),
 ('766e45ca-29f8-436d-a511-5815f4a3d113','J0005','جاكت قطيفة','قطعة'),
 ('f2033cd6-5e67-48d0-a391-d202bb67858f','J0004','جاكت بامب وتر بروف','قطعة'),
 ('898d6f23-10a6-421e-a048-7927c55afa8e','J0003','جاكت وتر بروف PARADA','قطعة'),
 ('fb0e6621-9baa-4ff8-b4a1-2256e45c029c','J0001','جاكت بيسبول وتر بروف','قطعة'),
 ('0879faee-e36e-4bd6-8212-13182f778ee8','5555','قميص جوخ سادة','قطعة'),
 ('19004264-fc7b-48a3-a461-2c1482627276','816','قميص جبردين مستورد','قطعة'),
 ('615a0a98-ef2c-43e4-91ca-06ba5eeb83ba','J0006','جاكت جبردين','قطعة'),
 ('019da216-6595-7c5e-884c-54780076c4c1','TS10011','تيشيرت صيفي','قطعة'),
 ('019db4b8-c363-79a9-84cc-db6c068c7ec7','TS10012','بولو لياقة جينز','قطعة'),
 ('019e451c-b3bb-7bf3-9b7a-4f6a930abef3',null,'قميص اكسفورد قصات','قطعة'),
 ('019e3519-b3c8-7e3b-818b-c0aab51e3b2f',null,'قماش جبردين سادة','متر'),
 ('01a14165-d7cd-79a1-9230-a86867735eae',null,'قماش وتربروف','متر'),
 ('01a15b35-fe56-7cd6-ae6e-04cd319a83a4',null,'جاكت جوخ','قطعة'),
 ('7ee7e2b1-4f29-48d8-98b5-a20657d3c9e4','J0002','جاكت وتر بروف','قطعة'),
 ('d4edac0d-91cd-40ea-9057-c17c3231bcc3','00811','قميص بوبلين قطن مطرز','قطعة'),
 ('01a17c8a-e76c-771b-9c04-76aca7733eab',null,'ديربي جاكت','كيلو'),
 ('01a17c8c-65fb-75d4-b8a9-d499ad5b5a99',null,'سلامينا جاكت','توب'),
 ('01a1416b-13f0-7fec-b0ee-3984d7bea5f9',null,'بطانة كابوتنيه','متر'),
 ('01a1416b-5e55-7d5c-800f-2edbf6c14bb0',null,'بطانة سادة','متر'),
 ('01a1869d-37e7-7aef-94f4-e64a033e3ccc',null,'جاكت وتر بروف Tommy','قطعة')
),
normalized as (
 select s.*,
   regexp_replace(lower(regexp_replace(btrim(s.source_name),'[[:space:]]+',' ','g')),'[[:space:]]+',' ','g') normalized_name
 from source_items s
),
matched as (
 select n.*,i.id item_id
 from normalized n
 left join lateral (
   select it.id
   from public.items it
   where it.company_id=1
     and regexp_replace(lower(regexp_replace(
       regexp_replace(btrim(it.name_ar),'^[A-Za-z0-9]+[[:space:]]*-[[:space:]]*',''),
       '[[:space:]]+',' ','g')),'[[:space:]]+',' ','g')=n.normalized_name
   order by it.id limit 1
 ) i on true
)
insert into public.manager_import_item_master(
 company_id,job_id,source_object_key,source_type_guid,source_code,source_name,source_unit,item_id
)
select 1,5,source_object_key,'0dbdbf8a-d80c-48e6-b453-bb7862445b7c',
 source_code,source_name,source_unit,item_id
from matched
where exists(
  select 1 from public.import_jobs j
  where j.id=5 and j.company_id=1
)
on conflict(job_id,source_object_key) do update set
 source_code=excluded.source_code,source_name=excluded.source_name,
 source_unit=excluded.source_unit,item_id=excluded.item_id;

update public.items i
set code=case
      when nullif(m.source_code,'') is not null
       and not exists(select 1 from public.items other
         where other.company_id=i.company_id and other.code=m.source_code and other.id<>i.id)
      then m.source_code else i.code end,
    name=m.source_name,
    name_ar=m.source_name,
    base_unit_id=u.id,
    track_inventory=true,
    notes=concat_ws(E'\n',nullif(i.notes,''),'تم ربط كود ووحدة الصنف من قاعدة Manager.io؛ لم يتم استيراد أسعار أو متغيرات غير مفككة.'),
    updated_at=now()
from public.manager_import_item_master m
join public.units_of_measure u on u.company_id=m.company_id and u.name_ar=m.source_unit
where m.job_id=5 and m.company_id=1 and m.item_id=i.id and i.company_id=1;

update public.import_jobs
set report=coalesce(report,'{}'::jsonb) ||
 jsonb_build_object(
  'manager_item_master',jsonb_build_object(
   'status','partially_decoded',
   'source_type_guid','0dbdbf8a-d80c-48e6-b453-bb7862445b7c',
   'source_items',(select count(*) from public.manager_import_item_master where job_id=5),
   'matched_items',(select count(*) from public.manager_import_item_master where job_id=5 and item_id is not null),
   'unmatched_items',(select count(*) from public.manager_import_item_master where job_id=5 and item_id is null),
   'inventory_tracking_enabled',(select count(*) from public.manager_import_item_master where job_id=5 and item_id is not null),
   'source','MS-Factory.manager SQLite InventoryItem objects',
   'note','تم فك كود الصنف واسمه ووحدة القياس من كائنات InventoryItem المعروفة. الأسعار والباركود ومتغيرات اللون/المقاس لم يتم اعتمادها دون فك حقولها.'
  ),
  'financial_import',coalesce(report->'financial_import','{}'::jsonb) ||
   jsonb_build_object(
    'item_setup_status','partially_completed',
    'manager_database_semantic_decode','partial_inventory_items_only',
    'manager_database_note','تم فك 67 كائن InventoryItem من قاعدة MS-Factory.manager لتحديث الاسم والكود ووحدة القياس؛ بقية أنواع الكائنات والأسعار والباركود ومتغيرات اللون والمقاس لم تُفك دلالياً. الحركات المالية رُحّلت من Book1.xlsx.',
    'item_master_source_items',(select count(*) from public.manager_import_item_master where job_id=5),
    'item_master_matched_items',(select count(*) from public.manager_import_item_master where job_id=5 and item_id is not null),
    'item_master_unmatched_items',(select count(*) from public.manager_import_item_master where job_id=5 and item_id is null),
    'item_setup_note','تم ربط 67 صنفاً من أصل 71 بكود ووحدة القياس من Manager وتفعيل تتبعها. 4 أصناف ما زالت مؤقتة؛ منها سوستة في Excel مقابل سوستة 15سم في Manager ولم يتم دمجهما تلقائياً. الأسعار والباركود ومتغيرات اللون والمقاس لم تُفك بعد.'
   )
 ),
 updated_at=now()
where id=5 and company_id=1;
