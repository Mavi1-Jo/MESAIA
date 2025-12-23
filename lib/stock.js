/**
 * MESA IA - Helpers de Stock Inteligente
 * 
 * Funciones puras y reutilizables para la gestión de stock
 * que serán utilizadas por:
 * - API de pedidos (validación y decremento)
 * - Frontend de mesa (validación en cliente)
 * - Panel de cocina (visualización)
 * - Módulos de IA (predicciones y recomendaciones)
 */

/**
 * Valida si hay stock suficiente para los items del pedido
 * 
 * @param {Array} products - Lista de productos desde Supabase (tabla productos)
 * @param {Array} itemsPedido - Lista de items que el cliente quiere pedir
 *   Cada item debe tener: { producto_id: number, quantity: number }
 * @returns {Object} 
 *   - Si todo está bien: { ok: true }
 *   - Si hay problemas: { ok: false, reason: "mensaje", productosSinStock: Array }
 * 
 * @example
 * const products = [
 *   { id: 1, name: 'Hamburguesa', stock: 5 },
 *   { id: 2, name: 'Papas', stock: 10 }
 * ];
 * const itemsPedido = [
 *   { producto_id: 1, quantity: 3 },
 *   { producto_id: 2, quantity: 2 }
 * ];
 * const resultado = checkStockForItems(products, itemsPedido);
 * // { ok: true }
 */
export function checkStockForItems(products, itemsPedido) {
  const productosSinStock = [];

  for (const item of itemsPedido) {
    const producto = products.find((p) => p.id === item.producto_id);

    if (!producto) {
      return {
        ok: false,
        reason: `Producto con ID ${item.producto_id} no encontrado`,
        productosSinStock: [{ producto_id: item.producto_id, motivo: "No encontrado" }],
      };
    }

    // Si stock es null, no se controla stock (siempre disponible)
    if (producto.stock === null || producto.stock === undefined) {
      continue;
    }

    const cantidadSolicitada = item.quantity || 1;
    const stockDisponible = producto.stock || 0;

    if (stockDisponible < cantidadSolicitada) {
      productosSinStock.push({
        producto_id: producto.id,
        producto_nombre: producto.name,
        solicitado: cantidadSolicitada,
        disponible: stockDisponible,
        motivo: `Stock insuficiente: solicitado ${cantidadSolicitada}, disponible ${stockDisponible}`,
      });
    }
  }

  if (productosSinStock.length > 0) {
    const nombres = productosSinStock.map((p) => p.producto_nombre).join(", ");
    return {
      ok: false,
      reason: `Stock insuficiente para: ${nombres}`,
      productosSinStock,
    };
  }

  return { ok: true };
}

/**
 * Genera una lista de { producto_id, cantidad } para el decremento de stock
 * 
 * @param {Array} itemsPedido - Array de items del pedido con { producto_id, quantity }
 * @returns {Array} Lista de objetos { producto_id: number, cantidad: number }
 * 
 * @example
 * const itemsPedido = [
 *   { producto_id: 1, quantity: 2 },
 *   { producto_id: 2, quantity: 1 }
 * ];
 * const payload = buildStockUpdatePayload(itemsPedido);
 * // [{ producto_id: 1, cantidad: 2 }, { producto_id: 2, cantidad: 1 }]
 */
export function buildStockUpdatePayload(itemsPedido) {
  return itemsPedido.map((item) => ({
    producto_id: item.producto_id,
    cantidad: item.quantity || 1,
  }));
}

/**
 * Verifica si un producto está agotado (sin stock)
 * 
 * @param {Object} product - Producto desde Supabase (tabla productos)
 *   Debe tener: { stock: number | null }
 * @returns {boolean} true si stock <= 0, false en caso contrario
 * 
 * @example
 * const product = { id: 1, name: 'Hamburguesa', stock: 0 };
 * const agotado = isOutOfStock(product);
 * // true
 */
export function isOutOfStock(product) {
  // Si stock es null o undefined, no se controla stock (no está agotado)
  if (product.stock === null || product.stock === undefined) {
    return false;
  }

  return (product.stock || 0) <= 0;
}

/**
 * Verifica si un producto está en nivel bajo de stock
 * 
 * @param {Object} product - Producto desde Supabase (tabla productos)
 *   Debe tener: { stock: number | null, stock_minimo: number | null }
 * @returns {boolean} 
 *   true si stock_minimo > 0 y stock <= stock_minimo (y stock > 0)
 *   false en caso contrario
 * 
 * @example
 * const product = { id: 1, name: 'Hamburguesa', stock: 3, stock_minimo: 5 };
 * const bajoStock = isLowStock(product);
 * // true (porque 3 <= 5 y stock_minimo > 0)
 */
export function isLowStock(product) {
  // Si stock es null, no se controla stock (nunca está bajo stock)
  if (product.stock === null || product.stock === undefined) {
    return false;
  }

  const stock = product.stock || 0;
  const stockMinimo = product.stock_minimo || 0;

  // Si stock_minimo es 0 o null, no hay alerta de stock mínimo
  if (stockMinimo <= 0) {
    return false;
  }

  // Está bajo stock si: stock > 0 pero stock <= stock_minimo
  return stock > 0 && stock <= stockMinimo;
}















