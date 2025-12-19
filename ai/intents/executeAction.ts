import { IntentType, ParsedData, ActionExecutionResult } from './intentTypes';
import { supabaseServer } from '@/lib/supabaseServer';

/**
 * Ejecuta la acción correspondiente a una intención detectada
 */
export async function executeAction(
  intent: IntentType,
  parsedData: ParsedData,
  context: {
    restaurant_id: string;
    table_id?: string;
    conversation_id?: string;
    user_id?: string;
  }
): Promise<ActionExecutionResult> {
  try {
    let result: ActionExecutionResult;

    switch (intent) {
      case IntentType.ASK_MENU:
        result = await handleAskMenu(context);
        break;

      case IntentType.ASK_INGREDIENTS:
        result = await handleAskIngredients(parsedData, context);
        break;

      case IntentType.ASK_TIME:
        result = await handleAskTime(parsedData, context);
        break;

      case IntentType.CREATE_ORDER:
        result = await handleCreateOrder(parsedData, context);
        break;

      case IntentType.MODIFY_ORDER:
        result = await handleModifyOrder(parsedData, context);
        break;

      case IntentType.CANCEL_ORDER:
        result = await handleCancelOrder(parsedData, context);
        break;

      case IntentType.ASK_STATUS:
        result = await handleAskStatus(parsedData, context);
        break;

      case IntentType.ASK_BILL:
        result = await handleAskBill(context);
        break;

      case IntentType.PAY:
        result = await handlePay(parsedData, context);
        break;

      case IntentType.RESERVATION:
        result = await handleReservation(parsedData, context);
        break;

      case IntentType.COMPLAINT:
        result = await handleComplaint(parsedData, context);
        break;

      case IntentType.GREETING:
        result = {
          success: true,
          message: '¡Hola! Soy Mesa IA, tu asistente virtual. ¿En qué puedo ayudarte hoy?',
          actionExecuted: false,
        };
        break;

      case IntentType.FALLBACK:
      default:
        result = {
          success: true,
          message: '',
          actionExecuted: false,
        };
        break;
    }

    // Registrar ejecución de acción
    await logActionExecution({
      restaurant_id: context.restaurant_id,
      table_id: context.table_id || null,
      conversation_id: context.conversation_id || null,
      user_id: context.user_id || null,
      intent,
      parsed_data: parsedData,
      action_executed: result.actionExecuted,
      success: result.success,
      response_message: result.message,
    });

    return result;
  } catch (error) {
    console.error('Error ejecutando acción:', error);
    return {
      success: false,
      message: 'Lo siento, hubo un error al procesar tu solicitud. Por favor, intenta de nuevo.',
      actionExecuted: false,
    };
  }
}

/**
 * Retorna el menú actualizado del restaurante
 */
async function handleAskMenu(context: {
  restaurant_id: string;
}): Promise<ActionExecutionResult> {
  try {
    const supabase = supabaseServer;
    const { data: menuItems, error } = await supabase
      .from('menu_items')
      .select('id, name, description, price_clp, menu_categories(name)')
      .eq('restaurant_id', context.restaurant_id)
      .eq('is_available', true)
      .order('name');

    if (error) {
      throw error;
    }

    if (!menuItems || menuItems.length === 0) {
      return {
        success: true,
        message: 'Por el momento no hay platos disponibles en el menú.',
        actionExecuted: false,
      };
    }

    // Agrupar por categoría
    const byCategory: Record<string, typeof menuItems> = {};
    menuItems.forEach((item: any) => {
      const category = item.menu_categories?.name || 'Sin categoría';
      if (!byCategory[category]) {
        byCategory[category] = [];
      }
      byCategory[category].push(item);
    });

    let message = 'Aquí está nuestro menú:\n\n';
    Object.entries(byCategory).forEach(([category, items]) => {
      message += `**${category}**\n`;
      items.forEach((item: any) => {
        message += `• ${item.name}`;
        if (item.description) {
          message += ` - ${item.description}`;
        }
        message += ` - $${item.price_clp.toLocaleString('es-CL')}\n`;
      });
      message += '\n';
    });

    return {
      success: true,
      message: message.trim(),
      actionExecuted: false,
      data: { menuItems },
    };
  } catch (error) {
    console.error('Error obteniendo menú:', error);
    return {
      success: false,
      message: 'No pude obtener el menú en este momento.',
      actionExecuted: false,
    };
  }
}

