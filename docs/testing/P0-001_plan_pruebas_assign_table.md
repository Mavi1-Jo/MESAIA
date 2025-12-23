# Plan de Pruebas Manuales - P0-001: Validación de Autenticación en Assign Table

## Objetivo
Validar que los endpoints `/api/assign-table` y `/api/assign-table/confirm` requieren autenticación y validan pertenencia al restaurante usando `restaurant_users`.

---

## Pre-requisitos

### Datos de prueba necesarios:
1. **Restaurante A** (UUID: `restaurant-a-uuid`)
   - Usuario con acceso: `owner@restaurante-a.com` (rol: `owner`)
   - Usuario sin acceso: `sin-acceso@test.com`

2. **Restaurante B** (UUID: `restaurant-b-uuid`)
   - Usuario con acceso: `manager@restaurante-b.com` (rol: `manager`)

3. **Tabla de prueba**: Mesa existente en Restaurante A (ej: `table_number: "M5"`)

4. **Log de asignación válido**: Un registro en `table_assignments_log` del Restaurante A

### Configuración de autenticación:
- Las cookies de Supabase se manejan automáticamente al hacer login en el navegador
- Para pruebas con herramientas externas (Postman, curl), necesitarás obtener el token de sesión

---

## Escenario 1: Usuario NO Autenticado

### Objetivo
Verificar que ambos endpoints rechazan solicitudes sin autenticación.

---

### Prueba 1.1: POST `/api/assign-table` sin autenticación

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table` (o tu dominio)

**Headers:**
```json
{
  "Content-Type": "application/json"
}
```
⚠️ **NO incluir cookies de autenticación**

**Body:**
```json
{
  "restaurant_id": "restaurant-a-uuid",
  "table_number": "M5",
  "group_size": 4,
  "preferred_zone": "terraza"
}
```

**Resultado Esperado:**
- **Status HTTP:** `401 Unauthorized`
- **Response Body:**
```json
{
  "ok": false,
  "error": "Unauthorized",
  "message": "Se requiere autenticación para asignar mesas"
}
```

**Validaciones:**
- ✅ Status code es 401
- ✅ Mensaje indica que se requiere autenticación
- ✅ No se crea registro en `table_assignments_log`

---

### Prueba 1.2: POST `/api/assign-table/confirm` sin autenticación

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table/confirm`

**Headers:**
```json
{
  "Content-Type": "application/json"
}
```
⚠️ **NO incluir cookies de autenticación**

**Body:**
```json
{
  "log_id": "log-uuid-valido-del-restaurante-a",
  "accept": true,
  "decided_by": null
}
```

**Resultado Esperado:**
- **Status HTTP:** `401 Unauthorized`
- **Response Body:**
```json
{
  "ok": false,
  "error": "Unauthorized",
  "message": "Se requiere autenticación para confirmar asignaciones"
}
```

**Validaciones:**
- ✅ Status code es 401
- ✅ Mensaje indica que se requiere autenticación
- ✅ No se actualiza el registro en `table_assignments_log`

---

## Escenario 2: Usuario Autenticado SIN Acceso al Restaurante

### Objetivo
Verificar que un usuario autenticado pero sin relación en `restaurant_users` no puede acceder a restaurantes ajenos.

---

### Prueba 2.1: POST `/api/assign-table` con usuario sin acceso

