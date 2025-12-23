// /lib/validateRestaurantAccess.ts
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RestaurantAccessResult = {
  user: {
    id: string;
    email: string;
  };
  restaurant_id: string;
  role: "owner" | "manager" | "staff";
};

/**
 * Valida que el usuario esté autenticado y pertenezca al restaurante especificado
 * usando la tabla public.restaurant_users.
 * 
 * @param restaurant_id - ID del restaurante a validar
 * @returns RestaurantAccessResult si tiene acceso, null si no está autenticado o no tiene acceso
 */
export async function validateRestaurantAccess(
  restaurant_id: string
): Promise<RestaurantAccessResult | null> {
  try {
    const supabase = await createSupabaseServerClient();

    // 1. Verificar autenticación
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return null;
    }

    // 2. Validar que el usuario pertenece al restaurante en restaurant_users
    const { data: restaurantUser, error: restaurantUserError } = await supabase
      .from("restaurant_users")
      .select("role, restaurant_id")
      .eq("restaurant_id", restaurant_id)
      .eq("user_email", user.email)
      .maybeSingle();

    if (restaurantUserError || !restaurantUser) {
      return null;
    }

    const role = restaurantUser.role as "owner" | "manager" | "staff";
    
    // Validar que el rol es válido
    if (!["owner", "manager", "staff"].includes(role)) {
      return null;
    }

    // Usar restaurant_id de restaurantUser para asegurar consistencia
    return {
      user: {
        id: user.id,
        email: user.email,
      },
      restaurant_id: restaurantUser.restaurant_id,
      role: role,
    };
  } catch (error) {
    console.error("Error en validateRestaurantAccess:", error);
    return null;
  }
}

/**
 * Helper para retornar respuesta de error de autenticación
 */
export function unauthorizedResponse(message: string = "No autorizado") {
  return NextResponse.json(
    { ok: false, error: "Unauthorized", message },
    { status: 401 }
  );
}

/**
 * Helper para retornar respuesta de error de permisos
 */
export function forbiddenResponse(message: string = "No tienes permisos para acceder a este restaurante") {
  return NextResponse.json(
    { ok: false, error: "Forbidden", message },
    { status: 403 }
  );
}
