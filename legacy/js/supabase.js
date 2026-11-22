/**
 * Real Supabase client for the browser.
 *
 * This module deliberately contains no custom password handling, JWT creation,
 * refresh-token table, or API-server proxy. Supabase Auth owns the session and
 * PostgREST + RLS own data access.
 */
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';

const config = window.MSFACTORY_CONFIG || {};
if (!config.supabaseUrl || !config.supabasePublishableKey) {
  throw new Error('إعدادات Supabase العامة غير موجودة. راجع api-config.js');
}

export const supabase = createClient(config.supabaseUrl, config.supabasePublishableKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
  global: { headers: { 'X-Client-Info': 'msfactory-web/1.0' } },
});

const ROLE_PERMISSIONS = {
  owner: ['invoices','customers','suppliers','inventory','production','reports','settings','edit','delete','team'],
  admin: ['invoices','customers','suppliers','inventory','production','reports','settings','edit','delete','team'],
  accountant: ['invoices','customers','suppliers','inventory','production','reports','edit','delete'],
  sales: ['invoices','customers','suppliers','inventory','reports','edit'],
  storekeeper: ['inventory','production','customers','reports','edit'],
  viewer: ['invoices','customers','suppliers','inventory','production','reports'],
  customer: [],
  custom: [],
};

let contextPromise = null;
let bootstrapPromise = null;

function legacyProfile(profile, membership, permissionRows = [], employeeProfile = null) {
  const role = membership.role || 'viewer';
  const allowed = new Set(ROLE_PERMISSIONS[role] || []);
  if (role === 'custom') {
    const grants = new Set((permissionRows || []).filter((row) => row.is_allowed).map((row) => row.permission));
    if (grants.has('invoice:view') || grants.has('payment:view')) allowed.add('invoices');
    if (grants.has('contact:view')) { allowed.add('customers'); allowed.add('suppliers'); }
    if (grants.has('customer:view')) allowed.add('customers');
    if (grants.has('supplier:view')) allowed.add('suppliers');
    const selectedSections = employeeProfile?.permissions?.selected;
    if (Array.isArray(selectedSections)) {
      allowed.delete('customers');
      allowed.delete('suppliers');
      if (selectedSections.includes('cust')) allowed.add('customers');
      if (selectedSections.includes('supp')) allowed.add('suppliers');
    }
    if (grants.has('item:view') || grants.has('stock:view')) allowed.add('inventory');
    if (grants.has('production:view')) allowed.add('production');
    if (grants.has('report:view')) allowed.add('reports');
    if (grants.has('account:manage') || grants.has('settings:manage') || grants.has('journal:manage') || grants.has('period:manage')) allowed.add('settings');
    if ([...grants].some((permission) => permission.endsWith(':manage'))) allowed.add('edit');
    if (grants.has('document:delete')) allowed.add('delete');
  }
  return {
    id: profile.id,
    auth_user_id: profile.auth_user_id,
    created_by: profile.id,
    is_admin: role === 'owner' || role === 'admin',
    role,
    permissions: Object.fromEntries(
      ['invoices','customers','suppliers','inventory','production','reports','settings','edit','delete','team']
        .map((key) => [key, allowed.has(key)]),
    ),
    must_change_password: false,
    username: employeeProfile?.username || profile.email,
    full_name: profile.full_name || profile.email,
  };
}

