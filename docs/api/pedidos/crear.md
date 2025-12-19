# Crear Pedido (Interno)

Crea un pedido con validación de token, detección de fraude y gestión de stock mejorada.

## Endpoint

```
POST /api/pedidos
```

## Autenticación

No requiere autenticación específica, pero valida tokens de mesa.

## Descripción

Este endpoint es la versión interna mejorada para crear pedidos. Incluye:

- Validación de token de mesa con detección de fraude
- Evaluación de riesgo de la mesa
- Detección de pedidos sin pago previos
- Validación y decremento seguro de stock
- Notificaciones en tiempo real

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `mesaId` | `integer` | Sí | ID de la mesa |
| `restaurantId` | `string` | Sí | ID del restaurante |
| `items` | `array` | Sí | Lista de items del pedido |
| `token` | `string` | No | Token de validación de mesa (recomendado) |

**Estructura de `items`:**
- `producto_id` (string, requerido): ID del producto
- `quantity` (integer, requerido): Cantidad (mínimo 1)
- `unit_price_clp` (number, opcional): Precio unitario
- `notes` (string, opcional): Notas adicionales

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/pedidos \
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
      }
    ]
  }'
```

## Respuestas

### 200 OK - Pedido Creado

```json
{
  "ok": true,
  "pedidoId": "ped_789",
  "message": "Pedido creado correctamente"
}
```

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Datos inválidos. Se requiere mesaId, restaurantId y items."
}
```

### 401 Unauthorized - Token Inválido

```json
{
  "error": "Token inválido o expirado. Por favor, escanea el QR nuevamente."
}
```

### 403 Forbidden - Mesa Bloqueada o Riesgo Detectado

```json
{
  "error": "La mesa está bloqueada por seguridad. Contacte al administrador."
}
```

O si hay múltiples pedidos sin pago:

```json
{
  "error": "No se pueden crear más pedidos. Hay pedidos pendientes de pago."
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
| 400 | Datos inválidos |
| 401 | Token inválido |
| 403 | Mesa bloqueada, riesgo crítico o múltiples pedidos sin pago |
| 404 | Mesa no encontrada |
| 409 | Stock insuficiente |
| 500 | Error del servidor |

## Notas

- Incluye detección de fraude y evaluación de riesgo
- Bloquea automáticamente mesas con riesgo crítico
- Detecta y previene múltiples pedidos sin pago
- El decremento de stock es seguro y previene race conditions
- Envía notificaciones en tiempo real cuando se crea el pedido
- Si falla el decremento de stock, se hace rollback del pedido

## Diferencias con Endpoint Público

Este endpoint incluye características adicionales de seguridad:

- **Detección de multi-scan**: Detecta si el mismo token se usa desde múltiples IPs
- **Evaluación de riesgo**: Evalúa el riesgo de la mesa antes de permitir el pedido
- **Detección de pedidos sin pago**: Previene crear más pedidos si hay pedidos sin pagar
- **Registro de eventos**: Registra eventos de seguridad para auditoría

## Rate Limit

No hay rate limit específico, pero el sistema puede bloquear mesas automáticamente si detecta comportamiento sospechoso.

