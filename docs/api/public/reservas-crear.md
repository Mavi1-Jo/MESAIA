# Crear Reserva (Público)

Crea una reserva para una mesa. Puede ser con o sin pago.

## Endpoint

```
POST /api/public/reservas/crear
```

## Autenticación

No requiere autenticación. Es un endpoint público.

## Descripción

Este endpoint permite a los clientes crear reservas para mesas. Las reservas pueden ser:

- **Sin pago**: Solo reserva la mesa sin requerir pago previo
- **Con pago**: Requiere un monto de reserva que debe pagarse (requiere integración con Flow)

La reserva expira 1 hora después de la hora de llegada programada.

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `mesa_id` | `integer` | Sí | ID de la mesa |
| `nombre_cliente` | `string` | Sí | Nombre del cliente |
| `hora_llegada` | `string` | Sí | Fecha y hora de llegada (ISO 8601) |
| `monto_reserva` | `number` | No | Monto de la reserva (para reservas pagadas) |

## Ejemplo de Request

### Reserva sin pago

```bash
curl -X POST https://api.mesaia.cl/api/public/reservas/crear \
  -H "Content-Type: application/json" \
  -d '{
    "mesa_id": 5,
    "nombre_cliente": "Juan Pérez",
    "hora_llegada": "2024-01-15T20:00:00.000Z"
  }'
```

### Reserva con pago

```bash
curl -X POST https://api.mesaia.cl/api/public/reservas/crear \
  -H "Content-Type: application/json" \
  -d '{
    "mesa_id": 5,
    "nombre_cliente": "Juan Pérez",
    "hora_llegada": "2024-01-15T20:00:00.000Z",
    "monto_reserva": 10000
  }'
```

```javascript
// Reserva sin pago
const response = await fetch('https://api.mesaia.cl/api/public/reservas/crear', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    mesa_id: 5,
    nombre_cliente: 'Juan Pérez',
    hora_llegada: '2024-01-15T20:00:00.000Z'
  })
});
```

## Respuestas

### 200 OK - Reserva Creada Exitosamente

#### Reserva sin pago

```json
{
  "ok": true,
  "reserva_id": 5,
  "mesa_id": 5,
  "nombre_cliente": "Juan Pérez",
  "hora_llegada": "2024-01-15T20:00:00.000Z",
  "reserva_expira": "2024-01-15T21:00:00.000Z",
  "monto_reserva": null,
  "requiere_pago": false
}
```

#### Reserva con pago

```json
{
  "ok": true,
  "reserva_id": 5,
  "mesa_id": 5,
  "nombre_cliente": "Juan Pérez",
  "hora_llegada": "2024-01-15T20:00:00.000Z",
  "reserva_expira": "2024-01-15T21:00:00.000Z",
  "monto_reserva": 10000,
  "requiere_pago": true
}
```

