import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { isValidUsername, normalizeUsername } from "../_shared/username.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const genericFailure = () => new Response(
  JSON.stringify({ success: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة، أو أن الحساب غير نشط." }),
  { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
);

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ success: false, error: "إعداد تسجيل الدخول غير مكتمل." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return new Response(JSON.stringify({ success: false, error: "طلب تسجيل الدخول غير صالح." }), {
    status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
  }); }

  const username = normalizeUsername(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  if (!isValidUsername(username) || !password || password.length > 128) return genericFailure();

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
  if (profileError || !profile || profile.is_active !== true) return genericFailure();

  const { data: memberships, error: membershipError } = await admin
    .from("memberships")
    .select("id")
    .eq("user_id", profile.id)
    .eq("is_active", true)
    .limit(1);
  if (membershipError || !memberships?.length) return genericFailure();

  const { data: authUser, error: authUserError } = await admin.auth.admin.getUserById(profile.auth_user_id);
  if (authUserError || !authUser.user?.email) return genericFailure();

  const { data: signedIn, error: signInError } = await auth.auth.signInWithPassword({
    email: authUser.user.email,
    password,
  });
  if (signInError || !signedIn.session) return genericFailure();

  return new Response(JSON.stringify({
    success: true,
    session: {
      access_token: signedIn.session.access_token,
      refresh_token: signedIn.session.refresh_token,
    },
  }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
