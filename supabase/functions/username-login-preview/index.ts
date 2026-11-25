import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const PREVIEW_HOST = "msfactory-static-preview.mahmoud-mongi86.workers.dev";
const PR_PREVIEW_HOST = "msfactory-pr16-preview.mahmoud-mongi86.workers.dev";
const PRODUCTION_HOST = "msfactory.mahmoud-mongi86.workers.dev";
const PREVIEW_ORIGIN = "https://" + PREVIEW_HOST;

// Workers Version URLs prepend an 8-character hexadecimal version ID to the
// stable workers.dev hostname. Accept only this exact Worker namespace; do not
// allow arbitrary workers.dev origins or use wildcard CORS.
function isAllowedOrigin(origin: string) {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    if (url.origin !== origin) return false;
    if (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) {
      return ["localhost:8788", "127.0.0.1:8788"].includes(url.host);
    }
    if (url.protocol !== "https:") return false;
    return [PREVIEW_HOST, PR_PREVIEW_HOST, PRODUCTION_HOST].includes(url.hostname) ||
      /^[a-f0-9]{8}-(?:msfactory-pr16-preview|msfactory-static-preview|msfactory)\.mahmoud-mongi86\.workers\.dev$/i.test(url.hostname);
  } catch {
    return false;
  }
}

function headersFor(request: Request) {
  const origin = request.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": origin && isAllowedOrigin(origin) ? origin : PREVIEW_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-requested-with, x-sb-client-platform, x-sb-client-version, x-sb-client-runtime, x-sb-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
}
const genericFailure = (request: Request) => new Response(
  JSON.stringify({ success: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة، أو أن الحساب غير نشط." }),
  { status: 401, headers: headersFor(request) },
);

Deno.serve(async (request: Request) => {
  const headers = headersFor(request);
  const origin = request.headers.get("Origin") || "";
  try {
  if (request.method === "OPTIONS") {
    if (origin && !isAllowedOrigin(origin)) return new Response("Forbidden", { status: 403 });
    return new Response("ok", { headers });
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers });
  if (origin && !isAllowedOrigin(origin)) return new Response("Forbidden", { status: 403 });

  const startedAt = performance.now();
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ success: false, error: "إعداد تسجيل الدخول غير مكتمل." }), {
      status: 500, headers,
    });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch {
    return new Response(JSON.stringify({ success: false, error: "طلب تسجيل الدخول غير صالح." }), {
      status: 400, headers,
    });
  }

  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const preferredCompanyId = typeof body.preferredCompanyId === "string" ? body.preferredCompanyId : "";
  if (!/^[a-z0-9._-]{3,40}$/.test(username) || !password || password.length > 128) return genericFailure(request);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const auth = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const profileStartedAt = performance.now();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id,auth_user_id,email,username,full_name,is_active")
    .eq("username", username)
    .maybeSingle();
  const profileMs = Math.round(performance.now() - profileStartedAt);
  if (profileError || !profile || profile.is_active !== true) return genericFailure(request);

  // These lookups do not depend on one another. Running them together removes
  // one full network round trip from the previous sequential sign-in flow.
  const identityStartedAt = performance.now();
  const [membershipResult, authUserResult] = await Promise.all([
    admin.from("memberships")
      .select("id,user_id,company_id,role,is_active,company:companies(id,name,base_currency,country,tax_number,is_active)")
      .eq("user_id", profile.id)
      .eq("is_active", true),
    admin.auth.admin.getUserById(profile.auth_user_id),
  ]);
  const identityAndMembershipMs = Math.round(performance.now() - identityStartedAt);
  const activeMemberships = (membershipResult.data || []).flatMap((membership) => {
    // PostgREST returns many-to-one relations as an object, while some schema
    // shapes/configurations may return an array. Accept both forms; treating
    // the normal object response as an array incorrectly rejected valid users.
    const company = Array.isArray(membership.company)
      ? (membership.company[0] || null)
      : (membership.company || null);
    return company && company.is_active !== false ? [{ ...membership, company }] : [];
  });
  const email = authUserResult.data?.user?.email || "";
  if (membershipResult.error || authUserResult.error || !activeMemberships.length || !email) {
    return genericFailure(request);
  }

  const membership = activeMemberships.find((item) =>
    preferredCompanyId && String(item.company_id) === preferredCompanyId
  ) || activeMemberships[0];

  // Password verification, role grants, and employee metadata are fetched in
  // parallel. Context is returned only if password verification succeeds.
  const finalStartedAt = performance.now();
  const [signedInResult, permissionResult, employeeResult] = await Promise.all([
    auth.auth.signInWithPassword({ email, password }),
    admin.from("membership_permissions")
      .select("permission,is_allowed")
      .eq("membership_id", membership.id),
    admin.from("employee_profiles")
      .select("username,permissions")
      .eq("company_id", membership.company_id)
      .eq("profile_id", profile.id)
      .maybeSingle(),
  ]);
  const finalStageMs = Math.round(performance.now() - finalStartedAt);
  const signedIn = signedInResult.data;
  if (signedInResult.error || !signedIn.session) return genericFailure(request);

  const context = !permissionResult.error && !employeeResult.error ? {
    profile,
    memberships: activeMemberships,
    membership,
    company: membership.company,
    permissionRows: permissionResult.data || [],
    employeeProfile: employeeResult.data || null,
  } : null;

  console.info("[MSFactory preview auth] timing", {
    profileMs,
    identityAndMembershipMs,
    signInAndContextMs: finalStageMs,
    totalMs: Math.round(performance.now() - startedAt),
    contextReady: Boolean(context),
  });

  return new Response(JSON.stringify({
    success: true,
    session: {
      access_token: signedIn.session.access_token,
      refresh_token: signedIn.session.refresh_token,
    },
    context,
  }), { status: 200, headers });
  } catch (error) {
    console.error("Username login function failed:", error);
    return new Response(JSON.stringify({
      success: false,
      error: "تعذر الاتصال بخدمة تسجيل الدخول حاليًا. حاول مرة أخرى.",
    }), { status: 500, headers });
  }
});