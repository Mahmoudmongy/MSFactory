import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const PREVIEW_ORIGIN = "https://msfactory-static-preview.mahmoud-mongi86.workers.dev";
const ALLOWED_ORIGINS = new Set([PREVIEW_ORIGIN, "http://localhost:8788", "http://127.0.0.1:8788"]);
function headersFor(request: Request) {
  const origin = request.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : PREVIEW_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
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
  if (request.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden", { status: 403 });
    return new Response("ok", { headers });
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers });
  if (origin && !ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden", { status: 403 });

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
    // Supabase infers this relationship as an array; normalize it to the
    // single company object consumed by the session context.
    const company = membership.company?.[0] || null;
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
});
