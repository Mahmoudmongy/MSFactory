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
  const password = String(body.password || "");
  const permissions = body.permissions && typeof body.permissions === "object"
    ? body.permissions as Record<string, unknown>
    : {};
  const profile = body.profile && typeof body.profile === "object"
    ? body.profile as Record<string, unknown>
    : {};

  if (!Number.isInteger(companyId) || companyId <= 0) return reply(400, { success: false, error: "Company is required" });
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) return reply(400, { success: false, error: "Username must be 3–40 lowercase letters, numbers, dots, underscores or hyphens" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { success: false, error: "A valid employee email is required for login and password recovery" });
  if (!fullName || fullName.length > 160) return reply(400, { success: false, error: "Employee name is required" });
  if (password.length < 8) return reply(400, { success: false, error: "Password must contain at least 8 characters" });

  const { data: callerProfile, error: callerProfileError } = await admin
    .from("profiles").select("id").eq("auth_user_id", authData.user.id).maybeSingle();
  if (callerProfileError || !callerProfile) return reply(403, { success: false, error: "Manager profile not found" });

  const { data: managerMembership, error: managerMembershipError } = await admin
    .from("memberships").select("id,role").eq("company_id", companyId)
    .eq("user_id", callerProfile.id).eq("is_active", true).maybeSingle();
  if (managerMembershipError || !managerMembership || !["owner", "admin"].includes(managerMembership.role)) {
    return reply(403, { success: false, error: "Only a company owner or administrator can create employee accounts" });
  }

  let createdUserId: string | null = null;
  let createdEmployeeId: number | null = null;
  try {
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, username },
    });
    if (createError || !created.user) throw createError || new Error("Auth user creation failed");
    createdUserId = created.user.id;

    const { data: employeeProfile, error: profileError } = await admin
      .from("profiles").select("id").eq("auth_user_id", createdUserId).single();
    if (profileError || !employeeProfile) throw profileError || new Error("Employee profile trigger did not create a profile");

    const { error: membershipError } = await admin.from("memberships").insert({
      user_id: employeeProfile.id,
      company_id: companyId,
      role: "custom",
      is_active: true,
    });
    if (membershipError) throw membershipError;

    const { data: employee, error: employeeError } = await admin.from("employee_profiles").insert({
      company_id: companyId,
      profile_id: employeeProfile.id,
      username,
      full_name: fullName,
      phone1: String(profile.phone1 || ""),
      phone2: String(profile.phone2 || ""),
      governorate: String(profile.governorate || ""),
      city: String(profile.city || ""),
      address: String(profile.address || ""),
      id_image_path: "",
      permissions,
      is_active: true,
    }).select("*").single();
    if (employeeError || !employee) throw employeeError || new Error("Employee profile could not be saved");
    createdEmployeeId = Number(employee.id);

    const { error: permissionError } = await caller.rpc("update_employee_permissions", {
      p_company_id: companyId,
      p_employee_id: createdUserId,
      p_permissions: permissions,
    });
    if (permissionError) throw permissionError;

    const { error: auditError } = await admin.from("audit_logs").insert({
      action: "employee.create",
      entity_type: "employee",
      entity_id: createdEmployeeId,
      summary: "إضافة الموظف " + fullName,
      payload: JSON.stringify({ after: employee }),
      user_id: callerProfile.id,
      company_id: companyId,
    });
    if (auditError) throw auditError;

    return reply(201, {
      success: true,
      user_id: createdUserId,
      profile_id: employeeProfile.id,
      employee_profile_id: createdEmployeeId,
      username,
      email,
    });
  } catch (error) {
    if (createdEmployeeId) {
      await admin.from("employee_profiles").delete().eq("id", createdEmployeeId).eq("company_id", companyId);
    }
    if (createdUserId) await admin.auth.admin.deleteUser(createdUserId);
    const message = error instanceof Error ? error.message : "Employee account creation failed";
    return reply(400, { success: false, error: message });
  }
});
