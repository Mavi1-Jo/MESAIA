# Crear Orden de Pago

Crea una orden de pago completa en Flow.cl para un pedido.

## Endpoint

```
POST /api/pagos/crear
```

## Autenticación

No requiere autenticación específica.

## Descripción

Este endpoint crea una orden de pago completa en Flow.cl para un pedido. El cliente será redirigido a Flow para realizar el pago.

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `pedido_id` | `integer` | Sí | ID del pedido a pagar |

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/pagos/crear \
  -H "Content-Type: application/json" \
  -d '{
    "pedido_id": 789
  }'
```

## Respuestas

### 200 OK - Orden de Pago Creada

```json
{
  "url": "https://www.flow.cl/app/web/pago/externo/abc123",
  "flow_order_id": "12345678",
  "pedido_id": 789
}
```

**Campos de respuesta:**
- `url` (string): URL de Flow donde el cliente debe pagar
- `flow_order_id` (string): ID de la orden en Flow
- `pedido_id` (integer): ID del pedido

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Se requiere pedido_id"
}
```

O si el pedido no tiene monto válido:

```json
{
  "error": "El pedido no tiene un monto válido para pagar"
}
```

O si el pedido ya fue pagado:

```json
{
  "error": "Este pedido ya fue pagado"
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
  "error": "Error al crear la orden de pago en Flow",
  "detalle": "Mensaje de error de Flow"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Orden de pago creada exitosamente |
| 400 | Datos inválidos o pedido ya pagado |
| 404 | Pedido no encontrado |
| 500 | Error del servidor o error de Flow |

## Notas

- Crea una orden de pago por el total completo del pedido
- Guarda el `flow_order_id` en el pedido
- Actualiza el estado del pedido a `"pending_payment"` si estaba en `"draft"`
- El cliente debe ser redirigido a la URL proporcionada para pagar
- La confirmación del pago se recibe vía webhook en `/api/pagos/confirmacion`

## Flujo Completo

1. Cliente solicita pagar → Este endpoint
2. Redirigir cliente a URL de Flow
3. Cliente paga en Flow
4. Flow envía webhook → `/api/pagos/confirmacion`
5. Sistema actualiza estado del pedido a "pagado"