export async function getCurrentContext({ fresh = false } = {}) {
  if (fresh) contextPromise = null;
  if (contextPromise) return contextPromise;

  contextPromise = (async () => {
    // The browser already restored/validated the session before entering this
    // path. Reading it from the Auth client is local; the following PostgREST
    // requests are still authenticated by the JWT and protected by RLS.
    // Avoid an additional Auth network round trip to call getUser() here.
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const user = session?.user;
    if (!user) throw new Error('جلسة الدخول غير موجودة أو انتهت. سجّل الدخول مرة أخرى.');

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id,auth_user_id,email,full_name,is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.is_active === false) {
      throw new Error('لا يوجد ملف مستخدم نشط مرتبط بحساب Supabase Auth.');
    }

    const { data: memberships, error: membershipError } = await supabase
      .from('memberships')
      .select('id,user_id,company_id,role,is_active,company:companies(id,name,base_currency,country,tax_number,is_active)')
      .eq('user_id', profile.id)
      .eq('is_active', true);
    if (membershipError) throw membershipError;
    const active = (memberships || []).filter((m) => m.company && m.company.is_active !== false);
    if (!active.length) throw new Error('الحساب غير مرتبط بعضوية نشطة في أي شركة.');

    let selected = null;
    try {
      const preferred = localStorage.getItem('msfactory.active-company');
      selected = active.find((m) => String(m.company_id) === String(preferred)) || null;
    } catch (_) {}
    const membership = selected || active[0];
    try { localStorage.setItem('msfactory.active-company', String(membership.company_id)); } catch (_) {}

    const [permissionResult, employeeResult] = await Promise.all([
      supabase.from('membership_permissions').select('permission,is_allowed').eq('membership_id', membership.id),
      supabase.from('employee_profiles').select('username,permissions').eq('company_id', membership.company_id)
        .eq('profile_id', profile.id).maybeSingle(),
    ]);
    if (permissionResult.error) throw permissionResult.error;
    if (employeeResult.error) throw employeeResult.error;

    return {
      user,
      profile,
      memberships: active,
      membership,
      company: membership.company,
      legacyProfile: legacyProfile(profile, membership, permissionResult.data || [], employeeResult.data || null),
    };
  })().catch((error) => {
    contextPromise = null;
    throw error;
  });
  return contextPromise;
}

const BOOTSTRAP_PAGE_SIZE = 1000;
async function rows(table, companyId, select = '*', orderBy = 'id') {
  const all = [];
  for (let from = 0; ; from += BOOTSTRAP_PAGE_SIZE) {
    let query = supabase.from(table).select(select)
      .eq('company_id', companyId).order(orderBy, { ascending: true });
    // Give each page a deterministic tie-breaker. The stock view has no id;
    // its natural key is item + variant + warehouse.
    if (table === 'stock_on_hand') {
      // This is a view with no synthetic id column. Its natural key is
      // item + variant + warehouse, so do not append the generic id sort.
      query = query.order('variant_id', { ascending: true })
        .order('warehouse_id', { ascending: true });
    } else if (orderBy !== 'id') {
      query = query.order('id', { ascending: true });
    }
    const { data, error } = await query.range(from, from + BOOTSTRAP_PAGE_SIZE - 1);
    if (error) throw error;
    const page = data || [];
    all.push(...page);
    if (page.length < BOOTSTRAP_PAGE_SIZE) break;
  }
  return all;
}

/**
 * One startup read, now directly from the new relational schema.
 * RLS remains the security boundary; the company filter is only query scoping.
 */
