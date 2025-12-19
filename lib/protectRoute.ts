// /lib/protectRoute.ts
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function protectRoute(request: Request, requiredPermissionCode: string) {
  // Esperamos recibir en header: x-user-id (id del usuario autenticado)
  const userId = request.headers.get("x-user-id");
  if (!userId) throw new Error("no user id provided");

  // Obtener roles del usuario
  const { data: ur, error } = await supabaseAdmin
    .from("users_roles as ur")
    .select("role_id, roles(name)")
    .eq("ur.user_id", userId)
    .join("roles", "roles.id", "ur.role_id");

  if (error) throw error;
  const userRoles = (ur || []).map((r: any) => r.name);

  // Obtener permisos del userRoles
  const { data: rp } = await supabaseAdmin
    .from("role_permissions as rp")
    .select("permission_id, permissions(code)")
    .in("role_id", userRoles.length ? userRoles : [0])
    .join("permissions", "permissions.id", "rp.permission_id");

  const userPerms = (rp || []).map((p: any) => p.code);

  if (!userPerms.includes(requiredPermissionCode)) {
    const err: any = new Error("forbidden");
    err.status = 403;
    throw err;
  }

  return { userId, roles: userRoles, permissions: userPerms };
}