# Validar Token de Mesa

Valida un token de mesa para verificar acceso. Retorna información de la mesa si el token es válido y la mesa está activa.

## Endpoint

```
POST /api/public/mesas/validar-token
```

## Autenticación

No requiere autenticación. Es un endpoint público.

## Descripción

Este endpoint valida un token de mesa (generalmente obtenido al escanear un código QR) y verifica:

- Que el token exista y esté activo
- Que la mesa asociada exista y esté activa
- Que la mesa no esté bloqueada

Es el primer paso en el flujo de pedidos desde el cliente.

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `token` | `string` | Sí | Token de validación de la mesa (obtenido del QR) |

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/public/mesas/validar-token \
  -H "Content-Type: application/json" \
  -d '{
    "token": "abc123xyz789"
  }'
```

```javascript
const response = await fetch('https://api.mesaia.cl/api/public/mesas/validar-token', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    token: 'abc123xyz789'
  })
});
```

## Respuestas

### 200 OK - Token Válido

```json
{
  "ok": true,
  "valido": true,
  "acceso_permitido": true,
  "mesa": {
    "id": 5,
    "name": "Mesa 5",
    "restaurant_id": "rest_123"
  },
  "restaurant": {
    "id": "rest_123",
    "name": "Restaurante Demo",
    "slug": "restaurante-demo"
  },
  "token_id": "token_456"
}
```

**Campos de respuesta:**
- `ok` (boolean): Indica si la operación fue exitosa
- `valido` (boolean): Indica si el token es válido
- `acceso_permitido` (boolean): Indica si se permite el acceso (mesa activa y no bloqueada)
- `mesa` (object): Información de la mesa
  - `id` (integer): ID de la mesa
  - `name` (string): Nombre de la mesa
  - `restaurant_id` (string): ID del restaurante
- `restaurant` (object|null): Información del restaurante (si está disponible)
  - `id` (string): ID del restaurante
  - `name` (string): Nombre del restaurante
  - `slug` (string): Slug del restaurante
- `token_id` (string|null): ID del token (si está disponible)

### 400 Bad Request - Token No Proporcionado

```json
{
  "error": "Token requerido"
}
```

### 401 Unauthorized - Token Inválido o Expirado

```json
{
  "ok": false,
  "valido": false,
  "acceso_permitido": false,
  "error": "Token inválido o expirado"
}
```

### 403 Forbidden - Mesa Bloqueada o Inactiva

```json
{
  "ok": false,
  "valido": true,
  "acceso_permitido": false,
  "error": "La mesa está bloqueada o inactiva",
  "mesa": {
    "id": 5,
    "name": "Mesa 5",
    "restaurant_id": "rest_123"
  }
}
```

### 404 Not Found - Mesa No Encontrada

```json
{
  "ok": false,
  "valido": false,
  "acceso_permitido": false,
  "error": "Mesa no encontrada"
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
| 200 | Token válido y acceso permitido |
| 400 | Token no proporcionado |
| 401 | Token inválido o expirado |
| 403 | Mesa bloqueada o inactiva (token válido pero sin acceso) |
| 404 | Mesa no encontrada |
| 500 | Error del servidor |

## Notas

- El token generalmente se obtiene al escanear un código QR en la mesa
- Los tokens pueden expirar según la configuración del sistema
- Si la mesa está bloqueada, el token puede ser válido pero el acceso será denegado
- Respeta políticas RLS de Supabase
- Usa solo anon key (no service role) para seguridad
- La IP del cliente se registra para auditoría (opcional)

## Rate Limit

No hay rate limit específico, pero se recomienda no hacer más de 10 requests por minuto por token.

## Ejemplo de Uso

### Validar token y obtener información de la mesa

```javascript
async function validarTokenMesa(token) {
  try {
    const response = await fetch('https://api.mesaia.cl/api/public/mesas/validar-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ token })
    });

    const data = await response.json();

    if (response.ok && data.acceso_permitido) {
      console.log('✅ Token válido');
      console.log(`Mesa: ${data.mesa.name}`);
      console.log(`Restaurante: ${data.restaurant?.name}`);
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
const resultado = await validarTokenMesa('abc123xyz789');
if (resultado) {
  // Continuar con el flujo de pedidos
  console.log('Puede proceder con el pedido');
}
```

### Flujo completo de validación

```javascript
// 1. Escanear QR y obtener token
const token = obtenerTokenDelQR(); // Función del frontend

// 2. Validar token
const validacion = await validarTokenMesa(token);

if (validacion && validacion.acceso_permitido) {
  // 3. Guardar información de la mesa
  localStorage.setItem('mesa_id', validacion.mesa.id);
  localStorage.setItem('restaurant_id', validacion.mesa.restaurant_id);
  localStorage.setItem('token', token);
  
  // 4. Redirigir al menú
  window.location.href = `/menu?restaurant_id=${validacion.mesa.restaurant_id}`;
} else {
  // Mostrar error al usuario
  alert('Token inválido o mesa no disponible');
}
```

## Estados de la Mesa

El endpoint verifica los siguientes estados:

- **Token válido**: El token existe y está activo
- **Mesa activa**: `is_active = true`
- **Mesa no bloqueada**: `bloqueada = false`

Si alguna de estas condiciones no se cumple, el acceso será denegado.