**Preparación:**
1. Iniciar sesión como `sin-acceso@test.com` (usuario autenticado pero NO en `restaurant_users` del Restaurante A)
2. Obtener cookies de sesión de Supabase

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table`

**Headers:**
```json
{
  "Content-Type": "application/json",
  "Cookie": "sb-xxx-access-token=...; sb-xxx-refresh-token=..."
}
```
✅ **Incluir cookies de autenticación válidas**

**Body:**
```json
{
  "restaurant_id": "restaurant-a-uuid",
  "table_number": "M5",
  "group_size": 4,
  "preferred_zone": "terraza"
}
```

**Resultado Esperado:**
- **Status HTTP:** `401 Unauthorized` o `403 Forbidden`
- **Response Body (si 401):**
```json
{
  "ok": false,
  "error": "Unauthorized",
  "message": "Se requiere autenticación para asignar mesas"
}
```
- **Response Body (si 403):**
```json
{
  "ok": false,
  "error": "Forbidden",
  "message": "No tienes permisos para acceder a este restaurante"
}
```

**Validaciones:**
- ✅ Status code es 401 o 403
- ✅ No se crea registro en `table_assignments_log`
- ✅ El usuario autenticado existe pero no tiene relación en `restaurant_users`

---

### Prueba 2.2: POST `/api/assign-table/confirm` con usuario sin acceso

**Preparación:**
1. Iniciar sesión como `sin-acceso@test.com`
2. Obtener un `log_id` válido del Restaurante A (debe existir en `table_assignments_log`)

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table/confirm`

**Headers:**
```json
{
  "Content-Type": "application/json",
  "Cookie": "sb-xxx-access-token=...; sb-xxx-refresh-token=..."
}
```

**Body:**
```json
{
  "log_id": "log-uuid-del-restaurante-a",
  "accept": true,
  "decided_by": null
}
```

**Resultado Esperado:**
- **Status HTTP:** `401 Unauthorized` o `403 Forbidden`
- **Response Body:**
```json
{
  "ok": false,
  "error": "Unauthorized",
  "message": "Se requiere autenticación para confirmar asignaciones"
}
```
O si el log existe pero el usuario no tiene acceso:
```json
{
  "ok": false,
  "error": "Forbidden",
  "message": "No tienes permisos para confirmar asignaciones de este restaurante"
}
```

**Validaciones:**
- ✅ Status code es 401 o 403
- ✅ No se actualiza el registro en `table_assignments_log`
- ✅ El `log_id` existe pero pertenece a un restaurante diferente

---

### Prueba 2.3: POST `/api/assign-table/confirm` con log_id inexistente

**Preparación:**
1. Iniciar sesión como `sin-acceso@test.com`

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table/confirm`

**Headers:**
```json
{
  "Content-Type": "application/json",
  "Cookie": "sb-xxx-access-token=...; sb-xxx-refresh-token=..."
}
```

**Body:**
```json
{
  "log_id": "00000000-0000-0000-0000-000000000000",
  "accept": true
}
```

**Resultado Esperado:**
- **Status HTTP:** `404 Not Found`
- **Response Body:**
```json
{
  "ok": false,
  "message": "Log de asignación no encontrado"
}
```

**Validaciones:**
- ✅ Status code es 404
- ✅ Mensaje indica que el log no existe
- ✅ No se intenta validar autenticación (falla antes)

---

## Escenario 3: Usuario Autenticado CON Acceso al Restaurante

### Objetivo
Verificar que un usuario autenticado con relación válida en `restaurant_users` puede usar ambos endpoints correctamente.

---

### Prueba 3.1: POST `/api/assign-table` con usuario autorizado

**Preparación:**
1. Iniciar sesión como `owner@restaurante-a.com` (rol: `owner` en Restaurante A)
2. Verificar que existe en `restaurant_users`:
   ```sql
   SELECT * FROM restaurant_users 
   WHERE user_email = 'owner@restaurante-a.com' 
   AND restaurant_id = 'restaurant-a-uuid';
   ```
3. Verificar que existen meseros en `mesero_state` para el restaurante

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table`

**Headers:**
```json
{
  "Content-Type": "application/json",
  "Cookie": "sb-xxx-access-token=...; sb-xxx-refresh-token=..."
}
```

**Body:**
```json
{
  "restaurant_id": "restaurant-a-uuid",
  "table_number": "M5",
  "group_size": 4,
  "preferred_zone": "terraza",
  "requested_by": null
}
```

**Resultado Esperado:**
- **Status HTTP:** `200 OK`
- **Response Body:**
```json
{
  "ok": true,
  "suggestion": {
    "waiter_id": "waiter-uuid",
    "waiter_name": "Juan Pérez",
    "score": 85.5,
    "risk": "low",
    "zone": "terraza",
    "explanation": "Se sugiere Juan Pérez con score 85.5 (proyección carga: 0.45)"
  },
  "log_id": "nuevo-log-uuid-generado"
}
```

