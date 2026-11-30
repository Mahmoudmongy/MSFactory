/**
 * Real Supabase client for the browser.
 *
 * This module deliberately contains no custom password handling, JWT creation,
 * refresh-token table, or API-server proxy. Supabase Auth owns the session and
 * PostgREST + RLS own data access.
 */
import { createClient } from '../vendor/supabase-js.mjs';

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

const readonlyWriteError = () => new Error('معاينة Production للقراءة فقط؛ تم منع عملية الكتابة.');
const primaryRpc = supabase.rpc.bind(supabase);
supabase.rpc = (...args) => window.MSFACTORY_PRODUCTION_READ_ONLY === true
  ? Promise.resolve({ data: null, error: readonlyWriteError() })
  : primaryRpc(...args);

const primaryStorageFrom = supabase.storage.from.bind(supabase.storage);
supabase.storage.from = (bucket) => {
  const bucketClient = primaryStorageFrom(bucket);
  const writeMethods = new Set(['upload','uploadToSignedUrl','createSignedUploadUrl','update','remove','move','copy']);
  return new Proxy(bucketClient, {
    get(target, property) {
      const value = Reflect.get(target, property, target);
      if (writeMethods.has(String(property))) {
        return (...args) => window.MSFACTORY_PRODUCTION_READ_ONLY === true
          ? Promise.resolve({ data: null, error: readonlyWriteError() })
          : value.apply(target, args);
      }
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
};

const primaryFunctionInvoke = supabase.functions.invoke.bind(supabase.functions);
supabase.functions.invoke = (...args) => window.MSFACTORY_PRODUCTION_READ_ONLY === true
  ? Promise.resolve({ data: null, error: readonlyWriteError() })
  : primaryFunctionInvoke(...args);


// A separate Auth session is used only to obtain a Production JWT for the
// isolated GET-only API. The ordinary Preview client remains attached to Test.
const productionReadOnlyClient = config.productionReadOnlyUrl && config.productionReadOnlyPublishableKey
  ? createClient(config.productionReadOnlyUrl, config.productionReadOnlyPublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
        storageKey: 'msfactory-production-readonly-auth',
      },
      global: { headers: { 'X-Client-Info': 'msfactory-preview-readonly/1.0' } },
    })
  : null;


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

/**
 * Sign employee document paths in one Storage request rather than one request
 * per employee. Deduplicating paths also avoids repeated signatures for shared
 * document objects. The image URLs are short-lived and never persisted.
 */
async function attachEmployeeDocumentUrls(storageClient, employees) {
  const paths = [...new Set((employees || [])
    .map((employee) => String(employee?.id_image_path || '').trim())
    .filter(Boolean))];
  if (!paths.length) return;

  const { data, error } = await storageClient
    .from('employee-documents')
    .createSignedUrls(paths, 3600);
  if (error) {
    console.warn('Employee document URL signing failed:', error);
    return;
  }

  const urls = new Map((data || [])
    .filter((entry) => entry?.path && entry?.signedUrl)
    .map((entry) => [entry.path, entry.signedUrl]));
  for (const employee of employees || []) {
    employee.id_image_url = urls.get(String(employee?.id_image_path || '').trim()) || '';
  }
}

async function productionReadOnlyRequest(resource = 'bootstrap', params = {}) {
  if (!productionReadOnlyClient || !config.productionReadOnlyApiUrl) {
    throw new Error('واجهة قراءة Production غير مهيأة في إعدادات المعاينة.');
  }
  const { data: { session }, error: sessionError } = await productionReadOnlyClient.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session?.access_token) throw new Error('سجّل الدخول إلى Production من إعدادات المعاينة أولاً.');

  const endpoint = new URL(config.productionReadOnlyApiUrl);
  if (resource && resource !== 'bootstrap') endpoint.searchParams.set('resource', resource);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== null && value !== undefined && String(value) !== '') endpoint.searchParams.set(key, String(value));
  }
  const preferredCompany = localStorage.getItem('msfactory.production-active-company');
  if (preferredCompany && !endpoint.searchParams.has('company_id')) endpoint.searchParams.set('company_id', preferredCompany);

  const response = await fetch(endpoint.toString(), {
    method: 'GET',
    headers: {
      apikey: config.productionReadOnlyPublishableKey,
      Authorization: 'Bearer ' + session.access_token,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });
  let payload = {};
  try { payload = await response.json(); } catch (_) {}
  if (!response.ok) throw new Error(payload.error || 'تعذر قراءة بيانات Production (' + response.status + ').');
  if (resource === 'employee-profiles' && window.__factoryAuthProfile?.is_admin && Array.isArray(payload.data)) {
    await attachEmployeeDocumentUrls(productionReadOnlyClient.storage, payload.data);
  }
  return payload;
}