/**
 * Busca ingredientes de un plato
 */
async function handleAskIngredients(
  parsedData: ParsedData,
  context: { restaurant_id: string }
): Promise<ActionExecutionResult> {
  try {
    if (!parsedData.item_id && !parsedData.item_name) {
      return {
        success: false,
        message: '¿De qué plato te gustaría saber los ingredientes?',
        actionExecuted: false,
      };
    }

    const supabase = supabaseServer;
    let itemId = parsedData.item_id;

    // Si no hay item_id, buscar por nombre
    if (!itemId && parsedData.item_name) {
      const { data: item } = await supabase
        .from('menu_items')
        .select('id')
        .eq('restaurant_id', context.restaurant_id)
        .ilike('name', `%${parsedData.item_name}%`)
        .eq('is_available', true)
        .limit(1)
        .maybeSingle();

      itemId = item?.id || null;
    }

    if (!itemId) {
      return {
        success: false,
        message: `No encontré el plato "${parsedData.item_name || 'solicitado'}" en el menú.`,
        actionExecuted: false,
      };
    }

    const { data: item, error } = await supabase
      .from('menu_items')
      .select('name, description, ingredients')
      .eq('id', itemId)
      .maybeSingle();

    if (error || !item) {
      throw error || new Error('Item no encontrado');
    }

    let message = `**${item.name}**\n\n`;
    if (item.ingredients) {
      message += `Ingredientes: ${item.ingredients}`;
    } else if (item.description) {
      message += `Descripción: ${item.description}\n\n`;
      message += 'Para información detallada de ingredientes, consulta con el personal.';
    } else {
      message += 'No tengo información detallada de ingredientes. ¿Te gustaría consultar con el personal?';
    }

    return {
      success: true,
      message,
      actionExecuted: false,
      data: { item },
    };
  } catch (error) {
    console.error('Error obteniendo ingredientes:', error);
    return {
      success: false,
      message: 'No pude obtener la información de ingredientes.',
      actionExecuted: false,
    };
  }
}

/**
 * Estima tiempo según carga de cocina
 */
async function handleAskTime(
  parsedData: ParsedData,
  context: { restaurant_id: string; table_id?: string }
): Promise<ActionExecutionResult> {
  try {
    const supabase = supabaseServer;

    // Contar pedidos activos en cocina
    const { data: activeOrders, error: ordersError } = await supabase
      .from('orders')
      .select('id')
      .eq('restaurant_id', context.restaurant_id)
      .in('status', ['sent_to_kitchen', 'in_preparation', 'pending_payment'])
      .gte('created_at', new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()); // Últimas 2 horas

    if (ordersError) {
      throw ordersError;
    }

    const activeCount = activeOrders?.length || 0;
    
    // Estimación básica: 15-20 min base + 2-3 min por pedido activo
    const baseTime = 15;
    const additionalTime = Math.min(activeCount * 2, 15); // Máximo 15 min adicionales
    const estimatedMinutes = baseTime + additionalTime;

    let message = `El tiempo estimado de preparación es de aproximadamente **${estimatedMinutes} minutos**.`;
    
    if (activeCount > 5) {
      message += '\n\nNota: La cocina está bastante ocupada en este momento, por lo que el tiempo puede variar.';
    }

    // Si hay un pedido específico, verificar su estado
    if (parsedData.order_id_for_time && context.table_id) {
      const { data: order } = await supabase
        .from('orders')
        .select('status, created_at')
        .eq('id', parsedData.order_id_for_time)
        .eq('table_id', context.table_id)
        .maybeSingle();

      if (order) {
        const elapsed = Math.floor(
          (Date.now() - new Date(order.created_at).getTime()) / 60000
        );
        message += `\n\nTu pedido fue creado hace ${elapsed} minutos y está en estado: ${order.status}.`;
      }
    }

    return {
      success: true,
      message,
      actionExecuted: false,
      data: { estimatedMinutes, activeOrdersCount: activeCount },
    };
  } catch (error) {
    console.error('Error estimando tiempo:', error);
    return {
      success: false,
      message: 'No pude estimar el tiempo en este momento. El tiempo promedio es de 15-20 minutos.',
      actionExecuted: false,
    };
  }
}

