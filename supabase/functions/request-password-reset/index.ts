import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const PREVIEW_ORIGIN = "https://msfactory-static-preview.mahmoud-mongi86.workers.dev";
const ALLOWED_ORIGINS = new Set([
  PREVIEW_ORIGIN,
  "https://msfactory.mahmoud-mongi86.workers.dev",
  "http://localhost:8788",
  "http://127.0.0.1:8788",
]);
const GENERIC_MESSAGE = "إذا كان اسم المستخدم مرتبطًا ببريد إلكتروني صالح، فستصلك رسالة تحتوي على رابط استعادة كلمة المرور. إذا لم يصل البريد، راجع مجلد الرسائل غير المرغوب فيها أو تواصل مع مدير النظام.";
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
function genericSuccess(request: Request) {
  return new Response(JSON.stringify({ success: true, message: GENERIC_MESSAGE }), {
    status: 200, headers: headersFor(request),
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") || "";
  if (request.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden", { status: 403 });
    return new Response("ok", { headers: headersFor(request) });
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (origin && !ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden", { status: 403 });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ success: false, error: "خدمة استعادة كلمة المرور غير متاحة حاليًا." }), {
      status: 500, headers: headersFor(request),
    });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return genericSuccess(request); }
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) return genericSuccess(request);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  // Use implicit recovery links: the request originates here, so a PKCE
  // verifier could not be stored in the user's browser.
  const auth = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false, flowType: "implicit" },
  });

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id,auth_user_id,is_active")
    .eq("username", username)
    .maybeSingle();
  if (profileError || !profile || profile.is_active !== true) return genericSuccess(request);

  const [membershipResult, authUserResult] = await Promise.all([
    admin.from("memberships").select("id")
      .eq("user_id", profile.id).eq("is_active", true).limit(1),
    admin.auth.admin.getUserById(profile.auth_user_id),
  ]);
  if (membershipResult.error || !membershipResult.data?.length || authUserResult.error) {
    return genericSuccess(request);
  }

  const email = authUserResult.data?.user?.email || "";
  // Employee logins without a real email use a reserved synthetic address;
  // Supabase cannot deliver recovery mail to it, so the generic response
  // remains the same and the UI directs those employees to their manager.
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.toLowerCase().endsWith(".invalid")) {
    return genericSuccess(request);
  }

  const appOrigin = ALLOWED_ORIGINS.has(origin) ? origin : PREVIEW_ORIGIN;
  const redirectTo = new URL("/app/change-password.html", appOrigin).toString();
  const { error } = await auth.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) {
    console.warn("[MSFactory password recovery] Auth rejected recovery request", {
      code: error.code || "unknown",
    });
  }
  // Do not reveal whether a username exists or has a deliverable email.
  return genericSuccess(request);
});
