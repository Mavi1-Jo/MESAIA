# Marcar Pedido como Listo

Marca un pedido como listo en cocina y envía notificación en tiempo real.

## Endpoint

```
POST /api/pedidos/marcar_listo
```

## Autenticación

No requiere autenticación específica.

## Descripción

Este endpoint actualiza el estado de un pedido a "listo" y envía una notificación en tiempo real para que el cliente y el personal sean notificados.

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `pedido_id` | `string` | Sí | ID del pedido |

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/pedidos/marcar_listo \
  -H "Content-Type: application/json" \
  -d '{
    "pedido_id": "ped_789"
  }'
```

## Respuestas

### 200 OK - Pedido Marcado como Listo

```json
{
  "ok": true,
  "message": "Pedido marcado como listo",
  "pedido_id": "ped_789"
}
```

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Se requiere pedido_id"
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
| 200 | Pedido marcado como listo exitosamente |
| 400 | `pedido_id` faltante |
| 404 | Pedido no encontrado |
| 500 | Error del servidor |

## Notas

- Actualiza el estado del pedido a `"listo"`
- Actualiza `updated_at` con la fecha/hora actual
- Envía notificación en tiempo real (evento `PEDIDO_LISTO`)
- La notificación incluye información de la mesa y el total del pedido
- Si la notificación falla, el pedido aún se marca como listo (no crítico)

## Notificaciones en Tiempo Real

Cuando se marca un pedido como listo, se envía un evento en tiempo real con:

- `pedido_id`: ID del pedido
- `restaurant_id`: ID del restaurante
- `mesa_id`: ID de la mesa
- `mesa_nombre`: Nombre de la mesa
- `total_clp`: Total del pedido
- `ready_at`: Fecha/hora en que se marcó como listo