window.factoryProductionReadOnlyRequest = productionReadOnlyRequest;
window.factoryConnectProductionReadOnly = async (username, password) => {
  if (!productionReadOnlyClient || !config.productionUsernameLoginUrl) {
    throw new Error('إعداد تسجيل الدخول إلى Production غير مكتمل.');
  }
  const cleanUsername = String(username || '').trim().toLowerCase();
  if (!cleanUsername || !password) throw new Error('أدخل اسم المستخدم وكلمة المرور الخاصة بحساب Production.');
  const login = await fetch(config.productionUsernameLoginUrl, {
    method: 'POST',
    headers: { apikey: config.productionReadOnlyPublishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: cleanUsername, password: String(password) }),
    cache: 'no-store',
  });
  let loginPayload = {};
  try { loginPayload = await login.json(); } catch (_) {}
  if (!login.ok || !loginPayload.success || !loginPayload.session?.access_token || !loginPayload.session?.refresh_token) {
    throw new Error(loginPayload.error || 'تعذر تسجيل الدخول إلى حساب Production.');
  }
  const { error } = await productionReadOnlyClient.auth.setSession(loginPayload.session);
  if (error) throw error;
  try {
    const verified = await productionReadOnlyRequest('bootstrap');
    if (!verified?.data || !Array.isArray(verified.data.accounts) || !verified.context?.membership) {
      throw new Error('استجابة واجهة Production غير مكتملة.');
    }
    window.MSFACTORY_PRODUCTION_READ_ONLY = true;
    window.__factoryProductionBootstrapData = verified.data;
    return verified;
  } catch (error) {
    await productionReadOnlyClient.auth.signOut();
    throw error;
  }
};
window.factoryDisconnectProductionReadOnly = async () => {
  if (productionReadOnlyClient) await productionReadOnlyClient.auth.signOut();
  window.MSFACTORY_PRODUCTION_READ_ONLY = false;
  window.__factoryProductionBootstrapData = null;
  bootstrapPromise = null;
};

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
    const screenAccess = employeeProfile?.permissions?.screen_access;
    if (screenAccess && typeof screenAccess === 'object') {
      if (['bank','coa','je','set'].some((screen) => ['read','write'].includes(screenAccess[screen]))) {
        allowed.add('settings');
      }
      if (['read','write'].includes(screenAccess.emp)) allowed.add('team');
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
    permissions: {
      ...Object.fromEntries(
        ['invoices','customers','suppliers','inventory','production','reports','settings','edit','delete','team']
          .map((key) => [key, allowed.has(key)]),
      ),
      screen_access: employeeProfile?.permissions?.screen_access &&
        typeof employeeProfile.permissions.screen_access === 'object'
        ? employeeProfile.permissions.screen_access : null,
    },
    must_change_password: false,
    username: employeeProfile?.username || profile.username || '',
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

    // Reuse the short-lived context returned by the preview login endpoint.
    // This is a client bootstrap optimization only; RLS remains the authority
    // for every business-data read and write.
    try {
      const cached = JSON.parse(sessionStorage.getItem('msfactory.preview-auth-context') || 'null');
      const ageMs = cached ? Date.now() - Number(cached.savedAt || 0) : Infinity;
      const activeCompany = localStorage.getItem('msfactory.active-company') || '';
      const c = cached?.context;
      if (cached?.userId === user.id && ageMs >= 0 && ageMs < 120000 &&
          String(cached.companyId) === String(c?.company?.id) &&
          (!activeCompany || String(activeCompany) === String(cached.companyId)) &&
          c?.profile?.auth_user_id === user.id && c?.membership?.id && c?.company?.id) {
        return {
          user,
          profile: c.profile,
          memberships: Array.isArray(c.memberships) ? c.memberships : [c.membership],
          membership: c.membership,
          company: c.company,
          legacyProfile: legacyProfile(c.profile, c.membership, c.permissionRows || [], c.employeeProfile || null),
        };
      }
      if (cached) sessionStorage.removeItem('msfactory.preview-auth-context');
    } catch (_) {
      try { sessionStorage.removeItem('msfactory.preview-auth-context'); } catch (_) {}
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id,auth_user_id,email,username,full_name,is_active')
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

// This page size applies to direct table reads below. The factory_load_bootstrap
// RPC is a separate full-company JSON read and currently has no per-collection
// pagination; see docs/UI-PERFORMANCE-AUDIT-2026-11-26.md.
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
 * One full-company bootstrap read per app session, now directly from the
 * relational schema. Explicit sync and failed-write reconciliation can force
 * another full read. The SQL RPC currently returns unpaginated collections.
 * RLS remains the security boundary; the company filter is only query scoping.
 */
export function loadBootstrap({ fresh = false } = {}) {
  if (fresh) bootstrapPromise = null;
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const ctx = await getCurrentContext({ fresh });
      const productionSessionResult = productionReadOnlyClient
        ? await productionReadOnlyClient.auth.getSession() : { data: { session: null } };
      if (productionSessionResult?.error) throw productionSessionResult.error;
      const productionSession = productionSessionResult?.data?.session;
      if (productionSession?.access_token) {
        const rpcStartedAt = performance.now();
        const payload = await productionReadOnlyRequest('bootstrap');
        const bootstrapData = payload.data;
        const productionContext = payload.context;
        if (!bootstrapData || !Array.isArray(bootstrapData.accounts) || !productionContext?.membership) {
          throw new Error('استجابة تحميل بيانات Production غير مكتملة.');
        }
        const productionLegacyProfile = legacyProfile(
          productionContext.profile,
          productionContext.membership,
          productionContext.permissionRows || [],
          productionContext.employeeProfile || null,
        );
        const team = Array.isArray(bootstrapData.team) ? bootstrapData.team : [];
        window.__factoryBootstrapRpcMs = Math.round(performance.now() - rpcStartedAt);
        window.__factoryStorageSigningMs = 0;
        if (productionLegacyProfile.is_admin) {
          const signingStartedAt = performance.now();
          await attachEmployeeDocumentUrls(productionReadOnlyClient.storage, team);
          window.__factoryStorageSigningMs = Math.round(performance.now() - signingStartedAt);
        }
        window.MSFACTORY_PRODUCTION_READ_ONLY = true;
        window.__factoryProductionBootstrapData = bootstrapData;
        window.__factoryAuthProfile = productionLegacyProfile;
        window.__factoryAuthUser = productionContext.user;
        window.__factoryAuthEmail = productionContext.user?.email || productionContext.profile?.email || '';
        window.__factoryCompany = productionContext.company;
        window.__factoryMembership = productionContext.membership;
        window.setFactoryAuthProfile?.(productionLegacyProfile);
        document.body?.classList.add('msfactory-production-readonly');
        console.info('[MSFactory preview] Production read-only bootstrap complete', {
          rpcMs: window.__factoryBootstrapRpcMs,
          records: {
            accounts: bootstrapData.accounts.length,
            contacts: bootstrapData.contacts?.length || 0,
            invoices: bootstrapData.invoices?.length || 0,
            items: bootstrapData.items?.length || 0,
            stockMovements: bootstrapData.movements?.length || 0,
            workOrders: bootstrapData.work_orders?.length || 0,
          },
        });
        return {
          ...bootstrapData,
          team,
          roles: Object.keys(ROLE_PERMISSIONS).filter((value) => value !== 'custom').map((value) => ({ value, label: value })),
          session: {
            user: {
              id: productionContext.profile.id,
              email: productionContext.profile.email,
              full_name: productionContext.profile.full_name,
            },
            memberships: [{ company: productionContext.company, role: productionContext.membership.role }],
          },
        };
      }

      window.MSFACTORY_PRODUCTION_READ_ONLY = false;
      window.__factoryProductionBootstrapData = null;
      document.body?.classList.remove('msfactory-production-readonly');
      window.__factoryAuthProfile = ctx.legacyProfile;
      window.__factoryAuthUser = ctx.user;
      window.__factoryAuthEmail = ctx.user?.email || '';
      window.__factoryCompany = ctx.company;
      window.__factoryMembership = ctx.membership;
      window.setFactoryAuthProfile?.(ctx.legacyProfile);
      const rpcStartedAt = performance.now();
      const { data: bootstrapData, error } = await supabase.rpc('factory_load_bootstrap', {
        p_company_id: ctx.company.id,
      });
      window.__factoryBootstrapRpcMs = Math.round(performance.now() - rpcStartedAt);
      if (error) throw error;
      if (!bootstrapData || !Array.isArray(bootstrapData.accounts)) {
        throw new Error('استجابة تحميل بيانات الشركة من Supabase غير مكتملة.');
      }

      // Storage signing stays on the authenticated client. The RPC itself is
      // SECURITY INVOKER, so all relational data remains subject to existing RLS.
      const team = Array.isArray(bootstrapData.team) ? bootstrapData.team : [];
      const signingStartedAt = performance.now();
      if (ctx.legacyProfile.is_admin) {
        await Promise.all(team.map(async (employee) => {
          if (!employee.id_image_path) return;
          const { data: signed } = await supabase.storage
            .from('employee-documents')
            .createSignedUrl(employee.id_image_path, 3600);
          employee.id_image_url = signed?.signedUrl || '';
        }));
      }
      window.__factoryStorageSigningMs = Math.round(performance.now() - signingStartedAt);
      console.info('[MSFactory startup] bootstrap request complete', {
        rpcMs: window.__factoryBootstrapRpcMs,
        employeeDocumentSigningMs: window.__factoryStorageSigningMs,
        records: {
          accounts: bootstrapData.accounts.length,
          contacts: bootstrapData.contacts?.length || 0,
          invoices: bootstrapData.invoices?.length || 0,
          items: bootstrapData.items?.length || 0,
          stockMovements: bootstrapData.movements?.length || 0,
          workOrders: bootstrapData.work_orders?.length || 0,
          employees: team.length,
        },
      });

      return {
        ...bootstrapData,
        team,
        roles: Object.keys(ROLE_PERMISSIONS)
          .filter((value) => value !== 'custom')
          .map((value) => ({ value, label: value })),
        session: {
          user: {
            id: ctx.profile.id,
            email: ctx.profile.email,
            full_name: ctx.profile.full_name,
          },
          memberships: [{ company: ctx.company, role: ctx.membership.role }],
        },
      };
    })().catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }
  return bootstrapPromise.then(
    (data) => ({ data, error: null }),
    (error) => ({ data: null, error }),
  );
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
    if (window.MSFACTORY_PRODUCTION_READ_ONLY === true) {
      if (method !== 'GET') throw new Error('المعاينة متصلة ببيانات Production بوضع القراءة فقط؛ تم منع أي عملية تعديل.');
      const resources = {
        '/inventory/units': 'inventory/units',
        '/inventory/groups': 'inventory/groups',
        '/inventory/damage-events': 'inventory/damage-events',
        '/employee-profiles': 'employee-profiles',
        '/reports/trial-balance': 'reports/trial-balance',
        '/reports/profit-loss': 'reports/profit-loss',
        '/reports/balance-sheet': 'reports/balance-sheet',
        '/reports/stock-valuation': 'reports/stock-valuation',
      };
      const resource = resources[routePath];
      if (!resource) throw new Error('هذا المسار غير متاح عبر واجهة Production للقراءة فقط: ' + routePath);
      const params = Object.fromEntries(queryParams.entries());
      const payload = await productionReadOnlyRequest(resource, params);
      return result(payload.data);
    }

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
    if ((match = path.match(/^\/payments\/batch\/(\d+)$/)) && method === 'PATCH') {
      const { data, error } = await supabase.rpc('update_payment_batch', {
        p_company_id: companyId,
        p_payment_id: Number(match[1]),
        p_payload: body || {},
      });
      if (error) {
        // The production project can lag the repository schema, so this RPC may
        // not exist there yet. Say so plainly instead of surfacing PGRST202.
        if (error.code === 'PGRST202' || /could not find the function/i.test(error.message || '')) {
          throw new Error('تعديل سند الدفع غير مفعّل على قاعدة البيانات الحالية بعد. راجع مسؤول النظام لتطبيق تحديث قاعدة البيانات.');
        }
        throw error;
      }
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
        await attachEmployeeDocumentUrls(supabase.storage, joined);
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