export function loadBootstrap({ fresh = false } = {}) {
  if (fresh) bootstrapPromise = null;
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const ctx = await getCurrentContext({ fresh });
      const companyId = ctx.company.id;
      const isManager = ctx.legacyProfile.is_admin;

      const [
        accounts, contacts, invoices, payments, journal, items, units, itemGroups, stock,
        movements, warehouses, workOrders, damageEvents, teamRows, settingRows, periods,
      ] = await Promise.all([
        rows('accounts', companyId, '*', 'code'),
        rows('contacts', companyId, '*', 'name'),
        rows('invoices', companyId, '*,lines:invoice_lines(*)', 'issue_date'),
        rows('payments', companyId, '*,allocations:payment_allocations(*)', 'date'),
        rows('journal_entries', companyId, '*,lines:journal_lines(*)', 'entry_date'),
        rows('items', companyId, '*,variants:item_variants(*)', 'code'),
        rows('units_of_measure', companyId, '*', 'code'),
        rows('item_groups', companyId, '*', 'name'),
        rows('stock_on_hand', companyId, '*', 'item_id'),
        rows('stock_movements', companyId, '*', 'movement_date'),
        rows('warehouses', companyId, '*', 'code'),
        rows('work_orders', companyId, '*,materials:work_order_materials(*),outputs:work_order_outputs(*,variant:item_variants(*)),costs:work_order_costs(*)', 'start_date'),
        rows('stock_damage_events', companyId, 'id,movement_date,total_cost,reason,reversed_at', 'movement_date'),
        (async () => {
          const employeeRows = await rows('employee_profiles', companyId, '*', 'id');
          const profileIds = [...new Set(employeeRows.map((row) => row.profile_id).filter(Boolean))];
          let profiles = [];
          let membershipsForEmployees = [];
          if (profileIds.length) {
            const [{ data: profileRows, error: profileError }, { data: memberRows, error: memberError }] = await Promise.all([
              supabase.from('profiles').select('id,auth_user_id,email').in('id', profileIds),
              supabase.from('memberships').select('user_id,role,is_active')
                .eq('company_id', companyId).in('user_id', profileIds),
            ]);
            if (profileError) throw profileError;
            if (memberError) throw memberError;
            profiles = profileRows || [];
            membershipsForEmployees = memberRows || [];
          }
          if (isManager) {
            await Promise.all(employeeRows.map(async (row) => {
              if (!row.id_image_path) return;
              const { data } = await supabase.storage.from('employee-documents')
                .createSignedUrl(row.id_image_path, 3600);
              row.id_image_url = data?.signedUrl || '';
            }));
          }
          const profileById = new Map(profiles.map((row) => [row.id, row]));
          const membershipByUser = new Map(membershipsForEmployees.map((row) => [row.user_id, row]));
          return employeeRows.map((row) => ({
            ...row,
            profile: profileById.get(row.profile_id) || null,
            membership: membershipByUser.get(row.profile_id) || null,
          }));
        })(),
        rows('company_settings', companyId, 'key,value', 'key'),
        rows('fiscal_periods', companyId, '*', 'year'),
      ]);

      const settings = Object.fromEntries((settingRows || []).map((row) => [row.key, row.value]));
      const team = (teamRows || []).map((employee) => ({
        id: employee.id,
        user_id: employee.profile_id,
        auth_user_id: employee.profile?.auth_user_id || null,
        email: employee.profile?.email || '',
        full_name: employee.full_name || employee.profile?.email || '',
        username: employee.username || '',
        phone1: employee.phone1 || '',
        phone2: employee.phone2 || '',
        governorate: employee.governorate || '',
        city: employee.city || '',
        address: employee.address || '',
        id_image_path: employee.id_image_path || '',
        id_image_url: employee.id_image_url || '',
        permissions: employee.permissions || {},
        is_active: employee.is_active !== false,
        role: employee.membership?.role || (employee.profile_id ? 'custom' : 'employee'),
      }));

      return {
        accounts, contacts, invoices, payments, journal, items, units, item_groups:itemGroups, stock,
        movements, warehouses, work_orders: workOrders, damage_events: damageEvents, team, settings, periods,
        roles: Object.keys(ROLE_PERMISSIONS).filter((value) => value !== 'custom').map((value) => ({ value, label: value })),
        session: {
          user: { id: ctx.profile.id, email: ctx.profile.email, full_name: ctx.profile.full_name },
          memberships: [{ company: ctx.company, role: ctx.membership.role }],
        },
      };
    })().catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }
  return bootstrapPromise.then((data) => ({ data, error: null }), (error) => ({ data: null, error }));
}

function parseBody(options) {
  if (!options?.body) return {};
  if (typeof options.body === 'string') {
    try { return JSON.parse(options.body); } catch (_) { return {}; }
  }
  return options.body;
}

