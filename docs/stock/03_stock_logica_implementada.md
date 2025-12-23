# Lógica de Stock Implementada - Fase 3 · Paso 3

## 📋 Resumen

Este documento describe la implementación completa del sistema de **Stock Inteligente** para MESA IA, que permite gestionar inventario de productos de forma automática, prevenir pedidos sin stock y mantener sincronización en tiempo real.

**Nota importante:** Esta implementación NO modifica el esquema de la base de datos. Asume que las columnas `stock`, `stock_minimo` y `alerta_stock` ya existen en la tabla `productos`.

## 🏗️ Arquitectura del Sistema

### 1. Estructura de Base de Datos

La tabla `productos` contiene los siguientes campos relacionados con stock:

- **`stock`** (INT, nullable): Cantidad de porciones disponibles
  - `NULL` = No se controla stock (siempre disponible)
  - `0` = Agotado
  - `> 0` = Disponible

- **`stock_minimo`** (INT, nullable): Nivel mínimo antes de generar alertas
  - `NULL` o `0` = No hay alerta de stock mínimo
  - `> 0` = Se activa `alerta_stock` cuando `stock <= stock_minimo`

- **`alerta_stock`** (BOOLEAN): Flag para queries rápidas
  - `true` = Stock bajo (stock <= stock_minimo y stock_minimo > 0)
  - `false` = Stock normal o agotado

## 🔄 Flujo de Validación y Decremento

### Paso 1: Validación en el Cliente (Frontend)

**Archivo:** `app/mesa/[mesaID]/page.jsx`

1. Al cargar productos, se obtiene `stock`, `stock_minimo`, `alerta_stock` desde Supabase
2. Antes de agregar al carrito:
   - Se valida que `stock > 0` (o es `null`) usando `isOutOfStock()`
   - Se verifica que no se exceda el stock disponible en el carrito actual
3. Visualmente:
   - Productos agotados: botón deshabilitado, borde rojo, tag "AGOTADO"
   - Productos bajo stock: borde naranja, tag "¡QUEDAN POCAS!" (usando `isLowStock()`)

**Funciones utilizadas:** `isOutOfStock()`, `isLowStock()` de `lib/stock.js`

### Paso 2: Validación en el Servidor (API)

**Archivo:** `app/api/pedidos/route.js`

**ANTES de crear el pedido:**

1. Se cargan los productos desde `productos` incluyendo `stock`, `stock_minimo`, `alerta_stock`
2. Se valida stock usando `checkStockForItems(productos, itemsPedido)`
3. Si `ok === false` → Error 409 (Conflict) con formato:
   ```json
   {
     "ok": false,
     "message": "Stock insuficiente para uno o más productos",
     "detalle": [array de productos sin stock]
   }
   ```
4. **NO crear el pedido** si la validación falla

**Función utilizada:** `checkStockForItems()` de `lib/stock.js`

### Paso 3: Decremento Seguro de Stock

**Archivo:** `app/api/pedidos/route.js`

**DESPUÉS de validar, ANTES de insertar items:**

1. Se genera el payload de decremento usando `buildStockUpdatePayload(itemsPedido)`
2. Para cada producto, se ejecuta un UPDATE seguro:
   ```javascript
   await supabase
     .from("productos")
     .update({ stock: nuevoStock })
     .eq("id", producto_id)
     .gte("stock", cantidad) // Solo actualiza si stock >= cantidad
   ```
3. **Verificación crítica:** Si `data.length === 0` o `count === 0`:
   - Significa que otro pedido consumió el stock primero (race condition)
   - Se registra el error
   - Se hace rollback: eliminar el pedido creado
   - Se responde con error 409:
     ```json
     {
       "ok": false,
       "message": "El stock cambió durante el proceso. Uno o más productos se quedaron sin stock.",
       "detalle": [array de productos afectados]
     }
     ```
4. Si todos los decrementos son exitosos, se insertan los `pedido_items`

**Funciones utilizadas:** `buildStockUpdatePayload()` de `lib/stock.js`

## 🛡️ Prevención de Condiciones de Carrera

### Problema

Cuando dos pedidos simultáneos intentan consumir el mismo stock, pueden ocurrir:
- Decrementos duplicados
- Stock negativo
- Pedidos creados sin stock suficiente

### Solución Implementada

1. **Validación previa:**
   - `checkStockForItems()` verifica stock disponible ANTES de crear el pedido
   - Si falta stock, se rechaza inmediatamente (no se crea el pedido)

2. **UPDATE atómico con condición:**
   ```javascript
   .update({ stock: nuevoStock })
   .eq("id", producto_id)
   .gte("stock", cantidad) // Solo actualiza si stock >= cantidad
   ```
   - La condición `stock >= cantidad` es evaluada por PostgreSQL
   - Si otro pedido ya consumió el stock, el UPDATE no afecta ninguna fila
   - `data.length === 0` indica que no se pudo actualizar

3. **Verificación de resultado:**
   - Si `data.length === 0` → Otro pedido ganó la carrera
   - Se obtiene el stock actualizado para el mensaje de error
   - Error 409 con mensaje claro

