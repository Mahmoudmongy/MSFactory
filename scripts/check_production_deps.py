"""Report whether the objects update_payment_batch depends on exist in production."""
import json
import os
import urllib.request

API = f"https://api.supabase.com/v1/projects/{os.environ['REF']}/database/query"

SQL = """
select 'private.has_permission' as dep,
       (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
         where n.nspname='private' and p.proname='has_permission')::text as found
union all
select 'private.update_payment_batch_screen_internal',
       (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
         where n.nspname='private' and p.proname='update_payment_batch_screen_internal')::text
union all
select 'table public.payments',
       (select count(*) from information_schema.tables
         where table_schema='public' and table_name='payments')::text
union all
select 'table public.idempotency_keys',
       (select count(*) from information_schema.tables
         where table_schema='public' and table_name='idempotency_keys')::text
union all
select 'grantees on public.update_payment_batch',
       coalesce((select string_agg(distinct grantee, ',')
         from information_schema.routine_privileges
         where routine_schema='public' and routine_name='update_payment_batch'), 'none');
"""

req = urllib.request.Request(API, data=json.dumps({"query": SQL}).encode(), method="POST")
req.add_header("Authorization", f"Bearer {os.environ['SUPABASE_ACCESS_TOKEN']}")
req.add_header("Content-Type", "application/json")
with urllib.request.urlopen(req, timeout=60) as r:
    for row in json.loads(r.read().decode()):
        print(f"{row['dep']:48} -> {row['found']}")
