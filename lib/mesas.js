/**
 * Módulo de gestión avanzada de mesas y tokens
 * Sistema de seguridad para evitar mal uso de QR y abuso del sistema
 */

import { supabaseServer } from "@/lib/supabaseServer";

// Función para generar UUID v4
function generarUUID() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback para entornos sin crypto.randomUUID
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Genera un nuevo token seguro para una mesa
 * Desactiva todos los tokens anteriores de la mesa
 * @param {number|string} mesaId - ID de la mesa
 * @returns {Promise<Object>} Token generado con información
 */
export async function generarTokenMesa(mesaId) {
  try {
    const supabase = supabaseServer;
    
    // Validar que la mesa existe
    const { data: mesa, error: mesaError } = await supabase
      .from("mesas")
      .select("id, restaurant_id, name, is_active")
      .eq("id", mesaId)
      .single();

    if (mesaError || !mesa) {
      throw new Error("Mesa no encontrada");
    }

    if (!mesa.is_active) {
      throw new Error("La mesa está inactiva");
    }

    // Generar token seguro (UUID v4)
    const nuevoToken = generarUUID();

    // Desactivar todos los tokens anteriores de esta mesa
    await supabase
      .from("mesa_tokens")
      .update({ activo: false, desactivado_at: new Date().toISOString() })
      .eq("mesa_id", mesaId)
      .eq("activo", true);

    // Crear nuevo token activo
    const { data: tokenData, error: tokenError } = await supabase
      .from("mesa_tokens")
      .insert({
        mesa_id: mesaId,
        token: nuevoToken,
        activo: true,
        creado_at: new Date().toISOString(),
        expira_at: null, // Los tokens no expiran por defecto, pero se pueden refrescar
      })
      .select()
      .single();

    if (tokenError || !tokenData) {
      console.error("Error creando token:", tokenError);
      throw new Error("Error al generar el token");
    }

    return {
      ok: true,
      token: nuevoToken,
      tokenData,
      mesa: {
        id: mesa.id,
        name: mesa.name,
        restaurant_id: mesa.restaurant_id,
      },
    };
  } catch (error) {
    console.error("Error en generarTokenMesa:", error);
    throw error;
  }
}

/**
 * Obtiene el token activo de una mesa
 * @param {number|string} mesaId - ID de la mesa
 * @returns {Promise<Object|null>} Token activo o null si no existe
 */
export async function obtenerTokenActivo(mesaId) {
  try {
    const supabase = supabaseServer;

    const { data: token, error } = await supabase
      .from("mesa_tokens")
      .select("*, mesas(id, name, restaurant_id, is_active)")
      .eq("mesa_id", mesaId)
      .eq("activo", true)
      .order("creado_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Error obteniendo token activo:", error);
      throw error;
    }

    return token;
  } catch (error) {
    console.error("Error en obtenerTokenActivo:", error);
    throw error;
  }
}

/**
 * Valida un token y retorna información de la mesa
 * También registra el acceso para auditoría
 * @param {string} token - Token a validar
 * @param {string} ipAddress - IP del cliente (opcional, para antifraude)
 * @param {string} userAgent - User agent del cliente (opcional)
 * @returns {Promise<Object>} Información de validación
 */
export async function validarToken(token, ipAddress = null, userAgent = null) {
  try {
    const supabase = supabaseServer;

    // Buscar token activo
    const { data: tokenData, error: tokenError } = await supabase
      .from("mesa_tokens")
      .select("*, mesas(id, name, restaurant_id, is_active)")
      .eq("token", token)
      .eq("activo", true)
      .single();

    if (tokenError || !tokenData) {
      return {
        ok: false,
        valido: false,
        error: "Token inválido o inactivo",
      };
    }

    // Validar que la mesa esté activa
    if (!tokenData.mesas || !tokenData.mesas.is_active) {
      return {
        ok: false,
        valido: false,
        error: "La mesa asociada está inactiva",
      };
    }

    // Registrar acceso para auditoría (opcional, puede ser async sin await)
    if (ipAddress || userAgent) {
      supabase
        .from("eventos_riesgo")
        .insert({
          mesa_id: tokenData.mesa_id,
          tipo: "token_validado",
          nivel_riesgo: "bajo",
          detalle: JSON.stringify({
            ip: ipAddress,
            user_agent: userAgent,
            token_id: tokenData.id,
          }),
          created_at: new Date().toISOString(),
        })
        .then(() => {})
        .catch((err) => console.error("Error registrando acceso:", err));
    }

    return {
      ok: true,
      valido: true,
      mesa: {
        id: tokenData.mesas.id,
        name: tokenData.mesas.name,
        restaurant_id: tokenData.mesas.restaurant_id,
      },
      token_id: tokenData.id,
    };
  } catch (error) {
    console.error("Error en validarToken:", error);
    return {
      ok: false,
      valido: false,
      error: error.message || "Error al validar el token",
    };
  }
}

/**
 * Refresca el token de una mesa (genera uno nuevo y desactiva el anterior)
 * @param {number|string} mesaId - ID de la mesa
 * @returns {Promise<Object>} Nuevo token generado
 */
export async function refrescarToken(mesaId) {
  try {
    // Reutilizar la función de generar token
    return await generarTokenMesa(mesaId);
  } catch (error) {
    console.error("Error en refrescarToken:", error);
    throw error;
  }
}

/**
 * Obtiene información completa de una mesa incluyendo su token activo
 * @param {number|string} mesaId - ID de la mesa
 * @returns {Promise<Object>} Información completa de la mesa
 */
export async function obtenerMesaCompleta(mesaId) {
  try {
    const supabase = supabaseServer;

    const { data: mesa, error: mesaError } = await supabase
      .from("mesas")
      .select("*, restaurants(id, name, slug)")
      .eq("id", mesaId)
      .single();

    if (mesaError || !mesa) {
      throw new Error("Mesa no encontrada");
    }

    // Obtener token activo
    const tokenActivo = await obtenerTokenActivo(mesaId);

    return {
      mesa,
      tokenActivo,
    };
  } catch (error) {
    console.error("Error en obtenerMesaCompleta:", error);
    throw error;
  }
}