**Validaciones:**
- ✅ Status code es 200
- ✅ Se crea registro en `table_assignments_log` con `restaurant_id` correcto
- ✅ El `log_id` retornado existe en la base de datos
- ✅ La sugerencia contiene datos válidos del mesero

**Verificación en BD:**
```sql
SELECT * FROM table_assignments_log 
WHERE id = 'nuevo-log-uuid-generado';
-- Debe existir con restaurant_id = 'restaurant-a-uuid'
```

---

### Prueba 3.2: POST `/api/assign-table/confirm` con usuario autorizado

**Preparación:**
1. Iniciar sesión como `owner@restaurante-a.com`
2. Obtener un `log_id` válido del Restaurante A (creado en prueba 3.1 o existente)

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table/confirm`

**Headers:**
```json
{
  "Content-Type": "application/json",
  "Cookie": "sb-xxx-access-token=...; sb-xxx-refresh-token=..."
}
```

**Body (Aceptar asignación):**
```json
{
  "log_id": "log-uuid-del-restaurante-a",
  "accept": true,
  "decided_by": null
}
```

**Resultado Esperado:**
- **Status HTTP:** `200 OK`
- **Response Body:**
```json
{
  "ok": true,
  "data": {
    "id": "log-uuid-del-restaurante-a",
    "restaurant_id": "restaurant-a-uuid",
    "table_number": "M5",
    "accepted": true,
    "decided_by": "user-id-del-owner",
    "decision_at": "2025-01-XX...",
    ...
  }
}
```

**Validaciones:**
- ✅ Status code es 200
- ✅ Se actualiza el registro en `table_assignments_log`:
  - `accepted` = `true`
  - `decided_by` = ID del usuario autenticado (si no se proporciona)
  - `decision_at` = timestamp actual
- ✅ El `restaurant_id` del log coincide con el del usuario

**Verificación en BD:**
```sql
SELECT accepted, decided_by, decision_at 
FROM table_assignments_log 
WHERE id = 'log-uuid-del-restaurante-a';
-- accepted debe ser true, decided_by debe ser el user.id
```

---

### Prueba 3.3: POST `/api/assign-table/confirm` rechazando asignación

**Preparación:**
1. Iniciar sesión como `owner@restaurante-a.com`
2. Obtener un `log_id` válido del Restaurante A

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table/confirm`

**Headers:**
```json
{
  "Content-Type": "application/json",
  "Cookie": "sb-xxx-access-token=...; sb-xxx-refresh-token=..."
}
```

**Body (Rechazar asignación):**
```json
{
  "log_id": "log-uuid-del-restaurante-a",
  "accept": false,
  "decided_by": "user-id-explicito"
}
```

**Resultado Esperado:**
- **Status HTTP:** `200 OK`
- **Response Body:**
```json
{
  "ok": true,
  "data": {
    "id": "log-uuid-del-restaurante-a",
    "accepted": false,
    "decided_by": "user-id-explicito",
    "decision_at": "2025-01-XX...",
    ...
  }
}
```

**Validaciones:**
- ✅ Status code es 200
- ✅ `accepted` = `false`
- ✅ `decided_by` = valor proporcionado en el body
- ✅ `decision_at` se actualiza

---

### Prueba 3.4: POST `/api/assign-table` con usuario de otro restaurante

**Preparación:**
1. Iniciar sesión como `manager@restaurante-b.com` (tiene acceso al Restaurante B, NO al A)

**Método:** `POST`  
**URL:** `http://localhost:3000/api/assign-table`

**Headers:**
```json
{
  "Content-Type": "application/json",
  "Cookie": "sb-xxx-access-token=...; sb-xxx-refresh-token=..."
}
```

**Body:**
```json
{
  "restaurant_id": "restaurant-a-uuid",
  "table_number": "M5",
  "group_size": 4
}
```

**Resultado Esperado:**
- **Status HTTP:** `403 Forbidden`
- **Response Body:**
```json
{
  "ok": false,
  "error": "Forbidden",
  "message": "No tienes permisos para acceder a este restaurante"
}
```

