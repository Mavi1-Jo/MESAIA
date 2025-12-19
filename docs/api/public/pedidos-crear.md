# Crear Pedido (Público)

Crea un nuevo pedido desde el cliente. Valida token de mesa, stock disponible y decrementa el stock automáticamente.

## Endpoint

```
POST /api/public/pedidos
```

## Autenticación

No requiere autenticación. Es un endpoint público, pero se recomienda proporcionar un token de validación de mesa.

## Descripción

Este endpoint permite a los clientes crear pedidos desde sus dispositivos. Realiza las siguientes validaciones:

- Valida que la mesa exista y pertenezca al restaurante
- Verifica que la mesa no esté bloqueada
- Valida el token de mesa (si se proporciona)
- Verifica que todos los productos existan y estén disponibles
- Valida stock disponible antes de crear el pedido
- Decrementa el stock automáticamente

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `mesaId` | `integer` | Sí | ID de la mesa |
| `restaurantId` | `string` | Sí | ID del restaurante |
| `items` | `array` | Sí | Lista de items del pedido |
| `token` | `string` | No | Token de validación de mesa (recomendado) |

**Estructura de `items`:**
- `producto_id` (string, requerido): ID del producto (también acepta `menu_item_id`)
- `menu_item_id` (string, alternativo): ID alternativo del producto
- `quantity` (integer, requerido): Cantidad (mínimo 1)
- `unit_price_clp` (number, opcional): Precio unitario (usa precio del producto si no se proporciona)
- `notes` (string, opcional): Notas adicionales para el item

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/public/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "mesaId": 5,
    "restaurantId": "rest_123",
    "token": "abc123xyz789",
    "items": [
      {
        "producto_id": "prod_001",
        "quantity": 2,
        "notes": "Sin cebolla"
      },
      {
        "producto_id": "prod_002",
        "quantity": 1
      }
    ]
  }'
```

```javascript
const response = await fetch('https://api.mesaia.cl/api/public/pedidos', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    mesaId: 5,
    restaurantId: 'rest_123',
    token: 'abc123xyz789',
    items: [
      {
        producto_id: 'prod_001',
        quantity: 2,
        notes: 'Sin cebolla'
      },
      {
        producto_id: 'prod_002',
        quantity: 1
      }
    ]
  })
});
```

## Respuestas

### 200 OK - Pedido Creado Exitosamente

```json
{
  "ok": true,
  "pedidoId": "ped_789",
  "message": "Pedido creado correctamente",
  "total_clp": 20500
}
```

**Campos de respuesta:**
- `ok` (boolean): Indica si el pedido fue creado exitosamente
- `pedidoId` (string): ID del pedido creado
- `message` (string): Mensaje de confirmación
- `total_clp` (number): Total del pedido en pesos chilenos

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Datos inválidos. Se requiere mesaId, restaurantId y items."
}
```

O si algún producto no existe:

```json
{
  "error": "Algunos productos no existen o no están disponibles"
}
```

O si algún producto no está disponible:

```json
{
  "error": "Los siguientes productos no están disponibles: Hamburguesa Clásica, Pizza Margarita"
}
```

### 401 Unauthorized - Token Inválido

```json
{
  "error": "Token inválido o expirado. Por favor, escanea el QR nuevamente."
}
```

### 403 Forbidden - Mesa Bloqueada

```json
{
  "error": "La mesa está bloqueada. Contacte al administrador."
}
```

O si el token no corresponde a la mesa:

```json
{
  "error": "El token no corresponde a esta mesa"
}
```

### 404 Not Found - Mesa No Encontrada

```json
{
  "error": "Mesa no encontrada o no pertenece a este restaurante"
}
```

### 409 Conflict - Stock Insuficiente

```json
{
  "ok": false,
  "message": "Stock insuficiente para uno o más productos",
  "detalle": [
    {
      "producto_id": "prod_001",
      "producto_nombre": "Hamburguesa Clásica",
      "stock_disponible": 1,
      "stock_solicitado": 2
    }
  ]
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
| 200 | Pedido creado exitosamente |
| 400 | Datos inválidos (campos faltantes, productos no disponibles) |
| 401 | Token inválido o expirado |
| 403 | Mesa bloqueada o token no corresponde a la mesa |
| 404 | Mesa o productos no encontrados |
| 409 | Stock insuficiente para uno o más productos |
| 500 | Error del servidor |

## Notas

- El token de mesa es opcional pero altamente recomendado para seguridad
- El stock se decrementa automáticamente al crear el pedido
- Si el pedido falla después de decrementar stock, el stock NO se revierte automáticamente
- Los precios se calculan automáticamente si no se proporcionan
- El pedido se crea con estado `"draft"` inicialmente
- Respeta políticas RLS de Supabase
- Usa solo anon key (no service role) para seguridad

## Rate Limit

No hay rate limit específico, pero se recomienda no crear más de 10 pedidos por minuto por mesa.

## Ejemplo de Uso

### Crear pedido completo

```javascript
async function crearPedido(mesaId, restaurantId, items, token = null) {
  try {
    const body = {
      mesaId,
      restaurantId,
      items
    };

    if (token) {
      body.token = token;
    }

    const response = await fetch('https://api.mesaia.cl/api/public/pedidos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();

    if (response.ok) {
      console.log('✅ Pedido creado:', data.pedidoId);
      console.log(`Total: $${data.total_clp.toLocaleString('es-CL')}`);
      return data;
    } else {
      console.error('❌ Error:', data.error);
      if (data.detalle) {
        console.error('Detalles:', data.detalle);
      }
      return null;
    }
  } catch (error) {
    console.error('❌ Error de conexión:', error);
    return null;
  }
}

// Uso
const pedido = await crearPedido(
  5,
  'rest_123',
  [
    { producto_id: 'prod_001', quantity: 2, notes: 'Sin cebolla' },
    { producto_id: 'prod_002', quantity: 1 }
  ],
  'abc123xyz789' // token de la mesa
);

if (pedido) {
  // Redirigir a página de confirmación
  window.location.href = `/pedido/${pedido.pedidoId}`;
}
```

### Manejar errores de stock

```javascript
const pedido = await crearPedido(mesaId, restaurantId, items, token);

if (!pedido) {
  // Verificar si es error de stock
  const response = await fetch('...'); // re-fetch para obtener detalles
  const error = await response.json();
  
  if (response.status === 409 && error.detalle) {
    // Mostrar productos sin stock
    error.detalle.forEach(item => {
      alert(`${item.producto_nombre}: Solo hay ${item.stock_disponible} disponible(s)`);
    });
  }
}
```

## Flujo Completo

1. **Escanear QR** → Obtener token
2. **Validar token** → `/api/public/mesas/validar-token`
3. **Obtener menú** → `/api/public/menu?restaurant_id=...`
4. **Agregar items al carrito** (frontend)
5. **Crear pedido** → Este endpoint
6. **Ver estado del pedido** → `/api/public/pedidos/{pedidoId}/estado`

