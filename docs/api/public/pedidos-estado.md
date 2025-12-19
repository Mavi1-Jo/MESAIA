# Estado de Pedido

Obtiene el estado actual de un pedido con información detallada de items y totales.

## Endpoint

```
GET /api/public/pedidos/{pedidoId}/estado
```

## Autenticación

No requiere autenticación. Es un endpoint público.

## Descripción

Este endpoint permite a los clientes consultar el estado actual de su pedido, incluyendo:

- Estado del pedido (draft, pending, preparing, ready, etc.)
- Lista de items con nombres de productos
- Totales (subtotal, descuentos, total)
- Información de la mesa y restaurante
- Fechas de creación y actualización

## Parámetros

### Path Parameters

| Parámetro | Tipo | Requerido | Descripción |
|-----------|------|-----------|-------------|
| `pedidoId` | `string` | Sí | ID del pedido |

## Ejemplo de Request

```bash
curl -X GET https://api.mesaia.cl/api/public/pedidos/ped_789/estado
```

```javascript
const response = await fetch('https://api.mesaia.cl/api/public/pedidos/ped_789/estado');
```

## Respuestas

### 200 OK - Estado del Pedido

```json
{
  "pedido": {
    "id": "ped_789",
    "status": "preparing",
    "status_label": "En preparación",
    "subtotal_clp": 20500,
    "discount_clp": 0,
    "total_clp": 20500,
    "created_at": "2024-01-15T14:30:00.000Z",
    "updated_at": "2024-01-15T14:35:00.000Z"
  },
  "mesa": {
    "id": 5,
    "name": "Mesa 5"
  },
  "restaurant": {
    "id": "rest_123",
    "name": "Restaurante Demo",
    "slug": "restaurante-demo"
  },
  "items": [
    {
      "id": "item_001",
      "producto_id": "prod_001",
      "producto_nombre": "Hamburguesa Clásica",
      "quantity": 2,
      "unit_price_clp": 8500,
      "total_price_clp": 17000,
      "notes": "Sin cebolla"
    },
    {
      "id": "item_002",
      "producto_id": "prod_002",
      "producto_nombre": "Papas Fritas",
      "quantity": 1,
      "unit_price_clp": 3500,
      "total_price_clp": 3500,
      "notes": null
    }
  ],
  "total_items": 2
}
```

**Campos de respuesta:**
- `pedido` (object): Información del pedido
  - `id` (string): ID del pedido
  - `status` (string): Estado actual del pedido
  - `status_label` (string): Etiqueta legible del estado
  - `subtotal_clp` (number): Subtotal en pesos chilenos
  - `discount_clp` (number): Descuentos aplicados
  - `total_clp` (number): Total en pesos chilenos
  - `created_at` (string): Fecha de creación (ISO 8601)
  - `updated_at` (string): Fecha de última actualización (ISO 8601)
- `mesa` (object|null): Información de la mesa
  - `id` (integer): ID de la mesa
  - `name` (string): Nombre de la mesa
- `restaurant` (object|null): Información del restaurante
  - `id` (string): ID del restaurante
  - `name` (string): Nombre del restaurante
  - `slug` (string): Slug del restaurante
- `items` (array): Lista de items del pedido
  - `id` (string): ID del item
  - `producto_id` (string): ID del producto
  - `producto_nombre` (string): Nombre del producto
  - `quantity` (integer): Cantidad
  - `unit_price_clp` (number): Precio unitario
  - `total_price_clp` (number): Precio total del item
  - `notes` (string|null): Notas adicionales
- `total_items` (integer): Cantidad total de items

### 400 Bad Request - ID de Pedido Requerido

```json
{
  "error": "ID de pedido requerido"
}
```

### 404 Not Found - Pedido No Encontrado

```json
{
  "error": "Pedido no encontrado"
}
```

### 500 Internal Server Error

