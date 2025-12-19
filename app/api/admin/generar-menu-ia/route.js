import { supabaseServer } from "@/lib/supabaseServer";
import { NextResponse } from "next/server";
import { generarTextoMenuIA } from "@/lib/iaMenu";

/**
 * Endpoint POST para generar contenido IA del menú
 * 
 * Body esperado:
 * {
 *   modo: "todos" | "solo_vacios"
 * }
 * 
 * - "todos": procesa todos los productos activos
 * - "solo_vacios": solo productos donde descripcion_ia es null o vacía
 */
export async function POST(req) {
  try {
    // Validar que el body sea JSON válido
    let body;
    try {
      body = await req.json();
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
    if (!modo || (modo !== "todos" && modo !== "solo_vacios")) {
      return NextResponse.json(
        { 
          error: "Bad Request",
          message: 'El campo "modo" es requerido y debe ser "todos" o "solo_vacios"'
        },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;

    // 1. Obtener productos según el modo
    let query = supabase
      .from("productos")
      .select("id, name, description, price_clp, restaurant_id")
      .eq("is_available", true);

    // Si es "solo_vacios", filtrar por descripcion_ia null o vacía
    if (modo === "solo_vacios") {
      query = query.or("descripcion_ia.is.null,descripcion_ia.eq.");
    }

    const { data: productos, error: productosError } = await query;

    if (productosError) {
      console.error("Error obteniendo productos:", productosError);
      return NextResponse.json(
        { 
          error: "Internal Server Error",
          message: "Error al obtener los productos de la base de datos",
          details: process.env.NODE_ENV === "development" ? productosError.message : undefined
        },
        { status: 500 }
      );
    }

    if (!productos || productos.length === 0) {
      return NextResponse.json(
        {
          procesados: 0,
          actualizados: [],
          errores: [],
          mensaje:
            modo === "solo_vacios"
              ? "No hay productos sin descripción IA para procesar"
              : "No hay productos activos para procesar",
        },
        { status: 200 }
      );
    }

    // 2. Procesar cada producto
    const actualizados = [];
    const errores = [];

    for (const producto of productos) {
      try {
        // Preparar objeto para la función de IA
        const productoParaIA = {
          nombre: producto.name,
          descripcion: producto.description || null,
          categoria: null, // Campo no disponible en la estructura actual
          precio: producto.price_clp || null,
        };

        // Generar contenido IA
        const contenidoIA = await generarTextoMenuIA(productoParaIA);

        // Actualizar el producto en la base de datos
        const { error: updateError } = await supabase
          .from("productos")
          .update({
            descripcion_ia: contenidoIA.descripcion_ia,
            tags_ia: contenidoIA.tags_ia,
            upsell_ia: contenidoIA.upsell_ia,
            ultima_actualizacion_ia: new Date().toISOString(),
          })
          .eq("id", producto.id);

        if (updateError) {
          console.error(
            `Error actualizando producto ${producto.id}:`,
            updateError
          );
          errores.push({
            producto_id: producto.id,
            nombre: producto.name,
            motivo: updateError.message,
          });
        } else {
          actualizados.push({
            id: producto.id,
            nombre: producto.name,
          });
        }
      } catch (error) {
        // Si falla la generación de IA, registrar el error pero continuar
        console.error(
          `Error generando IA para producto ${producto.id} (${producto.name}):`,
          error
        );
        errores.push({
          producto_id: producto.id,
          nombre: producto.name,
          motivo: error.message || "Error desconocido al generar contenido IA",
        });
      }
    }

    // 3. Retornar resultado
    return NextResponse.json(
      {
        procesados: productos.length,
        actualizados: actualizados,
        errores: errores,
        mensaje: `Procesados ${productos.length} productos. ${actualizados.length} actualizados correctamente, ${errores.length} con errores.`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en POST /api/admin/generar-menu-ia:", error);
    
    // Manejar diferentes tipos de errores
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { 
          error: "Bad Request",
          message: "Error al parsear el JSON del cuerpo de la solicitud"
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { 
        error: "Internal Server Error",
        message: error instanceof Error ? error.message : "Error interno del servidor",
        details: process.env.NODE_ENV === "development" ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}