**Campos de respuesta:**
- `ok` (boolean): Indica si la reserva fue creada exitosamente
- `reserva_id` (integer): ID de la reserva (generalmente el mismo que mesa_id)
- `mesa_id` (integer): ID de la mesa
- `nombre_cliente` (string): Nombre del cliente
- `hora_llegada` (string): Fecha y hora de llegada (ISO 8601)
- `reserva_expira` (string): Fecha y hora de expiración (ISO 8601, hora_llegada + 1 hora)
- `monto_reserva` (number|null): Monto de la reserva si aplica
- `requiere_pago` (boolean): Indica si se requiere pago

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Faltan campos requeridos: mesa_id, nombre_cliente, hora_llegada"
}
```

O si el formato de hora es inválido:

```json
{
  "error": "Formato de hora_llegada inválido. Debe ser ISO 8601"
}
```

O si la hora es en el pasado:

```json
{
  "error": "La hora de llegada no puede ser en el pasado"
}
```

O si el monto es inválido:

```json
{
  "error": "El monto de la reserva debe ser mayor a 0"
}
```

### 404 Not Found - Mesa No Encontrada

```json
{
  "error": "Mesa no encontrada o inactiva"
}
```

### 409 Conflict - Mesa Ya Tiene Reserva

```json
{
  "error": "Esta mesa ya tiene una reserva activa"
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
| 200 | Reserva creada exitosamente |
| 400 | Datos inválidos (campos faltantes, formato inválido, hora en pasado) |
| 404 | Mesa no encontrada o inactiva |
| 409 | Mesa ya tiene una reserva activa |
| 500 | Error del servidor |

## Notas

- La reserva expira automáticamente 1 hora después de la hora de llegada
- Si se proporciona `monto_reserva`, el frontend debe llamar a otro endpoint para obtener la URL de pago en Flow
- Las reservas sin pago tienen estado `"reservada"`
- Las reservas con pago tienen estado `"separada"` hasta que se confirme el pago
- Respeta políticas RLS de Supabase
- Usa solo anon key (no service role) para seguridad
- Si la tabla `reservas` existe, también se crea un registro allí

## Rate Limit

No hay rate limit específico, pero se recomienda no crear más de 5 reservas por minuto.

## Ejemplo de Uso

### Crear reserva sin pago

```javascript
async function crearReserva(mesaId, nombreCliente, horaLlegada, montoReserva = null) {
  try {
    const body = {
      mesa_id: mesaId,
      nombre_cliente: nombreCliente,
      hora_llegada: horaLlegada
    };

    if (montoReserva) {
      body.monto_reserva = montoReserva;
    }

    const response = await fetch('https://api.mesaia.cl/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();

    if (response.ok) {
      console.log('✅ Reserva creada:', data.reserva_id);
      console.log(`Expira: ${new Date(data.reserva_expira).toLocaleString('es-CL')}`);
      
      if (data.requiere_pago) {
        console.log('⚠️ Se requiere pago. Redirigir a Flow...');
        // Llamar a endpoint para obtener URL de pago
      }
      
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

// Uso - Reserva sin pago
const reserva = await crearReserva(
  5,
  'Juan Pérez',
  '2024-01-15T20:00:00.000Z'
);
```

### Crear reserva con pago

```javascript
// Uso - Reserva con pago
const reserva = await crearReserva(
  5,
  'Juan Pérez',
  '2024-01-15T20:00:00.000Z',
  10000 // monto de reserva
);

if (reserva && reserva.requiere_pago) {
  // Obtener URL de pago de Flow
  // (requiere llamar a otro endpoint o integración con Flow)
  console.log('Redirigir a página de pago...');
}
```

### Validar hora antes de crear reserva

```javascript
function validarHoraLlegada(horaLlegada) {
  const hora = new Date(horaLlegada);
  const ahora = new Date();

  if (isNaN(hora.getTime())) {
    return { valido: false, error: 'Formato de hora inválido' };
  }

  if (hora < ahora) {
    return { valido: false, error: 'La hora no puede ser en el pasado' };
  }

  // Validar que no sea más de 30 días en el futuro
  const maxDias = 30;
  const maxFecha = new Date();
  maxFecha.setDate(maxFecha.getDate() + maxDias);

  if (hora > maxFecha) {
    return { valido: false, error: `La reserva no puede ser más de ${maxDias} días en el futuro` };
  }

  return { valido: true };
}

// Uso
const validacion = validarHoraLlegada('2024-01-15T20:00:00.000Z');
if (validacion.valido) {
  const reserva = await crearReserva(5, 'Juan Pérez', '2024-01-15T20:00:00.000Z');
} else {
  alert(validacion.error);
}
```

## Flujo Completo

### Reserva sin pago

1. Cliente selecciona mesa y hora
2. Cliente ingresa nombre
3. Crear reserva → Este endpoint
4. Mostrar confirmación

### Reserva con pago

1. Cliente selecciona mesa y hora
2. Cliente ingresa nombre y monto
3. Crear reserva → Este endpoint
4. Obtener URL de pago de Flow
5. Redirigir a Flow para pagar
6. Webhook de confirmación actualiza estado de reserva