/**
 * Crea un pedido temporal (orders_temp)
 */
async function handleCreateOrder(
  parsedData: ParsedData,
  context: {
    restaurant_id: string;
    table_id?: string;
    conversation_id?: string;
  }
): Promise<ActionExecutionResult> {
  try {
    if (!parsedData.item_id && !parsedData.item_name) {
      return {
        success: false,
        message: '¿Qué plato te gustaría agregar a tu pedido?',
        actionExecuted: false,
      };
    }

    if (!context.table_id) {
      return {
        success: false,
        message: 'No se pudo identificar tu mesa. Por favor, escanea el código QR nuevamente.',
        actionExecuted: false,
      };
    }

    const supabase = supabaseServer;

    // Buscar item si solo tenemos el nombre
    let itemId = parsedData.item_id;
    if (!itemId && parsedData.item_name) {
      const { data: item } = await supabase
        .from('menu_items')
        .select('id, name, price_clp')
        .eq('restaurant_id', context.restaurant_id)
        .ilike('name', `%${parsedData.item_name}%`)
        .eq('is_available', true)
        .limit(1)
        .maybeSingle();

      if (!item) {
        return {
          success: false,
          message: `No encontré "${parsedData.item_name}" en el menú. ¿Podrías verificar el nombre?`,
          actionExecuted: false,
        };
      }
      itemId = item.id;
    }

    // Verificar que el item existe y está disponible
    const { data: item, error: itemError } = await supabase
      .from('menu_items')
      .select('id, name, price_clp, is_available')
      .eq('id', itemId)
      .eq('restaurant_id', context.restaurant_id)
      .maybeSingle();

    if (itemError || !item) {
      return {
        success: false,
        message: 'No se encontró el plato en el menú.',
        actionExecuted: false,
      };
    }

    if (!item.is_available) {
      return {
        success: false,
        message: `Lo siento, "${item.name}" no está disponible en este momento.`,
        actionExecuted: false,
      };
    }

    const quantity = parsedData.quantity || 1;

    // Insertar en orders_temp
    const { data: tempOrder, error: insertError } = await supabase
      .from('orders_temp')
      .insert({
        restaurant_id: context.restaurant_id,
        table_id: context.table_id,
        conversation_id: context.conversation_id || null,
        menu_item_id: itemId,
        quantity,
        notes: parsedData.notes || null,
        unit_price_clp: item.price_clp,
        total_price_clp: item.price_clp * quantity,
      })
      .select()
      .single();

    if (insertError) {
      throw insertError;
    }

    const message = `✅ **${item.name}** ${quantity > 1 ? `(x${quantity})` : ''} agregado a tu pedido${parsedData.notes ? ` con nota: "${parsedData.notes}"` : ''}.`;

    return {
      success: true,
      message,
      actionExecuted: true,
      data: { tempOrder, item },
    };
  } catch (error) {
    console.error('Error creando pedido:', error);
    return {
      success: false,
      message: 'No pude agregar el plato a tu pedido. Por favor, intenta de nuevo.',
      actionExecuted: false,
    };
  }
}

/**
 * Modifica un pedido temporal
 */