function result(data, error = null) { return { data: data ?? null, error }; }
function fail(error) {
  const wrapped = error instanceof Error ? error : new Error(String(error?.message || error));
  if (!wrapped.status && ['23503','23505'].includes(error?.code)) wrapped.status = 409;
  if (!wrapped.status && error?.code === '42501') wrapped.status = 403;
  return result(null, wrapped);
}

/**
 * Compatibility surface for the legacy save handlers. All writes go through
 * Supabase PostgREST or a PostgreSQL RPC; no HTTP request reaches FastAPI.
 */
export async function apiJson(path, options = {}) {
  try {
    const ctx = await getCurrentContext();
    const companyId = ctx.company.id;
    const body = parseBody(options);
    const method = String(options.method || 'GET').toUpperCase();
    let match;
    const routePath=String(path).split('?')[0];
    const queryParams=new URLSearchParams(String(path).split('?')[1]||'');

    if (path === '/contacts' && method === 'POST') {
      const {data,error}=await supabase.rpc('create_contact',{
        p_company_id:companyId,p_payload:{
          ...body,kind:body.kind || 'customer',name:body.name || '',email:body.email || '',
          phone:body.phone || '',address:body.address || '',tax_number:body.tax_number || '',
          governorate:body.governorate || '',city:body.city || '',
          trade_type:body.trade_type === 'w' ? 'w' : 'r',
          portal_user_id:body.portal_user_id || null,credit_limit:Number(body.credit_limit) || 0,
          payment_terms_days:Number(body.payment_terms_days) || 30,is_active:body.is_active !== false,
        },
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/contacts\/(\d+)$/)) && method === 'PATCH') {
      const {data,error}=await supabase.rpc('update_contact',{
        p_company_id:companyId,p_contact_id:Number(match[1]),p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/contacts\/(\d+)$/)) && method === 'DELETE') {
      const {data,error}=await supabase.rpc('delete_contact',{
        p_company_id:companyId,p_contact_id:Number(match[1]),
      });
      if(error) throw error;
      return result(data);
    }
    if (path === '/inventory/units' && method === 'GET') {
      return result(await rows('units_of_measure',companyId,'*','code'));
    }
    if (path === '/inventory/units' && method === 'POST') {
      const {data,error}=await supabase.rpc('create_unit',{p_company_id:companyId,p_payload:body});
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/units\/(\d+)$/)) && method === 'PATCH') {
      const {data,error}=await supabase.rpc('update_unit',{p_company_id:companyId,p_unit_id:Number(match[1]),p_payload:body});
      if(error) throw error;
      return result(data);
    }
    if (path === '/inventory/groups' && method === 'GET') {
      return result(await rows('item_groups',companyId,'*','name'));
    }
    if (path === '/inventory/groups' && method === 'POST') {
      const {data,error}=await supabase.rpc('create_item_group',{p_company_id:companyId,p_payload:body});
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/groups\/(\d+)$/)) && method === 'PATCH') {
      const {data,error}=await supabase.rpc('update_item_group',{p_company_id:companyId,p_group_id:Number(match[1]),p_payload:body});
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/groups\/(\d+)$/)) && method === 'DELETE') {
      const {data,error}=await supabase.rpc('delete_item_group',{p_company_id:companyId,p_group_id:Number(match[1])});
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/items\/(\d+)\/variants\/(\d+)$/)) && method === 'PATCH') {
      const {data,error}=await supabase.rpc('update_item_variant',{
        p_company_id:companyId,p_item_id:Number(match[1]),p_variant_id:Number(match[2]),p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if (path === '/inventory/warehouses' && method === 'POST') {
      const code = body.code || ('WH-' + crypto.randomUUID().slice(0, 8).toUpperCase());
      const {data,error}=await supabase.rpc('create_warehouse',{
        p_company_id:companyId,p_payload:{
          ...body,code,name:body.name || '',name_ar:body.name_ar || body.name || '',
          parent_id:body.parent_id || null,is_group:Boolean(body.is_group),
          address:body.address || '',notes:body.notes || '',is_active:body.is_active !== false,
          kind:body.kind || '',
        },
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/warehouses\/(\d+)$/)) && method === 'PATCH') {
      const {data,error}=await supabase.rpc('update_warehouse',{
        p_company_id:companyId,p_warehouse_id:Number(match[1]),p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/warehouses\/(\d+)$/)) && method === 'DELETE') {
      const {data,error}=await supabase.rpc('delete_warehouse',{
        p_company_id:companyId,p_warehouse_id:Number(match[1]),
      });
      if(error) throw error;
      return result(data);
    }
    if (path === '/inventory/items' && method === 'POST') {
      const { data, error } = await supabase.rpc('create_item_with_variants', {
        p_company_id: companyId, p_payload: body,
      });
      if (error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/items\/(\d+)\/variants$/)) && method === 'POST') {
      const {data,error}=await supabase.rpc('add_item_variant',{
        p_company_id:companyId,p_item_id:Number(match[1]),p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/damage-events\/(\d+)\/reverse$/)) && method === 'POST') {
      const {data,error}=await supabase.rpc('reverse_inventory_damage',{
        p_company_id:companyId,p_event_id:Number(match[1]),
      });
      if(error) throw error;
      return result(data);
    }
    if (path === '/inventory/damage-events' && method === 'GET') {
      return result(await rows('stock_damage_events', companyId, '*,item:items(name),source_warehouse:warehouses!stock_damage_events_source_warehouse_id_fkey(name)', 'movement_date'));
    }
    if (path === '/inventory/movements/manual' && method === 'POST') {
      const {data,error}=await supabase.rpc('record_manual_stock_movement',{
        p_company_id:companyId,p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if (path === '/inventory/movements/damage' && method === 'POST') {
      const { data, error } = await supabase.rpc('record_inventory_damage', {
        p_company_id: companyId, p_payload: body,
      });
      if (error) throw error;
      return result(data);
    }
    if (path === '/production/work-orders' && method === 'POST') {
      const {data,error}=await supabase.rpc('create_work_order',{p_company_id:companyId,p_payload:body});
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/production\/work-orders\/(\d+)\/costs$/)) && method === 'POST') {
      const {data,error}=await supabase.rpc('add_work_order_cost',{
        p_company_id:companyId,p_work_order_id:Number(match[1]),p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/production\/work-orders\/(\d+)\/start$/)) && method === 'POST') {
      const {data,error}=await supabase.rpc('start_work_order',{p_company_id:companyId,p_work_order_id:Number(match[1])});
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/production\/work-orders\/(\d+)\/complete$/)) && method === 'POST') {
      const {data,error}=await supabase.rpc('complete_work_order',{p_company_id:companyId,p_work_order_id:Number(match[1]),p_payload:body});
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/production\/work-orders\/(\d+)\/cancel$/)) && method === 'POST') {
      const {data,error}=await supabase.rpc('cancel_work_order',{p_company_id:companyId,p_work_order_id:Number(match[1]),p_reason:body.reason || ''});
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/inventory\/items\/(\d+)$/)) && method === 'PATCH') {
      const {data,error}=await supabase.rpc('update_item',{
        p_company_id:companyId,p_item_id:Number(match[1]),p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if (path === '/accounts' && method === 'POST') {
      const {data,error}=await supabase.rpc('create_account',{
        p_company_id:companyId,p_payload:{
          ...body,name:body.name || '',name_ar:body.name_ar || body.name || '',
          is_group:Boolean(body.is_group),is_active:body.is_active !== false,
          currency:body.currency || ctx.company.base_currency || 'EGP',description:body.description || '',
        },
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/accounts\/(\d+)$/)) && method === 'PATCH') {
      const {data,error}=await supabase.rpc('update_account',{
        p_company_id:companyId,p_account_id:Number(match[1]),p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/accounts\/(\d+)$/)) && method === 'DELETE') {
      const {data,error}=await supabase.rpc('delete_account',{
        p_company_id:companyId,p_account_id:Number(match[1]),
      });
      if(error) throw error;
      return result(data);
    }
    if (path === '/invoice-returns' && method === 'POST') {
      const { data, error } = await supabase.rpc('create_invoice_return', {
        p_company_id: companyId, p_payload: body,
      });
      if (error) throw error;
      return result(data);
    }
    if (path === '/invoices' && method === 'POST') {
      const { data, error } = await supabase.rpc('create_invoice_draft', {
        p_company_id: companyId, p_payload: body,
      });
      if (error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/invoices\/(\d+)$/)) && method === 'PATCH') {
      const { data, error } = await supabase.rpc('update_invoice_draft', {
        p_company_id: companyId, p_invoice_id: Number(match[1]), p_payload: body,
      });
      if (error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/invoices\/(\d+)\/void$/)) && method === 'POST') {
      const { data, error } = await supabase.rpc('void_invoice', {
        p_company_id: companyId,
        p_invoice_id: Number(match[1]),
        p_payload: body || {},
      });
      if (error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/invoices\/(\d+)\/issue$/)) && method === 'POST') {
      const { data, error } = await supabase.rpc('issue_invoice', {
        p_company_id: companyId, p_invoice_id: Number(match[1]),
      });
      if (error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/invoices\/(\d+)$/)) && method === 'DELETE') {
      const { data, error } = await supabase.rpc('delete_invoice_draft', {
        p_company_id: companyId, p_invoice_id: Number(match[1]),
      });
      if (error) throw error;
      return result(data);
    }
    if (path === '/journal' && method === 'POST') {
      const { data, error } = await supabase.rpc('post_journal_entry', {
        p_company_id: companyId,
        p_entry_date: body.entry_date,
        p_memo: body.memo || '',
        p_lines: body.lines || [],
        p_idempotency_key: body.idempotency_key,
        p_reference: body.reference || null,
      });
      if (error) throw error;
      return result(data);
    }
    if (path === '/inventory/movements/damage' && method === 'POST') {
      const { data, error } = await supabase.rpc('record_inventory_damage', {
        p_company_id: companyId, p_payload: body,
      });
      if (error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/payments\/(\d+)\/reverse$/)) && method === 'POST') {
      const { data, error } = await supabase.rpc('reverse_payment', {
        p_company_id: companyId,
        p_payment_id: Number(match[1]),
        p_payload: body || {},
      });
      if (error) throw error;
      return result(data);
    }
    if (path === '/payments/batch' && method === 'POST') {
      const { data, error } = await supabase.rpc('create_payment_batch', {
        p_company_id: companyId, p_payload: body,
      });
      if (error) throw error;
      return result(data);
    }
    if (path === '/payments' && method === 'POST') {
      const { data, error } = await supabase.rpc('create_payment', {
        p_company_id: companyId, p_payload: body,
      });
      if (error) throw error;
      return result(data);
    }
    if (path === '/employee-profiles' && method === 'GET') {
      const employeeRows = await rows('employee_profiles',companyId,'*','id');
      const profileIds = [...new Set(employeeRows.map((row) => row.profile_id).filter(Boolean))];
      let profiles = [];
      let membershipsForEmployees = [];
      if(profileIds.length){
        const [{data:profileRows,error:profileError},{data:memberRows,error:memberError}] = await Promise.all([
          supabase.from('profiles').select('id,auth_user_id,email').in('id',profileIds),
          supabase.from('memberships').select('user_id,role,is_active').eq('company_id',companyId).in('user_id',profileIds),
        ]);
        if(profileError) throw profileError;
        if(memberError) throw memberError;
        profiles=profileRows||[];
        membershipsForEmployees=memberRows||[];
      }
      const profileById=new Map(profiles.map((row)=>[row.id,row]));
      const membershipByUser=new Map(membershipsForEmployees.map((row)=>[row.user_id,row]));
      const joined=employeeRows.map((row)=>{
        const profile=profileById.get(row.profile_id)||null;
        const membership=membershipByUser.get(row.profile_id)||null;
        return {
          ...row,profile,membership,
          auth_user_id:profile?.auth_user_id||null,
          email:profile?.email||'',
          role:membership?.role||(row.profile_id?'custom':'employee'),
        };
      });
      if(ctx.legacyProfile?.is_admin){
        await Promise.all(joined.map(async(row)=>{
          if(!row.id_image_path)return;
          const {data}=await supabase.storage.from('employee-documents').createSignedUrl(row.id_image_path,3600);
          row.id_image_url=data?.signedUrl||'';
        }));
      }
      return result(joined);
    }
    if (path === '/employee-profiles' && method === 'POST') {
      const {data,error}=await supabase.rpc('create_employee_profile',{
        p_company_id:companyId,p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }
    if ((match = path.match(/^\/employee-profiles\/(\d+)$/)) && method === 'PATCH') {
      const {data,error}=await supabase.rpc('update_employee_profile',{
        p_company_id:companyId,p_employee_id:Number(match[1]),p_payload:body,
      });
      if(error) throw error;
      return result(data);
    }

    if ((match = path.match(/^\/fiscal-periods\/(\d{4})\/(\d{1,2})$/)) && method === 'POST') {
      const { data, error } = await supabase.rpc('set_fiscal_period_status', {
        p_company_id: companyId,
        p_year: Number(match[1]),
        p_month: Number(match[2]),
        p_status: body.status,
      });
      if (error) throw error;
      return result(data);
    }
    if (path === '/settings' && method === 'PATCH') {
      const settings = body.settings || {};
      const values = Object.entries(settings).map(([key, value]) => ({
        company_id: companyId, key, value: String(value ?? ''),
      }));
      if (values.length) {
        const { error } = await supabase.from('company_settings')
          .upsert(values, { onConflict: 'company_id,key' });
        if (error) throw error;
      }
      return result({ success: true });
    }
    if (method === 'GET' && routePath === '/reports/trial-balance') {
      const {data,error}=await supabase.rpc('get_trial_balance',{
        p_company_id:companyId,p_start_date:queryParams.get('start')||null,
        p_end_date:queryParams.get('end')||new Date().toISOString().slice(0,10),
      });
      if(error) throw error;
      return result(data);
    }
    if (method === 'GET' && routePath === '/reports/profit-loss') {
      const {data,error}=await supabase.rpc('get_profit_loss',{
        p_company_id:companyId,p_start_date:queryParams.get('start')||null,
        p_end_date:queryParams.get('end')||new Date().toISOString().slice(0,10),
      });
      if(error) throw error;
      return result(data);
    }
    if (method === 'GET' && routePath === '/reports/balance-sheet') {
      const {data,error}=await supabase.rpc('get_balance_sheet',{
        p_company_id:companyId,p_as_of:queryParams.get('as_of')||new Date().toISOString().slice(0,10),
      });
      if(error) throw error;
      return result(data);
    }
    if (method === 'GET' && routePath === '/reports/stock-valuation') {
      const {data,error}=await supabase.rpc('get_stock_valuation',{
        p_company_id:companyId,p_warehouse_id:Number(queryParams.get('warehouse_id'))||null,
        p_item_id:Number(queryParams.get('item_id'))||null,
      });
      if(error) throw error;
      return result(data);
    }
    return fail(new Error('هذه العملية لم تُنقل بعد إلى Supabase: ' + method + ' ' + path));
  } catch (error) {
    return fail(error);
  }
}

export default supabase;
