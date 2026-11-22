import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function validatedInviteRedirect(value: unknown, originHeader: string | null): string {
  if (typeof value !== "string" || value.length > 512 || !originHeader) {
    throw new Error("A same-origin invitation redirect to auth.html is required");
  }
  const origin = new URL(originHeader);
  const target = new URL(value);
  const local = origin.hostname === "localhost" || origin.hostname === "127.0.0.1";
  if (target.origin !== origin.origin || (!local && target.protocol !== "https:")
      || !target.pathname.endsWith("/change-password.html") || target.username || target.password
      || target.search || target.hash) {
    throw new Error("Invitation redirect must be the same-origin change-password.html page");
  }
  return target.toString();
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply(405, { success: false, error: "Method not allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const authorization = request.headers.get("Authorization") || "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !authorization.startsWith("Bearer ")) {
    return reply(401, { success: false, error: "Authentication or server configuration is missing" });
  }

  const caller = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: authData, error: authError } = await caller.auth.getUser();
  if (authError || !authData.user) return reply(401, { success: false, error: "A valid manager session is required" });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return reply(400, { success: false, error: "Invalid JSON request" });
  }

  const companyId = Number(body.company_id);
  const username = String(body.username || "").trim().toLowerCase();
  const email = String(body.email || "").trim().toLowerCase();
  const fullName = String(body.full_name || "").trim();
  const permissions = body.permissions && typeof body.permissions === "object"
    ? body.permissions as Record<string, unknown>
    : {};
  const profile = body.profile && typeof body.profile === "object"
    ? body.profile as Record<string, unknown>
    : {};
  let redirectTo: string;
  try {
    redirectTo = validatedInviteRedirect(body.redirect_to, request.headers.get("Origin"));
  } catch (error) {
    return reply(400, { success: false, error: error instanceof Error ? error.message : "Invalid invitation redirect" });
  }

  if (!Number.isInteger(companyId) || companyId <= 0) return reply(400, { success: false, error: "Company is required" });
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) return reply(400, { success: false, error: "Username must be 3–40 lowercase letters, numbers, dots, underscores or hyphens" });
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return reply(400, { success: false, error: "A valid employee email is required for login and password recovery" });
  if (!fullName || fullName.length > 160) return reply(400, { success: false, error: "Employee name is required" });

  const { data: callerProfile, error: callerProfileError } = await admin
    .from("profiles").select("id").eq("auth_user_id", authData.user.id).maybeSingle();
  if (callerProfileError || !callerProfile) return reply(403, { success: false, error: "Manager profile not found" });

  const { data: managerMembership, error: managerMembershipError } = await admin
    .from("memberships").select("id,role").eq("company_id", companyId)
    .eq("user_id", callerProfile.id).eq("is_active", true).maybeSingle();
  if (managerMembershipError || !managerMembership || !["owner", "admin"].includes(managerMembership.role)) {
    return reply(403, { success: false, error: "Only a company owner or administrator can invite employee accounts" });
  }

  let createdUserId: string | null = null;
  let createdEmployeeId: number | null = null;
  try {
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName, username },
      redirectTo,
    });
    if (inviteError || !invited.user) throw inviteError || new Error("Employee invitation could not be created");
    createdUserId = invited.user.id;

    const { data: employeeResult, error: employeeError } = await caller.rpc("create_employee_membership", {
      p_company_id: companyId,
      p_employee_id: createdUserId,
      p_payload: {
        username,
        full_name: fullName,
        phone1: String(profile.phone1 || ""),
        phone2: String(profile.phone2 || ""),
        governorate: String(profile.governorate || ""),
        city: String(profile.city || ""),
        address: String(profile.address || ""),
      },
      p_permissions: permissions,
    });
    if (employeeError || !employeeResult) throw employeeError || new Error("Employee membership could not be created");
    createdEmployeeId = Number(employeeResult.id);

    return reply(201, {
      success: true,
      invitation_sent: true,
      user_id: createdUserId,
      profile_id: employeeResult.profile_id,
      employee_profile_id: createdEmployeeId,
      username,
      email,
    });
  } catch (error) {
    if (createdEmployeeId) {
      await admin.from("employee_profiles").delete().eq("id", createdEmployeeId).eq("company_id", companyId);
    }
    if (createdUserId) await admin.auth.admin.deleteUser(createdUserId);
    const message = error instanceof Error ? error.message : "Employee invitation failed";
    return reply(400, { success: false, error: message });
  }
});
