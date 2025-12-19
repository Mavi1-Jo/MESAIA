import { NextResponse } from "next/server";
import { protectRoute } from "@/auth/protectRoute";
import { generarTextoMenuIA } from "@/lib/iaMenu";
import { supabaseServer } from "@/lib/supabaseServer";

/**
 * Endpoint POST protegido para generar contenido IA del menú
 * Requiere permiso: manage_menu
 * 
 * Este es un ejemplo de cómo proteger una ruta API con protectRoute
 * 
 * Body esperado:
 * {
 *   modo: "todos" | "solo_vacios"
 * }
 */
export async function POST(req) {
  return protectRoute(req, 'manage_menu', async (user, request) => {
    try {
      // Validar que el body sea JSON válido
      let body;
      try {
        body = await request.json();
      } catch (parseError) {
        return NextResponse.json(
          { 
            error: "Bad Request",
            message: "El cuerpo de la solicitud debe ser JSON válido"
          },
          { status: 400 }
        );
      }

      const { modo } = body;

      // Validar modo
      if (modo && !["todos", "solo_vacios"].includes(modo)) {
        return NextResponse.json(
          { 
            error: "Bad Request",
            message: "El parámetro 'modo' debe ser 'todos' o 'solo_vacios'"
          },
          { status: 400 }
        );
      }

      const supabase = supabaseServer;

      // Construir query según modo
      let query = supabase
        .from("productos")
        .select("id, name, description, description_ia")
        .eq("is_available", true);

      // Si modo es "solo_vacios", filtrar productos sin descripción IA
      if (modo === "solo_vacios") {
        query = query.or("description_ia.is.null,description_ia.eq.");
      }

      const { data: productos, error: productosError } = await query;

      if (productosError) {
        console.error("Error obteniendo productos:", productosError);
        return NextResponse.json(
          { 
            error: "Internal Server Error",
            message: "Error al obtener productos desde la base de datos"
          },
          { status: 500 }
        );
      }

      if (!productos || productos.length === 0) {
        return NextResponse.json(
          { 
            message: "No hay productos para procesar",
            processed: 0
          },
          { status: 200 }
        );
      }

      // Procesar cada producto con IA
      let processed = 0;
      let errors = [];

      for (const producto of productos) {
        try {
          const descripcionIA = await generarTextoMenuIA(producto.name, producto.description);

          // Actualizar producto con descripción IA
          const { error: updateError } = await supabase
            .from("productos")
            .update({ description_ia: descripcionIA })
            .eq("id", producto.id);

          if (updateError) {
            console.error(`Error actualizando producto ${producto.id}:`, updateError);
            errors.push({ producto_id: producto.id, error: updateError.message });
          } else {
            processed++;
          }
        } catch (error) {
          console.error(`Error procesando producto ${producto.id}:`, error);
          errors.push({ producto_id: producto.id, error: error.message });
        }
      }

      return NextResponse.json(
        {
          message: `Procesados ${processed} de ${productos.length} productos`,
          processed,
          total: productos.length,
          errors: errors.length > 0 ? errors : undefined
        },
        { status: 200 }
      );
    } catch (error) {
      console.error("Error en generar-menu-ia:", error);
      return NextResponse.json(
        { 
          error: "Internal Server Error",
          message: "Error inesperado al procesar la solicitud"
        },
        { status: 500 }
      );
    }
  });
}