async function handleModifyOrder(
  parsedData: ParsedData,
  context: {
    restaurant_id: string;
    table_id?: string;
  }
): Promise<ActionExecutionResult> {
  try {
    if (!context.table_id) {
      return {
        success: false,
        message: 'No se pudo identificar tu mesa.',
        actionExecuted: false,
      };
    }

    const supabase = supabaseServer;

    // Buscar el item en orders_temp
    const { data: tempOrder, error: findError } = await supabase
      .from('orders_temp')
      .select('id, menu_item_id, quantity, notes, menu_items(name)')
      .eq('table_id', context.table_id)
      .eq('restaurant_id', context.restaurant_id)
      .eq('menu_item_id', parsedData.item_id || '')
      .maybeSingle();

    if (findError || !tempOrder) {
      return {
        success: false,
        message: 'No encontré ese plato en tu pedido actual.',
        actionExecuted: false,
      };
    }

    // Actualizar
    const updates: any = {};
    if (parsedData.quantity !== undefined) {
      updates.quantity = parsedData.quantity;
      // Recalcular total
      const { data: item } = await supabase
        .from('menu_items')
        .select('price_clp')
        .eq('id', tempOrder.menu_item_id)
        .maybeSingle();
      if (item) {
        updates.total_price_clp = item.price_clp * parsedData.quantity;
      }
    }
    if (parsedData.notes !== undefined) {
      updates.notes = parsedData.notes;
    }

    const { error: updateError } = await supabase
      .from('orders_temp')
      .update(updates)
      .eq('id', tempOrder.id);

    if (updateError) {
      throw updateError;
    }

    const itemName = (tempOrder.menu_items as any)?.name || 'el plato';
    const message = `✅ Pedido actualizado: ${itemName}${parsedData.quantity ? ` - Cantidad: ${parsedData.quantity}` : ''}${parsedData.notes ? ` - Notas: "${parsedData.notes}"` : ''}`;

    return {
      success: true,
      message,
      actionExecuted: true,
    };
  } catch (error) {
    console.error('Error modificando pedido:', error);
    return {
      success: false,
      message: 'No pude modificar tu pedido. Por favor, intenta de nuevo.',
      actionExecuted: false,
    };
  }
}

/**
 * Cancela un item del pedido temporal
 */
async function handleCancelOrder(
  parsedData: ParsedData,
  context: {
    restaurant_id: string;
    table_id?: string;
  }
): Promise<ActionExecutionResult> {
  try {
    if (!context.table_id) {
      return {
        success: false,
        message: 'No se pudo identificar tu mesa.',
        actionExecuted: false,
      };
    }

    const supabase = supabaseServer;

    // Si hay item_id específico, eliminar solo ese
    if (parsedData.item_id) {
      const { data: deleted, error } = await supabase
        .from('orders_temp')
        .delete()
        .eq('table_id', context.table_id)
        .eq('restaurant_id', context.restaurant_id)
        .eq('menu_item_id', parsedData.item_id)
        .select('menu_items(name)')
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!deleted) {
        return {
          success: false,
          message: 'No encontré ese plato en tu pedido.',
          actionExecuted: false,
        };
      }

      const itemName = (deleted.menu_items as any)?.name || 'el plato';
      return {
        success: true,
        message: `✅ ${itemName} eliminado de tu pedido.`,
        actionExecuted: true,
      };
    }

    // Si no hay item_id, eliminar todo el pedido temporal
    const { error } = await supabase
      .from('orders_temp')
      .delete()
      .eq('table_id', context.table_id)
      .eq('restaurant_id', context.restaurant_id);

    if (error) {
      throw error;
    }

    return {
      success: true,
      message: '✅ Tu pedido ha sido cancelado.',
      actionExecuted: true,
    };
  } catch (error) {
    console.error('Error cancelando pedido:', error);
    return {
      success: false,
      message: 'No pude cancelar tu pedido. Por favor, intenta de nuevo.',
      actionExecuted: false,
    };
  }
}

/**
 * Consulta el estado de un pedido
 */
async function handleAskStatus(
  parsedData: ParsedData,
  context: {
    restaurant_id: string;
    table_id?: string;
  }
): Promise<ActionExecutionResult> {
  try {
    if (!context.table_id) {
      return {
        success: false,
        message: 'No se pudo identificar tu mesa.',
        actionExecuted: false,
      };
    }

    const supabase = supabaseServer;

    // Buscar pedidos de la mesa
    const { data: orders, error } = await supabase
      .from('orders')
      .select('id, status, created_at, total_clp')
      .eq('table_id', context.table_id)
      .eq('restaurant_id', context.restaurant_id)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) {
      throw error;
    }

    if (!orders || orders.length === 0) {
      // Verificar si hay pedido temporal
      const { data: tempItems } = await supabase
        .from('orders_temp')
        .select('id')
        .eq('table_id', context.table_id)
        .eq('restaurant_id', context.restaurant_id);

      if (tempItems && tempItems.length > 0) {
        return {
          success: true,
          message: 'Tienes un pedido en preparación. Aún no ha sido confirmado.',
          actionExecuted: false,
        };
      }

      return {
        success: true,
        message: 'No tienes pedidos activos en este momento.',
        actionExecuted: false,
      };
    }

    const order = orders[0];
    const statusMap: Record<string, string> = {
      draft: 'Borrador',
      pending_payment: 'Pendiente de pago',
      paid: 'Pagado',
      sent_to_kitchen: 'Enviado a cocina',
      in_preparation: 'En preparación',
      served: 'Servido',
      cancelled: 'Cancelado',
    };

    const statusText = statusMap[order.status] || order.status;
    const elapsed = Math.floor(
      (Date.now() - new Date(order.created_at).getTime()) / 60000
    );

    let message = `**Estado de tu pedido:**\n`;
    message += `Estado: ${statusText}\n`;
    message += `Creado hace: ${elapsed} minutos\n`;
    if (order.total_clp) {
      message += `Total: $${order.total_clp.toLocaleString('es-CL')}`;
    }

    return {
      success: true,
      message,
      actionExecuted: false,
      data: { order },
    };
  } catch (error) {
    console.error('Error consultando estado:', error);
    return {
      success: false,
      message: 'No pude consultar el estado de tu pedido.',
      actionExecuted: false,
    };
  }
}

