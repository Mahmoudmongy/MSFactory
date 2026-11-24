import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const PREVIEW_HOST = "msfactory-static-preview.mahmoud-mongi86.workers.dev";
const PRODUCTION_HOST = "msfactory.mahmoud-mongi86.workers.dev";
const PREVIEW_ORIGIN = "https://" + PREVIEW_HOST;

function isAllowedOrigin(origin: string) {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    if (url.origin !== origin) return false;
    if (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) {
      return ["localhost:8788", "127.0.0.1:8788"].includes(url.host);
    }
    if (url.protocol !== "https:") return false;
    return [PREVIEW_HOST, PRODUCTION_HOST].includes(url.hostname) ||
      /^[a-f0-9]{8}-(?:msfactory-static-preview|msfactory)\.mahmoud-mongi86\.workers\.dev$/i.test(url.hostname);
  } catch {
    return false;
  }
}

function corsHeadersFor(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin && isAllowedOrigin(origin) ? origin : PREVIEW_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-requested-with, x-sb-client-platform, x-sb-client-version, x-sb-client-runtime, x-sb-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

const genericFailure = (headers: Record<string, string>) => new Response(
  JSON.stringify({ success: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة، أو أن الحساب غير نشط." }),
  { status: 401, headers: { ...headers, "Content-Type": "application/json" } },
);

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") || "";
  const headers = corsHeadersFor(origin);
  if (origin && !isAllowedOrigin(origin)) return new Response("Forbidden", { status: 403 });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ success: false, error: "إعداد تسجيل الدخول غير مكتمل." }), {
      status: 500, headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return new Response(JSON.stringify({ success: false, error: "طلب تسجيل الدخول غير صالح." }), {
    status: 400, headers: { ...headers, "Content-Type": "application/json" },
  }); }

  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[a-z0-9._-]{3,40}$/.test(username) || !password || password.length > 128) return genericFailure(headers);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const auth = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id,auth_user_id,email,is_active")
    .eq("username", username)
    .maybeSingle();
  if (profileError || !profile || profile.is_active !== true) return genericFailure(headers);

  const { data: memberships, error: membershipError } = await admin
    .from("memberships")
    .select("id")
    .eq("user_id", profile.id)
    .eq("is_active", true)
    .limit(1);
  if (membershipError || !memberships?.length) return genericFailure(headers);

  const { data: authUser, error: authUserError } = await admin.auth.admin.getUserById(profile.auth_user_id);
  if (authUserError || !authUser.user?.email) return genericFailure(headers);

  const { data: signedIn, error: signInError } = await auth.auth.signInWithPassword({
    email: authUser.user.email,
    password,
  });
  if (signInError || !signedIn.session) return genericFailure(headers);

  return new Response(JSON.stringify({
    success: true,
    session: {
      access_token: signedIn.session.access_token,
      refresh_token: signedIn.session.refresh_token,
    },
  }), { status: 200, headers: { ...headers, "Content-Type": "application/json" } });
});