import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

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
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const username = String(body.username || "").trim().toLowerCase();
  const name = String(body.name || "").trim();
  const phone = String(body.phone || "").trim();
  const whatsapp = String(body.whatsapp || "").trim();
  const address = String(body.address || "").trim();
  const shopName = String(body.shop_name || "").trim();
  const target = Number(body.sale_target || 0);
  const dailyTarget = Number(body.daily_sale_target || 0);
  const brandProfit = Array.isArray(body.brand_profit) ? body.brand_profit : [];

  if (!email.includes("@") || !username || !name || password.length < 10 || !Number.isFinite(target) || target < 0 || !Number.isFinite(dailyTarget) || dailyTarget < 0) {
    return json({ error: "Enter a valid email, username, full name, password (at least 10 characters) and non-negative target." }, 400);
  }

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: allowed, error: permissionError } = await caller.rpc("can_create_sale_users");
  if (permissionError || allowed !== true) return json({ error: "You do not have permission to create Sale users." }, 403);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name, username },
  });
  if (createError || !created.user) return json({ error: createError?.message || "Authentication account could not be created." }, 400);

  const { data: profileId, error: profileError } = await caller.rpc("create_sale_user_profile", {
    p_auth_user_id: created.user.id,
    p_username: username,
    p_name: name,
    p_shop_name: shopName || null,
    p_email: email,
    p_phone: phone || null,
    p_whatsapp: whatsapp || null,
    p_address: address || null,
    p_sale_target: target,
    p_daily_sale_target: dailyTarget,
    p_brand_profit: brandProfit,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return json({ error: profileError.message }, 400);
  }

  return json({ success: true, user_id: created.user.id, profile_id: profileId, username, email });
});