/**
 * Muestra la cuenta/total
 */
async function handleAskBill(context: {
  restaurant_id: string;
  table_id?: string;
}): Promise<ActionExecutionResult> {
  try {
    if (!context.table_id) {
      return {
        success: false,
        message: 'No se pudo identificar tu mesa.',
        actionExecuted: false,
      };
    }

    const supabase = supabaseServer;

    // Sumar items temporales
    const { data: tempItems, error: tempError } = await supabase
      .from('orders_temp')
      .select('menu_items(name), quantity, total_price_clp')
      .eq('table_id', context.table_id)
      .eq('restaurant_id', context.restaurant_id);

    if (tempError) {
      throw tempError;
    }

    if (!tempItems || tempItems.length === 0) {
      return {
        success: true,
        message: 'No tienes items en tu pedido actual.',
        actionExecuted: false,
      };
    }

    let message = '**Tu cuenta:**\n\n';
    let total = 0;

    tempItems.forEach((item: any) => {
      const name = item.menu_items?.name || 'Item';
      const qty = item.quantity || 1;
      const price = item.total_price_clp || 0;
      total += price;
      message += `${name} x${qty} - $${price.toLocaleString('es-CL')}\n`;
    });

    message += `\n**Total: $${total.toLocaleString('es-CL')}**`;

    return {
      success: true,
      message,
      actionExecuted: false,
      data: { items: tempItems, total },
    };
  } catch (error) {
    console.error('Error obteniendo cuenta:', error);
    return {
      success: false,
      message: 'No pude obtener tu cuenta en este momento.',
      actionExecuted: false,
    };
  }
}

/**
 * Prepara URL de pago Flow
 */
async function handlePay(
  parsedData: ParsedData,
  context: {
    restaurant_id: string;
    table_id?: string;
  }
): Promise<ActionExecutionResult> {
  try {
    if (!context.table_id) {
      return {
        success: false,
        message: 'No se pudo identificar tu mesa.',
        actionExecuted: false,
      };
    }

    const supabase = supabaseServer;

    // Calcular total de items temporales
    const { data: tempItems, error: tempError } = await supabase
      .from('orders_temp')
      .select('total_price_clp')
      .eq('table_id', context.table_id)
      .eq('restaurant_id', context.restaurant_id);

    if (tempError) {
      throw tempError;
    }

    const total = tempItems?.reduce((sum, item) => sum + (item.total_price_clp || 0), 0) || 0;

    if (total === 0) {
      return {
        success: false,
        message: 'No tienes items en tu pedido para pagar.',
        actionExecuted: false,
      };
    }

    // Aquí normalmente se generaría la URL de Flow
    // Por ahora, retornamos un mensaje informativo
    const paymentUrl = `/pago?table_id=${context.table_id}&amount=${total}`;

    return {
      success: true,
      message: `Tu total es $${total.toLocaleString('es-CL')}. Para proceder con el pago, por favor confirma tu pedido primero.`,
      actionExecuted: false,
      data: { total, paymentUrl },
    };
  } catch (error) {
    console.error('Error procesando pago:', error);
    return {
      success: false,
      message: 'No pude procesar la solicitud de pago.',
      actionExecuted: false,
    };
  }
}

/**
 * Crea una reserva
 */