4. **Rollback automático:**
   - Si falla el decremento → Eliminar pedido creado
   - El cliente recibe error 409 y puede reintentar

### Por qué UPDATE con WHERE condicional

El uso de `UPDATE ... WHERE stock >= cantidad` es crítico porque:

1. **Atomicidad:** La operación es atómica a nivel de base de datos
2. **Prevención de race conditions:** Si otro pedido consumió el stock, el UPDATE no afecta filas
3. **Verificación implícita:** `rowCount = 0` o `data.length === 0` indica que no había stock suficiente

## 📊 Visualización en Tiempo Real

### Panel de Cocina

**Archivo:** `app/kitchen/page.jsx`

1. **Carga inicial:** 
   - Muestra stock de cada producto en los pedidos
   - Carga `stock`, `stock_minimo`, `alerta_stock` desde la relación `producto:productos`

2. **Realtime:**
   - Listener en tabla `pedidos` → Actualiza cuando hay nuevos pedidos
   - Listener en tabla `productos` → Actualiza cuando cambia stock

3. **Indicadores visuales:**
   - Productos agotados: fondo rojo claro, borde rojo, tag "AGOTADO"
   - Productos bajo stock: borde naranja, tag "BAJO STOCK"
   - Stock disponible: muestra cantidad restante con color verde

**Funciones utilizadas:** `isOutOfStock()`, `isLowStock()` de `lib/stock.js`

## 🔧 Helpers de Stock

**Archivo:** `lib/stock.js`

### Funciones Disponibles

1. **`checkStockForItems(products, itemsPedido)`**
   - Valida stock suficiente antes de crear pedido
   - Recibe: `products` (array de productos), `itemsPedido` (array con `{ producto_id, quantity }`)
   - Retorna: 
     - `{ ok: true }` si todo está bien
     - `{ ok: false, reason: "mensaje", productosSinStock: [...] }` si hay problemas

2. **`buildStockUpdatePayload(itemsPedido)`**
   - Genera una lista de `{ producto_id, cantidad }` para el decremento
   - Recibe: `itemsPedido` (array con `{ producto_id, quantity }`)
   - Retorna: Array de objetos `{ producto_id: number, cantidad: number }`

3. **`isOutOfStock(product)`**
   - Verifica si un producto está agotado
   - Recibe: `product` (objeto con campo `stock`)
   - Retorna: `true` si `stock <= 0`, `false` en caso contrario
   - Maneja `null` correctamente (null = no se controla stock = no está agotado)

4. **`isLowStock(product)`**
   - Verifica si un producto está en nivel bajo de stock
   - Recibe: `product` (objeto con campos `stock` y `stock_minimo`)
   - Retorna: `true` si `stock_minimo > 0` y `stock <= stock_minimo` (y `stock > 0`)
   - Retorna: `false` en caso contrario

## 🔄 Flujo Completo de un Pedido

1. **Cliente agrega productos al carrito:**
   - Frontend valida con `isOutOfStock()` antes de permitir agregar
   - Muestra indicadores visuales de stock bajo

2. **Cliente envía pedido:**
   - Frontend llama a `/api/pedidos` con `{ mesaId, restaurantId, items }`
   - Cada item tiene: `{ producto_id, quantity, unit_price_clp }`

3. **API valida mesa y productos:**
   - Verifica que la mesa existe y pertenece al restaurante
   - Carga productos desde `productos` con `stock`, `stock_minimo`, `alerta_stock`

4. **API valida stock:**
   - Usa `checkStockForItems(productos, items)`
   - Si `ok === false` → Responde 409, NO crea pedido

5. **API calcula totales:**
   - Calcula subtotal, descuentos, total

6. **API crea pedido:**
   - Inserta en tabla `pedidos` con status 'draft'

7. **API decrementa stock (CRÍTICO):**
   - Usa `buildStockUpdatePayload()` para generar lista de decrementos
   - Para cada producto:
     - Calcula `nuevoStock = stockActual - cantidad`
     - Ejecuta UPDATE con condición `WHERE stock >= cantidad`
     - Verifica que `data.length > 0`
     - Si falla → Rollback (elimina pedido) → Responde 409

8. **API inserta items:**
   - Inserta en tabla `pedido_items`
   - Si falla → Rollback (elimina pedido)

9. **API responde éxito:**
   - Retorna `{ ok: true, pedidoId, message }`

10. **Realtime notifica:**
    - Cocina recibe actualización automática
    - Frontend de mesa puede recargar menú para actualizar stock

## 📱 Cómo se Avisa al Frontend

### Error 409 (Stock Insuficiente)

Cuando el API responde con error 409, el frontend:

1. **Detecta el status 409:**
   ```javascript
   if (res.status === 409) {
     // Manejar error de stock
   }
   ```

2. **Muestra mensaje al usuario:**
   - Mensaje claro: "Uno de los productos se quedó sin stock mientras realizabas tu pedido."
   - Instrucción: "Por favor, revisa el menú y vuelve a intentar."

