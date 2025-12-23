# Gestión Avanzada de Mesas

## Descripción General

El sistema de gestión avanzada de mesas proporciona seguridad empresarial para evitar mal uso de códigos QR, pedidos sin pago y abuso del sistema. Utiliza tokens seguros y un sistema de validación robusto.

## Ciclo de Vida del Token

### 1. Generación del Token

Cuando se crea una mesa o se refresca su QR, se genera un token único y seguro:

- **Formato**: UUID v4 (128 bits)
- **Almacenamiento**: Tabla `mesa_tokens`
- **Unicidad**: Solo un token activo por mesa a la vez
- **Seguridad**: Generado usando `crypto.randomUUID()`

```javascript
// Ejemplo de generación
const token = await generarTokenMesa(mesaId);
// Retorna: { ok: true, token: "uuid-v4", mesa: {...} }
```

### 2. Activación y Desactivación

- Al generar un nuevo token, **todos los tokens anteriores de la misma mesa se desactivan automáticamente**
- Solo un token puede estar activo (`activo: true`) por mesa
- Los tokens desactivados mantienen su historial para auditoría

### 3. Validación del Token

Cada vez que un cliente escanea el QR:

1. El frontend envía el token al endpoint `/api/mesas/validar_token`
2. El sistema verifica:
   - Que el token existe y está activo
   - Que la mesa asociada está activa
   - Que no hay múltiples IPs usando el mismo token (multi-scan)
3. Se registra el acceso para auditoría

### 4. Refrescado del Token

Los tokens pueden refrescarse manualmente por administradores o meseros:

- **Endpoint**: `/api/mesas/refrescar_qr`
- **Permisos**: Requiere autenticación de admin o mesero
- **Efecto**: Genera nuevo token y desactiva el anterior
- **Uso**: Cuando se sospecha que un QR fue comprometido o se necesita renovar

## Usos del QR

### Estructura de la URL

```
https://tu-dominio.com/mesa/[restaurant-slug]?t=[token]
```

### Flujo de Uso

1. **Cliente escanea QR** → Obtiene URL con token
2. **Frontend valida token** → Llama a `/api/mesas/validar_token`
3. **Sistema verifica** → Retorna información de la mesa
4. **Cliente navega** → Puede ver menú y hacer pedidos
5. **Al crear pedido** → Token se valida nuevamente

### Seguridad del QR

- **Token único**: Cada mesa tiene un token único que cambia al refrescar
- **Validación en servidor**: El token se valida en cada operación crítica
- **Detección de abuso**: El sistema detecta si el mismo token se usa desde múltiples IPs
- **Bloqueo automático**: Mesas con comportamiento sospechoso se bloquean automáticamente

## Funciones Principales

### `generarTokenMesa(mesaId)`

Genera un nuevo token seguro para una mesa.

**Parámetros:**
- `mesaId` (number|string): ID de la mesa

**Retorna:**
```javascript
{
  ok: true,
  token: "uuid-v4",
  tokenData: {...},
  mesa: { id, name, restaurant_id }
}
```

### `obtenerTokenActivo(mesaId)`

Obtiene el token activo de una mesa.

**Parámetros:**
- `mesaId` (number|string): ID de la mesa

**Retorna:**
```javascript
{
  id: number,
  mesa_id: number,
  token: "uuid-v4",
  activo: true,
  creado_at: "ISO string"
}
```

### `validarToken(token, ipAddress, userAgent)`

Valida un token y retorna información de la mesa.

**Parámetros:**
- `token` (string): Token a validar
- `ipAddress` (string, opcional): IP del cliente
- `userAgent` (string, opcional): User agent del cliente

**Retorna:**
```javascript
{
  ok: true,
  valido: true,
  mesa: { id, name, restaurant_id },
  token_id: number
}
```

### `refrescarToken(mesaId)`

Refresca el token de una mesa (genera uno nuevo).

**Parámetros:**
- `mesaId` (number|string): ID de la mesa

**Retorna:** Mismo formato que `generarTokenMesa`

## Integración con el Sistema de Pedidos

Antes de crear un pedido, el sistema:

1. **Valida el token** (si se proporciona)
2. **Verifica que la mesa no esté bloqueada**
3. **Evalúa el riesgo** de la mesa
4. **Detecta pedidos sin pago** previos
5. **Bloquea automáticamente** si el riesgo es crítico

### Ejemplo de Uso en Pedidos

```javascript
// En el frontend, al crear pedido:
const response = await fetch("/api/pedidos", {
  method: "POST",
  body: JSON.stringify({
    mesaId: mesa.id,
    restaurantId: restaurant.id,
    items: [...],
    token: tokenDelQR // Token obtenido del QR
  })
});
```

## Estados de Mesa

- **libre**: Mesa disponible, sin pedidos activos
- **ocupada**: Mesa con pedidos activos
- **bloqueada**: Mesa bloqueada por seguridad (no puede recibir pedidos)
- **inactiva**: Mesa desactivada manualmente

## Monitoreo en Tiempo Real

El dashboard `/dashboard/mesas/monitor` muestra:

- Estado de todas las mesas
- Tokens activos
- Conexiones activas por mesa
- Pedidos activos
- Eventos de riesgo recientes
- Nivel de riesgo calculado

## Mejores Prácticas

1. **Refrescar QR periódicamente**: Especialmente si hay sospecha de compromiso
2. **Monitorear eventos de riesgo**: Revisar el dashboard de seguridad regularmente
3. **Bloquear mesas sospechosas**: El sistema lo hace automáticamente, pero se puede hacer manualmente
4. **Validar tokens en cada operación crítica**: Ya está implementado en el sistema de pedidos

## Troubleshooting

### Token inválido

**Problema**: Cliente recibe error "Token inválido"

**Solución**:
1. Verificar que el token existe en `mesa_tokens` con `activo: true`
2. Verificar que la mesa está activa
3. Si el token fue refrescado, el cliente debe escanear el nuevo QR

### Mesa bloqueada

**Problema**: No se pueden crear pedidos en una mesa

**Solución**:
1. Revisar eventos de riesgo en `/dashboard/seguridad/eventos`
2. Evaluar si el bloqueo es justificado
3. Desbloquear manualmente si es necesario usando `desbloquearMesa()`

### Múltiples conexiones

**Problema**: Sistema detecta múltiples IPs usando el mismo token

**Solución**:
1. Esto puede ser normal si varios clientes comparten la misma mesa
2. Si es sospechoso, refrescar el QR
3. Revisar eventos de riesgo para más detalles