async function handleReservation(
  parsedData: ParsedData,
  context: { restaurant_id: string }
): Promise<ActionExecutionResult> {
  try {
    if (!parsedData.reservation_date || !parsedData.reservation_time || !parsedData.party_size) {
      return {
        success: false,
        message: 'Para hacer una reserva necesito: fecha, hora y cantidad de personas. ¿Podrías proporcionarme estos datos?',
        actionExecuted: false,
      };
    }

    const supabase = supabaseServer;

    // Insertar reserva
    const { data: reservation, error } = await supabase
      .from('reservations')
      .insert({
        restaurant_id: context.restaurant_id,
        customer_name: parsedData.customer_name || 'Cliente',
        customer_phone: parsedData.customer_phone || null,
        customer_email: parsedData.customer_email || null,
        party_size: parsedData.party_size,
        reservation_date: parsedData.reservation_date,
        reservation_time: parsedData.reservation_time,
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    const message = `✅ **Reserva confirmada**\n\nFecha: ${parsedData.reservation_date}\nHora: ${parsedData.reservation_time}\nPersonas: ${parsedData.party_size}\n\nTe contactaremos pronto para confirmar los detalles.`;

    return {
      success: true,
      message,
      actionExecuted: true,
      data: { reservation },
    };
  } catch (error) {
    console.error('Error creando reserva:', error);
    return {
      success: false,
      message: 'No pude crear la reserva. Por favor, intenta de nuevo o contacta al restaurante directamente.',
      actionExecuted: false,
    };
  }
}

/**
 * Registra una queja
 */
async function handleComplaint(
  parsedData: ParsedData,
  context: {
    restaurant_id: string;
    table_id?: string;
    conversation_id?: string;
  }
): Promise<ActionExecutionResult> {
  try {
    // Registrar en una tabla de quejas o en customer_behavior
    const supabase = supabaseServer;

    // Intentar insertar en customer_behavior si existe, sino solo loguear
    const complaintData = {
      restaurant_id: context.restaurant_id,
      table_id: context.table_id || null,
      event_type: 'complaint',
      raw_text: parsedData.complaint_details || '',
      metadata: {
        complaint_type: parsedData.complaint_type || 'general',
        details: parsedData.complaint_details,
      },
      created_at: new Date().toISOString(),
    };

    // Intentar insertar (puede fallar si la tabla no existe, pero no es crítico)
    try {
      await supabase.from('customer_behavior').insert(complaintData);
    } catch (e) {
      console.log('Tabla customer_behavior no disponible, solo logueando');
    }

    const message = 'Lamento mucho la inconveniencia. He registrado tu queja y el personal del restaurante será notificado. ¿Hay algo más en lo que pueda ayudarte?';

    return {
      success: true,
      message,
      actionExecuted: true,
    };
  } catch (error) {
    console.error('Error registrando queja:', error);
    return {
      success: false,
      message: 'Gracias por tu feedback. El personal será notificado.',
      actionExecuted: false,
    };
  }
}

/**
 * Registra la ejecución de una acción
 */
async function logActionExecution(event: {
  restaurant_id: string;
  table_id: string | null;
  conversation_id: string | null;
  user_id: string | null;
  intent: IntentType;
  parsed_data: ParsedData;
  action_executed: boolean;
  success: boolean;
  response_message: string;
}): Promise<void> {
  try {
    const supabase = supabaseServer;
    
    // Buscar el último intent_event para esta conversación/mesa
    const query = supabase
      .from('intent_events')
      .select('id')
      .eq('restaurant_id', event.restaurant_id)
      .order('created_at', { ascending: false })
      .limit(1);

    if (event.table_id) {
      query.eq('table_id', event.table_id);
    } else if (event.conversation_id) {
      query.eq('conversation_id', event.conversation_id);
    }

    const { data: lastEvent } = await query.maybeSingle();

    if (lastEvent) {
      // Actualizar el último intent_event con action_executed
      await supabase
        .from('intent_events')
        .update({
          action_executed: event.action_executed,
          action_success: event.success,
          action_response: event.response_message,
          action_executed_at: new Date().toISOString(),
        })
        .eq('id', lastEvent.id);
    }
  } catch (error) {
    console.error('Error registrando ejecución de acción:', error);
    // No lanzar error
  }
}

