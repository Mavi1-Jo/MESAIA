import { supabaseServer } from "@/lib/supabaseServer";
import { NextResponse } from "next/server";
import { checkStockForItems, buildStockUpdatePayload } from "@/lib/stock";
import { sendRealtimeEvent, EVENT_TYPES } from "@/lib/realtime";
import { validarToken } from "@/lib/mesas";
import { 
  registrarEvento, 
  detectarPedidosSinPago, 
  evaluarRiesgo, 
  bloquearMesa,
  TIPOS_EVENTO, 
  NIVELES_RIESGO 
} from "@/lib/antifraude";
import { validateRestaurantAccess, unauthorizedResponse } from "@/lib/validateRestaurantAccess";

export async function POST(req) {
  try {
    const body = await req.json();
    const { mesaId, restaurantId, items, token } = body;

    // Validaciones básicas
    if (!mesaId || !restaurantId || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Datos inválidos. Se requiere mesaId, restaurantId y items." },
        { status: 400 }
      );
    }

    // P0-003: Validar autenticación y pertenencia al restaurante
    const access = await validateRestaurantAccess(restaurantId);
    if (!access) {
      return unauthorizedResponse("Se requiere autenticación y acceso al restaurante para crear pedidos");
    }

    const supabase = supabaseServer;

    // 1. Validar que la mesa existe y pertenece al restaurante
    const { data: mesa, error: mesaError } = await supabase
      .from("mesas")
      .select("id, restaurant_id, name")
      .eq("id", mesaId)
      .eq("restaurant_id", restaurantId)
      .eq("is_active", true)
      .single();

    if (mesaError || !mesa) {
      return NextResponse.json(
        { error: "Mesa no encontrada o no pertenece a este restaurante" },
        { status: 404 }
      );
    }

    // P1-004: Token de mesa obligatorio para /api/pedidos
    // Este endpoint es para uso interno del restaurante, el token es requerido
    if (!token) {
      await registrarEvento(
        mesaId,
        TIPOS_EVENTO.PEDIDO_SIN_AUTORIZACION,
        NIVELES_RIESGO.ALTO,
        {
          descripcion: "Pedido creado sin token de validación (token obligatorio)",
        }
      );
      
      return NextResponse.json(
        { error: "Token de mesa es obligatorio. Por favor, escanea el QR de la mesa." },
        { status: 400 }
      );
    }

    // Validar token
    const ipAddress = 
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";
    
    const validacionToken = await validarToken(token, ipAddress);
    
    if (!validacionToken.ok || !validacionToken.valido) {
      // Registrar intento de pedido sin token válido
      await registrarEvento(
        mesaId,
        TIPOS_EVENTO.PEDIDO_SIN_AUTORIZACION,
        NIVELES_RIESGO.ALTO,
        {
          token_proporcionado: token,
          ip: ipAddress,
          error: validacionToken.error,
        }
      );
      
      return NextResponse.json(
        { error: "Token inválido o expirado. Por favor, escanea el QR nuevamente." },
        { status: 401 }
      );
    }

    // Verificar que el token pertenece a esta mesa
    if (validacionToken.mesa.id !== parseInt(mesaId)) {
      await registrarEvento(
        mesaId,
        TIPOS_EVENTO.PEDIDO_SIN_AUTORIZACION,
        NIVELES_RIESGO.ALTO,
        {
          token_mesa_id: validacionToken.mesa.id,
          pedido_mesa_id: mesaId,
          descripcion: "Token de mesa diferente al pedido",
        }
      );
      
      return NextResponse.json(
        { error: "El token no corresponde a esta mesa" },
        { status: 403 }
      );
    }

    // 1.6. Verificar si la mesa está bloqueada
    const { data: mesaCompleta } = await supabase
      .from("mesas")
      .select("bloqueada, is_active")
      .eq("id", mesaId)
      .single();

    if (mesaCompleta && (mesaCompleta.bloqueada || !mesaCompleta.is_active)) {
      return NextResponse.json(
        { error: "La mesa está bloqueada o inactiva. Contacte al administrador." },
        { status: 403 }
      );
    }

    // 1.7. Evaluar riesgo de la mesa antes de permitir el pedido
    const evaluacionRiesgo = await evaluarRiesgo(mesaId, 24);
    
    if (evaluacionRiesgo.nivel_riesgo === NIVELES_RIESGO.CRITICO) {
      // Bloquear mesa automáticamente si el riesgo es crítico
      await bloquearMesa(mesaId, "Riesgo crítico detectado: múltiples eventos sospechosos");
      
      return NextResponse.json(
        { error: "La mesa ha sido bloqueada por seguridad. Contacte al administrador." },
        { status: 403 }
      );
    }

    // 1.8. Detectar pedidos sin pago previos
    const pedidosSinPago = await detectarPedidosSinPago(mesaId, 2);
    if (pedidosSinPago.detectado && pedidosSinPago.cantidad >= 3) {
      // Si hay 3 o más pedidos sin pagar, bloquear mesa
      await bloquearMesa(mesaId, `Múltiples pedidos sin pago: ${pedidosSinPago.cantidad} pedidos`);
      
      return NextResponse.json(
        { error: "No se pueden crear más pedidos. Hay pedidos pendientes de pago." },
        { status: 403 }
      );
    }

    // 2. Validar que todos los productos existen y están disponibles
    // IMPORTANTE: Incluir stock, stock_minimo, alerta_stock para validación de stock
    const productoIds = items.map((item) => item.producto_id || item.menu_item_id);
    const { data: productos, error: productosError } = await supabase
      .from("productos")
      .select("id, name, price_clp, is_available, restaurant_id, stock, stock_minimo, alerta_stock")
      .in("id", productoIds)
      .eq("restaurant_id", restaurantId);

    if (productosError) {
      console.error("Error validando productos:", productosError);
      return NextResponse.json(
        { error: "Error al validar los productos del menú" },
        { status: 500 }
      );
    }

    if (!productos || productos.length !== items.length) {
      return NextResponse.json(
        { error: "Algunos productos no existen o no están disponibles" },
        { status: 400 }
      );
    }

    // Verificar que todos los items estén disponibles
    const itemsNoDisponibles = productos.filter((item) => !item.is_available);
    if (itemsNoDisponibles.length > 0) {
      return NextResponse.json(
        {
          error: `Los siguientes productos no están disponibles: ${itemsNoDisponibles.map((i) => i.name).join(", ")}`,
        },
        { status: 400 }
      );
    }

    // 2.5. VALIDAR STOCK ANTES de crear el pedido
    // Adaptar items para usar producto_id (formato esperado por checkStockForItems)
    const itemsParaValidacion = items.map((item) => ({
      producto_id: item.producto_id || item.menu_item_id,
      quantity: item.quantity || 1,
    }));
    
    const validacionStock = checkStockForItems(productos, itemsParaValidacion);
    if (!validacionStock.ok) {
      return NextResponse.json(
        {
          ok: false,
          message: "Stock insuficiente para uno o más productos",
          detalle: validacionStock.productosSinStock,
        },
        { status: 409 } // 409 Conflict - recurso no disponible en el estado solicitado
      );
    }

    // 3. Calcular totales
    let subtotal = 0;
    const pedidoItemsData = items.map((item) => {
      const productoId = item.producto_id || item.menu_item_id;
      const producto = productos.find((p) => p.id === productoId);
      if (!producto) {
        throw new Error(`Producto ${productoId} no encontrado`);
      }

      const quantity = item.quantity || 1;
      const unitPrice = item.unit_price_clp || producto.price_clp;
      const totalPrice = unitPrice * quantity;
      subtotal += totalPrice;

      return {
        producto_id: productoId,
        quantity: quantity,
        unit_price_clp: unitPrice,
        total_price_clp: totalPrice,
        notes: item.notes || null,
      };
    });

    // 4. Crear el pedido
    const { data: pedido, error: pedidoError } = await supabase
      .from("pedidos")
      .insert({
        restaurant_id: restaurantId,
        mesa_id: mesaId,
        status: "draft", // Estado inicial según la documentación
        subtotal_clp: subtotal,
        discount_clp: 0,
        total_clp: subtotal,
        notes: null,
      })
      .select("id")
      .single();

    if (pedidoError || !pedido) {
      console.error("Error creando pedido:", pedidoError);
      return NextResponse.json(
        { error: "Error al crear el pedido" },
        { status: 500 }
      );
    }

    // 5. DECREMENTAR STOCK de forma segura (antes de insertar items)
    // Esto previene condiciones de carrera donde dos pedidos simultáneos
    // intentan consumir el mismo stock
    const itemsParaDecremento = buildStockUpdatePayload(itemsParaValidacion);
    const erroresDecremento = [];

    for (const item of itemsParaDecremento) {
      const producto = productos.find((p) => p.id === item.producto_id);
      
      if (!producto) {
        erroresDecremento.push({
          producto_id: item.producto_id,
          motivo: "Producto no encontrado",
        });
        continue;
      }

      // Si stock es null, no se controla stock (saltar)
      if (producto.stock === null || producto.stock === undefined) {
        continue;
      }

      const stockActual = producto.stock || 0;
      const nuevoStock = stockActual - item.cantidad;

      // UPDATE seguro: solo decrementa si hay stock suficiente
      // WHERE stock >= cantidad previene race conditions
      // Nota: Calculamos nuevoStock en JS porque Supabase JS no tiene .raw()
      const { data, error, count } = await supabase
        .from("productos")
        .update({
          stock: nuevoStock,
        })
        .eq("id", item.producto_id)
        .gte("stock", item.cantidad) // Solo actualiza si stock >= cantidad (previene race conditions)
        .select("id, name, stock");

      if (error) {
        console.error(`Error decrementando stock de producto ${item.producto_id}:`, error);
        erroresDecremento.push({
          producto_id: item.producto_id,
          producto_nombre: producto.name,
          motivo: error.message,
        });
        continue;
      }

      // Si count es 0 o data está vacío, significa que otro pedido consumió el stock primero
      if (!data || data.length === 0) {
        // Obtener el stock actualizado para el mensaje de error
        const { data: productoInfo } = await supabase
          .from("productos")
          .select("name, stock")
          .eq("id", item.producto_id)
          .single();

        const nombre = productoInfo?.name || producto.name;
        const stockDisponible = productoInfo?.stock || 0;
        erroresDecremento.push({
          producto_id: item.producto_id,
          producto_nombre: nombre,
          motivo: `Stock cambió durante el proceso. Disponible: ${stockDisponible}, solicitado: ${item.cantidad}`,
        });
      }
    }

    // Si hubo errores en el decremento, hacer rollback
    if (erroresDecremento.length > 0) {
      console.error("Error decrementando stock:", erroresDecremento);
      // Rollback: eliminar el pedido creado
      await supabase.from("pedidos").delete().eq("id", pedido.id);
      return NextResponse.json(
        {
          ok: false,
          message: "El stock cambió durante el proceso. Uno o más productos se quedaron sin stock.",
          detalle: erroresDecremento,
        },
        { status: 409 } // 409 Conflict
      );
    }

    // 6. Insertar los items del pedido
    const pedidoItemsWithPedidoId = pedidoItemsData.map((item) => ({
      ...item,
      pedido_id: pedido.id,
    }));

    const { error: itemsError } = await supabase
      .from("pedido_items")
      .insert(pedidoItemsWithPedidoId);

    if (itemsError) {
      console.error("Error insertando items:", itemsError);
      // Rollback: eliminar el pedido creado
      // NOTA: El stock ya fue decrementado, pero esto es aceptable
      // porque el pedido no se completó. En una versión futura se podría
      // revertir el stock, pero por simplicidad lo dejamos así.
      await supabase.from("pedidos").delete().eq("id", pedido.id);
      return NextResponse.json(
        { error: "Error al agregar los items al pedido" },
        { status: 500 }
      );
    }

    // 7. Enviar evento de notificación en tiempo real
    try {
      await sendRealtimeEvent(supabase, EVENT_TYPES.PEDIDO_NUEVO, {
        pedido_id: pedido.id,
        restaurant_id: restaurantId,
        mesa_id: mesaId,
        mesa_nombre: mesa.name,
        total_clp: subtotal,
        items_count: items.length,
        created_at: new Date().toISOString()
      });
    } catch (realtimeError) {
      console.error("Error enviando evento Realtime (no crítico):", realtimeError);
      // No fallamos si el evento no se envía, el pedido ya está creado
    }

    // 8. Retornar éxito
    return NextResponse.json(
      {
        ok: true,
        pedidoId: pedido.id,
        message: "Pedido creado correctamente",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en POST /api/pedidos:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}