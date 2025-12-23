// /app/api/admin/roles/route.ts
import { NextResponse } from "next/server";
import { assignRoleToUser, removeRoleFromUser, getAllRoles, getAllPermissions } from "@/lib/rolesServer";
import { checkServiceAuth } from "@/lib/adminAuth";

export async function GET(request: Request) {
  try {
    await checkServiceAuth(request); // valida header con key de admin o similar
    const roles = await getAllRoles();
    const perms = await getAllPermissions();
    return NextResponse.json({ ok: true, roles, perms });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ ok: false, message: err.message || "error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  // body: { action: 'assign'|'remove', userId, roleId }
  try {
    await checkServiceAuth(request);
    const body = await request.json();
    const { action, userId, roleId } = body;
    if (!userId || !roleId) return NextResponse.json({ ok: false, message: "faltan datos" }, { status: 400 });

    if (action === "assign") {
      await assignRoleToUser(userId, roleId);
    } else if (action === "remove") {
      await removeRoleFromUser(userId, roleId);
    } else {
      return NextResponse.json({ ok: false, message: "accion no valida" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ ok: false, message: err.message || "error" }, { status: 500 });
  }
}