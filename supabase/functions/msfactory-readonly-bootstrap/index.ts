import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const PREVIEW_ORIGIN = "https://msfactory-static-preview.mahmoud-mongi86.workers.dev";
const PRODUCTION_ORIGIN = "https://msfactory.mahmoud-mongi86.workers.dev";
const LOCAL_ORIGINS = new Set(["http://localhost:8788", "http://127.0.0.1:8788"]);
const ALLOWED_ORIGINS = new Set([PREVIEW_ORIGIN, PRODUCTION_ORIGIN, ...LOCAL_ORIGINS]);

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : PREVIEW_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Cache-Control": "no-store, private",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
  });
}

function safeError(error: unknown) {
  const message = error instanceof Error ? error.message : "تعذر تنفيذ طلب القراءة.";
  return message.slice(0, 240);
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") || "";
  const headers = corsHeaders(origin);

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return json({ error: "Origin not allowed." }, 403, headers);
  }
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "GET") return json({ error: "Read-only endpoint: GET is the only supported method." }, 405, headers);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!supabaseUrl || !anonKey) return json({ error: "Read-only API configuration is incomplete." }, 500, headers);
  if (!token) return json({ error: "Authentication required." }, 401, headers);

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });

  try {
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user) return json({ error: "Authentication required." }, 401, headers);

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id,auth_user_id,email,username,full_name,is_active")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.is_active !== true) return json({ error: "Active company membership required." }, 403, headers);

    const { data: memberships, error: membershipError } = await supabase
      .from("memberships")
      .select("id,user_id,company_id,role,is_active,company:companies(id,name,base_currency,country,tax_number,is_active)")
      .eq("user_id", profile.id)
      .eq("is_active", true);
    if (membershipError) throw membershipError;

    const active = (memberships || []).filter((entry: any) => entry.company && entry.company.is_active !== false);
    if (!active.length) return json({ error: "Active company membership required." }, 403, headers);

    const url = new URL(request.url);
    const requestedCompany = url.searchParams.get("company_id");
    const membership = requestedCompany
      ? active.find((entry: any) => String(entry.company_id) === requestedCompany)
      : active.length === 1 ? active[0] : null;
    if (!membership) {
      return json({ error: active.length > 1 ? "Choose an active company before reading Production data." : "Company membership not found." }, 409, headers);
    }

    const companyId = Number(membership.company_id);
    const [permissionResult, employeeResult] = await Promise.all([
      supabase.from("membership_permissions").select("permission,is_allowed").eq("membership_id", membership.id),
      supabase.from("employee_profiles").select("username,permissions").eq("company_id", companyId)
        .eq("profile_id", profile.id).maybeSingle(),
    ]);
    if (permissionResult.error) throw permissionResult.error;
    if (employeeResult.error) throw employeeResult.error;

    const context = {
      user: { id: user.id, email: user.email || profile.email || "" },
      profile,
      membership: { id: membership.id, user_id: membership.user_id, company_id: companyId, role: membership.role, is_active: membership.is_active },
      company: membership.company,
      permissionRows: permissionResult.data || [],
      employeeProfile: employeeResult.data || null,
    };

    const resource = url.searchParams.get("resource") || "bootstrap";
    let data: unknown;

    if (resource === "bootstrap") {
      const { data: bootstrap, error } = await supabase.rpc("factory_load_bootstrap", { p_company_id: companyId });
      if (error) throw error;
      if (!bootstrap || !Array.isArray(bootstrap.accounts)) {
        return json({ error: "Production bootstrap response is incomplete." }, 502, headers);
      }
      data = bootstrap;
    } else if (resource === "employee-profiles") {
      const { data: employeeRows, error: employeeRowsError } = await supabase
        .from("employee_profiles").select("*").eq("company_id", companyId).order("id", { ascending: true });
      if (employeeRowsError) throw employeeRowsError;
      const rows = employeeRows || [];
      const profileIds = [...new Set(rows.map((row: any) => row.profile_id).filter(Boolean))];
      let profiles: any[] = [];
      let employeeMemberships: any[] = [];
      if (profileIds.length) {
        const [profileResult, membershipResult] = await Promise.all([
          supabase.from("profiles").select("id,auth_user_id,email").in("id", profileIds),
          supabase.from("memberships").select("user_id,role,is_active").eq("company_id", companyId).in("user_id", profileIds),
        ]);
        if (profileResult.error) throw profileResult.error;
        if (membershipResult.error) throw membershipResult.error;
        profiles = profileResult.data || [];
        employeeMemberships = membershipResult.data || [];
      }
      const profileById = new Map(profiles.map((row: any) => [row.id, row]));
      const membershipByUser = new Map(employeeMemberships.map((row: any) => [row.user_id, row]));
      data = rows.map((row: any) => {
        const profile = profileById.get(row.profile_id) || null;
        const employeeMembership = membershipByUser.get(row.profile_id) || null;
        return {
          ...row,
          profile,
          membership: employeeMembership,
          auth_user_id: profile?.auth_user_id || null,
          email: profile?.email || "",
          role: employeeMembership?.role || (row.profile_id ? "custom" : "employee"),
        };
      });
    } else if (resource === "inventory/units") {
      const result = await supabase.from("units_of_measure").select("*").eq("company_id", companyId).order("code", { ascending: true });
      if (result.error) throw result.error;
      data = result.data || [];
    } else if (resource === "inventory/groups") {
      const result = await supabase.from("item_groups").select("*").eq("company_id", companyId).order("name", { ascending: true });
      if (result.error) throw result.error;
      data = result.data || [];
    } else if (resource === "inventory/damage-events") {
      const result = await supabase.from("stock_damage_events")
        .select("*,item:items(name),source_warehouse:warehouses!stock_damage_events_source_warehouse_id_fkey(name)")
        .eq("company_id", companyId).order("movement_date", { ascending: true });
      if (result.error) throw result.error;
      data = result.data || [];
    } else if (resource === "reports/trial-balance") {
      const result = await supabase.rpc("get_trial_balance", {
        p_company_id: companyId,
        p_start_date: url.searchParams.get("start") || null,
        p_end_date: url.searchParams.get("end") || new Date().toISOString().slice(0, 10),
      });
      if (result.error) throw result.error;
      data = result.data;
    } else if (resource === "reports/profit-loss") {
      const result = await supabase.rpc("get_profit_loss", {
        p_company_id: companyId,
        p_start_date: url.searchParams.get("start") || null,
        p_end_date: url.searchParams.get("end") || new Date().toISOString().slice(0, 10),
      });
      if (result.error) throw result.error;
      data = result.data;
    } else if (resource === "reports/balance-sheet") {
      const result = await supabase.rpc("get_balance_sheet", {
        p_company_id: companyId,
        p_as_of: url.searchParams.get("as_of") || new Date().toISOString().slice(0, 10),
      });
      if (result.error) throw result.error;
      data = result.data;
    } else if (resource === "reports/stock-valuation") {
      const result = await supabase.rpc("get_stock_valuation", {
        p_company_id: companyId,
        p_warehouse_id: Number(url.searchParams.get("warehouse_id")) || null,
        p_item_id: Number(url.searchParams.get("item_id")) || null,
      });
      if (result.error) throw result.error;
      data = result.data;
    } else {
      return json({ error: "Unsupported read-only resource." }, 404, headers);
    }

    return json({ data, context }, 200, headers);
  } catch (error) {
    console.error("MSFactory read-only API failed:", safeError(error));
    return json({ error: safeError(error) }, 400, headers);
  }
});