**Validaciones:**
- ✅ Status code es 403
- ✅ El usuario está autenticado pero no tiene acceso al Restaurante A
- ✅ No se crea registro en `table_assignments_log`

---

## Casos Adicionales de Validación

### Prueba 4.1: POST `/api/assign-table` con datos inválidos

**Preparación:**
1. Iniciar sesión como `owner@restaurante-a.com`

**Body (sin restaurant_id):**
```json
{
  "table_number": "M5",
  "group_size": 4
}
```

**Resultado Esperado:**
- **Status HTTP:** `400 Bad Request`
- **Response Body:**
```json
{
  "ok": false,
  "message": "restaurant_id y table_number son requeridos"
}
```

---

### Prueba 4.2: POST `/api/assign-table/confirm` sin log_id

**Preparación:**
1. Iniciar sesión como `owner@restaurante-a.com`

**Body:**
```json
{
  "accept": true
}
```

**Resultado Esperado:**
- **Status HTTP:** `400 Bad Request`
- **Response Body:**
```json
{
  "ok": false,
  "message": "log_id required"
}
```

---

## Resumen de Status HTTP Esperados

| Escenario | Endpoint | Status Esperado | Mensaje Clave |
|-----------|----------|-----------------|---------------|
| No autenticado | `/assign-table` | `401` | "Se requiere autenticación" |
| No autenticado | `/assign-table/confirm` | `401` | "Se requiere autenticación" |
| Autenticado sin acceso | `/assign-table` | `401` o `403` | "No tienes permisos" |
| Autenticado sin acceso | `/assign-table/confirm` | `401` o `403` | "No tienes permisos" |
| Autenticado con acceso | `/assign-table` | `200` | `ok: true` con sugerencia |
| Autenticado con acceso | `/assign-table/confirm` | `200` | `ok: true` con data |
| Log inexistente | `/assign-table/confirm` | `404` | "Log no encontrado" |
| Datos inválidos | `/assign-table` | `400` | "restaurant_id y table_number son requeridos" |
| Datos inválidos | `/assign-table/confirm` | `400` | "log_id required" |

---

## Checklist de Validación Final

### Seguridad
- [ ] No se puede acceder sin autenticación
- [ ] No se puede acceder a restaurantes ajenos
- [ ] Se valida pertenencia usando `restaurant_users.user_email`
- [ ] Se valida `restaurant_id` en ambos endpoints

### Funcionalidad
- [ ] Usuario autorizado puede crear asignaciones
- [ ] Usuario autorizado puede confirmar/rechazar asignaciones
- [ ] Se crean registros en `table_assignments_log` correctamente
- [ ] Se actualizan registros con datos correctos

### Validación de Datos
- [ ] Se validan campos requeridos
- [ ] Se manejan errores de BD correctamente
- [ ] Se retornan mensajes de error claros

---

## Notas para Ejecución

1. **Herramientas recomendadas:**
   - Navegador con DevTools (para ver cookies)
   - Postman o Insomnia (para pruebas con headers personalizados)
   - Supabase Dashboard (para verificar datos en BD)

2. **Obtener cookies de autenticación:**
   - Iniciar sesión en la app web
   - Abrir DevTools → Application → Cookies
   - Copiar cookies que empiezan con `sb-`

3. **Verificar datos en BD:**
   ```sql
   -- Verificar usuario en restaurant_users
   SELECT * FROM restaurant_users 
   WHERE user_email = 'owner@restaurante-a.com';
   
   -- Verificar logs creados
   SELECT * FROM table_assignments_log 
   ORDER BY created_at DESC 
   LIMIT 10;
   ```

4. **Limpiar datos de prueba:**
   ```sql
   -- Eliminar logs de prueba
   DELETE FROM table_assignments_log 
   WHERE restaurant_id = 'restaurant-a-uuid' 
   AND created_at > NOW() - INTERVAL '1 hour';
   ```

---

**Fecha de creación:** 2025-01-XX  
**Versión:** 1.0  
**Autor:** Plan de pruebas P0-001