3. **Recarga el menú:**
   - Hace nueva consulta a `productos` para actualizar stock visible
   - El usuario ve el stock actualizado y puede ajustar su pedido

### Formato de Respuesta de Error

```json
{
  "ok": false,
  "message": "Stock insuficiente para uno o más productos",
  "detalle": [
    {
      "producto_id": 1,
      "producto_nombre": "Hamburguesa Clásica",
      "solicitado": 3,
      "disponible": 1,
      "motivo": "Stock insuficiente: solicitado 3, disponible 1"
    }
  ]
}
```

## 🎯 Uso de stock_minimo y alerta_stock

### stock_minimo

- **Propósito:** Definir el umbral de alerta para cada producto
- **Valores:**
  - `NULL` o `0` = No hay alerta de stock mínimo
  - `> 0` = Nivel mínimo antes de alertar

- **Uso en `isLowStock()`:**
  ```javascript
  if (stock_minimo > 0 && stock <= stock_minimo && stock > 0) {
    return true; // Está bajo stock
  }
  ```

- **Ejemplo:**
  - `stock = 3`, `stock_minimo = 5` → `isLowStock()` retorna `true`
  - `stock = 10`, `stock_minimo = 5` → `isLowStock()` retorna `false`
  - `stock = 0`, `stock_minimo = 5` → `isLowStock()` retorna `false` (está agotado, no bajo stock)

### alerta_stock

- **Propósito:** Flag booleano para queries rápidas y filtros
- **Valores:**
  - `true` = Producto está en nivel bajo de stock
  - `false` = Stock normal o agotado

- **Uso futuro:**
  - Filtros en paneles de administración
  - Alertas automáticas (n8n)
  - Notificaciones al restaurante

## 🔮 Próximas Fases

### Integración con IA (Fase Futura)

Los helpers de stock están diseñados para ser utilizados por:

1. **IA de Recomendaciones:**
   - `checkStockForItems()` para validar antes de sugerir
   - `isLowStock()` para alertar al cliente
   - `isOutOfStock()` para ofrecer alternativas

2. **IA Predictiva:**
   - Análisis de tendencias de stock
   - Predicción de agotados basada en historial
   - Sugerencias de reabastecimiento

3. **Automatizaciones n8n:**
   - Alertas cuando `alerta_stock = true`
   - Notificaciones de productos agotados
   - Sugerencias de reabastecimiento

## 📝 Notas Técnicas

### Manejo de NULL

- `stock = NULL` significa "no se controla stock"
- Estos productos siempre están disponibles
- No se decrementan en el proceso de pedidos
- `isOutOfStock()` retorna `false` para productos con `stock = NULL`

### Cálculo de nuevoStock

Como Supabase JS no tiene `.raw()`, el cálculo se hace en JavaScript:

```javascript
const stockActual = producto.stock || 0;
const nuevoStock = stockActual - cantidad;
```

Luego se actualiza con:
```javascript
.update({ stock: nuevoStock })
.gte("stock", cantidad) // Condición crítica para prevenir race conditions
```

### Verificación de Race Conditions

El patrón usado es:

1. Validar stock antes de crear pedido
2. Crear pedido
3. Decrementar stock con UPDATE condicional
4. Verificar que se actualizó (`data.length > 0`)
5. Si no se actualizó → Rollback y error 409

Esto garantiza que:
- No se crean pedidos sin stock suficiente
- No se decrementa stock de forma incorrecta
- Los pedidos simultáneos no causan inconsistencias

## ✅ Checklist de Implementación

- [x] Helpers de stock con funciones específicas
- [x] Validación en cliente (frontend)
- [x] Validación en servidor (API)
- [x] Decremento seguro de stock con UPDATE condicional
- [x] Prevención de race conditions
- [x] Manejo de error 409 en frontend
- [x] Recarga automática de menú después de error
- [x] Visualización en panel de cocina
- [x] Realtime para cambios de stock
- [x] Indicadores visuales de stock agotado y bajo stock
- [x] Documentación completa

## 🐛 Troubleshooting

### Stock negativo

**Causa:** Decremento sin validación previa o condición de carrera no manejada.

**Solución:** El sistema valida stock antes de crear pedido y usa UPDATE condicional que previene esto.

### Pedidos creados sin decrementar stock

**Causa:** Error después de crear pedido pero antes de decrementar.

**Solución:** Decrementar stock ANTES de insertar items (implementado). Si falla el decremento, se hace rollback.

### Stock no se actualiza en tiempo real

**Causa:** Realtime no habilitado en Supabase o listener no configurado.

**Solución:** Habilitar Realtime para tabla `productos` en Supabase Dashboard (Database → Replication).

### Error 409 pero el producto tiene stock

**Causa:** Otro pedido simultáneo consumió el stock entre la validación y el decremento.

**Solución:** Comportamiento esperado. El sistema previene race conditions correctamente. El usuario debe recargar el menú y ajustar su pedido.















