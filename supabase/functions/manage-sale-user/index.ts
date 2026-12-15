import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Sign-in required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json({ error: "Server function is not configured" }, 500);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Invalid request body" }, 400); }
  const userId = String(body.user_id || "");
  const action = String(body.action || "");
  if (!userId || !["activate", "suspend"].includes(action)) return json({ error: "Invalid account or action" }, 400);

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: allowed, error: permissionError } = await caller.rpc("can_manage_sale_users");
  if (permissionError || allowed !== true) return json({ error: "You do not have permission to update Sale users." }, 403);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const ban_duration = action === "suspend" ? "876000h" : "none";
  const { error: authError } = await admin.auth.admin.updateUserById(userId, { ban_duration });
  if (authError) return json({ error: authError.message }, 400);

  const { error: profileError } = await caller.rpc("manage_sale_user_status", {
    p_auth_user_id: userId,
    p_active: action === "activate",
  });
  if (profileError) {
    await admin.auth.admin.updateUserById(userId, {
      ban_duration: action === "suspend" ? "none" : "876000h",
    });
    return json({ error: profileError.message }, 400);
  }
  return json({ success: true, user_id: userId, status: action === "activate" ? "active" : "suspended" });
});
