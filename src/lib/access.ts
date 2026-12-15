import { supabase } from "./supabase";

export type AccessProfile = {
  userId: string;
  displayName: string;
  roleKey: string;
  status: string;
  permissions: Set<string>;
};

export async function loadAccessProfile(userId: string): Promise<AccessProfile> {
  if (!supabase) throw new Error("Supabase is not configured.");

  const { data: account, error: accountError } = await supabase
    .from("biz_user_accounts")
    .select("user_id,display_name,role_key,status")
    .eq("user_id", userId)
    .maybeSingle();

  if (accountError) throw accountError;
  if (!account) throw new Error("This login is not linked to an active Adeel Mobile business account.");
  if (account.status !== "active") throw new Error("This business account is inactive.");

  const [{ data: roleRows, error: roleError }, { data: userRows, error: userError }] = await Promise.all([
    supabase.from("biz_role_permissions").select("permission_key").eq("role_key", account.role_key),
    supabase.from("biz_user_permissions").select("permission_key,allowed").eq("user_id", userId)
  ]);

  if (roleError) throw roleError;
  if (userError) throw userError;

  const permissions = new Set((roleRows || []).map(row => row.permission_key as string));
  for (const row of userRows || []) {
    if (row.allowed) permissions.add(row.permission_key as string);
    else permissions.delete(row.permission_key as string);
  }

  if (account.role_key === "main_admin") {
    permissions.add("*");
  }

  return {
    userId,
    displayName: account.display_name,
    roleKey: account.role_key,
    status: account.status,
    permissions
  };
}

export function can(profile: AccessProfile | null, ...keys: string[]) {
  if (!profile) return false;
  if (profile.permissions.has("*")) return true;
  return keys.some(key => profile.permissions.has(key));
}
