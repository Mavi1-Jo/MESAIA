# Registrar Pago POS

Registra un pago realizado con POS físico. Solo puede ser usado por roles: mesero, admin, owner, manager.

## Endpoint

```
POST /api/pagos/registrar_pos
```

## Autenticación

Requiere autenticación Bearer JWT. Solo roles: mesero, admin, owner, manager.

```http
Authorization: Bearer tu-token-jwt
```

## Descripción

Este endpoint permite registrar pagos realizados con POS físico (terminal de pago). Los clientes nunca pueden llamar a este endpoint directamente.

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `mesaId` | `integer` | Sí | ID de la mesa |
| `pedidoId` | `integer` | Sí | ID del pedido |
| `monto` | `number` | Sí | Monto pagado (debe ser > 0) |
| `voucherData` | `object` | No | Datos del voucher (opcional) |

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/pagos/registrar_pos \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer tu-token-jwt" \
  -d '{
    "mesaId": 5,
    "pedidoId": 789,
    "monto": 20500,
    "voucherData": {
      "terminal_id": "POS001",
      "transaction_id": "TXN123456",
      "payment_method": "tarjeta"
    }
  }'
```

## Respuestas

### 200 OK - Pago POS Registrado

```json
{
  "ok": true,
  "pago_id": "pago_123",
  "message": "Pago POS registrado correctamente"
}
```

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Datos inválidos. Se requiere mesaId, pedidoId y monto mayor a 0."
}
```

### 401 Unauthorized - No Autenticado

```json
{
  "error": "No autorizado. Se requiere token de autenticación."
}
```

### 403 Forbidden - Sin Permisos

```json
{
  "error": "No tienes permisos para registrar pagos POS. Solo meseros y administradores pueden hacerlo."
}
```

O si el pedido no pertenece al restaurante del usuario:

```json
{
  "error": "No tienes permisos para registrar pagos en este restaurante"
}
```

### 404 Not Found - Pedido No Encontrado

```json
{
  "error": "Pedido no encontrado o no pertenece a esta mesa"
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
| 200 | Pago POS registrado exitosamente |
| 400 | Datos inválidos |
| 401 | No autenticado o token inválido |
| 403 | Sin permisos (rol inválido o restaurante diferente) |
| 404 | Pedido no encontrado |
| 500 | Error del servidor |

## Notas

- Solo puede ser usado por personal del restaurante (meseros, administradores)
- Los clientes nunca pueden llamar a este endpoint
- Valida que el pedido pertenezca a la mesa especificada
- Valida que el usuario tenga permisos sobre el restaurante del pedido
- Marca el pedido como `"cerrado"` y `pagado = true`
- Registra el pago en la tabla `pagos`
- Envía notificación en tiempo real

## Roles Permitidos

- `owner`: Dueño del restaurante
- `manager`: Gerente
- `admin`: Administrador
- `mesero`: Mesero
- `staff`: Personal

## Validaciones

1. **Autenticación**: Verifica token JWT válido
2. **Rol**: Verifica que el usuario tenga un rol permitido
3. **Restaurante**: Verifica que el pedido pertenezca al restaurante del usuario (si aplica)
4. **Mesa**: Verifica que el pedido pertenezca a la mesa especificada
5. **Monto**: Verifica que el monto sea mayor a 0

## Ejemplo de Uso

```javascript
async function registrarPagoPOS(mesaId, pedidoId, monto, voucherData = null, token) {
  try {
    const body = {
      mesaId,
      pedidoId,
      monto
    };

    if (voucherData) {
      body.voucherData = voucherData;
    }

    const response = await fetch('https://api.mesaia.cl/api/pagos/registrar_pos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();

    if (response.ok) {
      console.log('✅ Pago POS registrado:', data.pago_id);
      return data;
    } else {
      console.error('❌ Error:', data.error);
      return null;
    }
  } catch (error) {
    console.error('❌ Error de conexión:', error);
    return null;
  }
}

// Uso
const pago = await registrarPagoPOS(
  5,
  789,
  20500,
  {
    terminal_id: 'POS001',
    transaction_id: 'TXN123456',
    payment_method: 'tarjeta'
  },
  'tu-token-jwt'
);
```