```json
{
  "error": "Error interno del servidor"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Estado del pedido obtenido exitosamente |
| 400 | ID de pedido no proporcionado |
| 404 | Pedido no encontrado |
| 500 | Error del servidor |

## Estados del Pedido

Los estados posibles son:

| Estado | Etiqueta | Descripción |
|--------|----------|-------------|
| `draft` | Borrador | Pedido creado pero no confirmado |
| `pending` | Pendiente | Pedido confirmado, esperando procesamiento |
| `confirmed` | Confirmado | Pedido confirmado por el restaurante |
| `preparing` | En preparación | Pedido siendo preparado en cocina |
| `ready` | Listo | Pedido listo para servir |
| `served` | Servido | Pedido servido al cliente |
| `completed` | Completado | Pedido completado |
| `cancelled` | Cancelado | Pedido cancelado |

## Notas

- El campo `status_label` proporciona una etiqueta legible en español
- Los items incluyen nombres de productos para mejor legibilidad
- La respuesta incluye headers de no-cache para asegurar información actualizada
- Respeta políticas RLS de Supabase
- Usa solo anon key (no service role) para seguridad

## Rate Limit

No hay rate limit específico, pero se recomienda no hacer polling más frecuente que cada 5 segundos.

## Ejemplo de Uso

### Consultar estado del pedido

```javascript
async function obtenerEstadoPedido(pedidoId) {
  try {
    const response = await fetch(
      `https://api.mesaia.cl/api/public/pedidos/${pedidoId}/estado`
    );

    if (!response.ok) {
      throw new Error(`Error: ${response.status}`);
    }

    const estado = await response.json();
    return estado;
  } catch (error) {
    console.error('❌ Error:', error);
    return null;
  }
}

// Uso
const estado = await obtenerEstadoPedido('ped_789');
if (estado) {
  console.log(`Estado: ${estado.pedido.status_label}`);
  console.log(`Total: $${estado.pedido.total_clp.toLocaleString('es-CL')}`);
  console.log(`Items: ${estado.total_items}`);
}
```

### Polling para actualizar estado en tiempo real

```javascript
async function monitorearPedido(pedidoId, callback) {
  const interval = setInterval(async () => {
    const estado = await obtenerEstadoPedido(pedidoId);
    
    if (estado) {
      callback(estado);
      
      // Detener polling si el pedido está completado o cancelado
      if (['completed', 'cancelled', 'served'].includes(estado.pedido.status)) {
        clearInterval(interval);
      }
    }
  }, 5000); // Consultar cada 5 segundos

  return interval;
}

// Uso
const pedidoId = 'ped_789';
monitorearPedido(pedidoId, (estado) => {
  console.log(`Estado actualizado: ${estado.pedido.status_label}`);
  
  // Actualizar UI
  document.getElementById('estado').textContent = estado.pedido.status_label;
  
  if (estado.pedido.status === 'ready') {
    alert('¡Tu pedido está listo!');
  }
});
```

### Mostrar información del pedido

```javascript
function mostrarPedido(estado) {
  console.log('=== Información del Pedido ===');
  console.log(`ID: ${estado.pedido.id}`);
  console.log(`Estado: ${estado.pedido.status_label}`);
  console.log(`Mesa: ${estado.mesa?.name || 'N/A'}`);
  console.log(`Restaurante: ${estado.restaurant?.name || 'N/A'}`);
  console.log(`\nItems:`);
  
  estado.items.forEach((item, index) => {
    console.log(`${index + 1}. ${item.producto_nombre}`);
    console.log(`   Cantidad: ${item.quantity}`);
    console.log(`   Precio: $${item.unit_price_clp.toLocaleString('es-CL')}`);
    console.log(`   Total: $${item.total_price_clp.toLocaleString('es-CL')}`);
    if (item.notes) {
      console.log(`   Notas: ${item.notes}`);
    }
  });
  
  console.log(`\nSubtotal: $${estado.pedido.subtotal_clp.toLocaleString('es-CL')}`);
  if (estado.pedido.discount_clp > 0) {
    console.log(`Descuento: -$${estado.pedido.discount_clp.toLocaleString('es-CL')}`);
  }
  console.log(`Total: $${estado.pedido.total_clp.toLocaleString('es-CL')}`);
}

const estado = await obtenerEstadoPedido('ped_789');
if (estado) {
  mostrarPedido(estado);
}
```

