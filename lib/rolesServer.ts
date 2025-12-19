// /lib/rolesServer.ts
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function getAllRoles() {
  const { data, error } = await supabaseAdmin.from("roles").select("*").order("id");
  if (error) throw error;
  return data;
}

export async function getAllPermissions() {
  const { data, error } = await supabaseAdmin.from("permissions").select("*").order("id");
  if (error) throw error;
  return data;
}

export async function assignRoleToUser(userId: string, roleId: number) {
  const { data, error } = await supabaseAdmin.from("users_roles").insert([{ user_id: userId, role_id: roleId }]);
  if (error) throw error;
  return data;
}

export async function removeRoleFromUser(userId: string, roleId: number) {
  const { data, error } = await supabaseAdmin.from("users_roles").delete().eq("user_id", userId).eq("role_id", roleId);
  if (error) throw error;
  return data;
}

export async function getUserRoles(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("users_roles as ur")
    .select("ur.role_id, roles.name")
    .eq("ur.user_id", userId)
    .join("roles", "roles.id", "ur.role_id");
  if (error) throw error;
  return data;
}