# 🔒 PLAN DE CORRECCIÓN - P0-001: Validación de Autenticación y Autorización en Assign Table

**Fecha:** 2025-01-XX  
**Prioridad:** P0 (Crítico)  
**Lead Security Engineer:** Análisis de Seguridad

---

## 📋 1. DIAGNÓSTICO EXACTO DEL PROBLEMA

### 1.1 Estado Actual de los Endpoints

#### `/api/assign-table` (POST)
**Ubicación:** `app/api/assign-table/route.ts`

**Validaciones actuales:**
- ✅ Valida que `restaurant_id` y `table_number` estén presentes (línea 86-88)
- ✅ Llama a `validateRestaurantAccess(restaurant_id)` (línea 91)
- ❌ **NO valida rol específico** (solo verifica pertenencia al restaurante)
- ❌ **NO valida permisos** para asignar mesas
- ⚠️ Contiene código de debug temporal (líneas 93-107) que debe removerse

**Flujo actual:**
1. Parsea body del request
2. Valida campos requeridos
3. Llama `validateRestaurantAccess(restaurant_id)` → retorna `null` si no tiene acceso
4. Si `access === null` → retorna 401
5. Continúa con lógica de negocio

#### `/api/assign-table/confirm` (POST)
**Ubicación:** `app/api/assign-table/confirm/route.ts`

**Validaciones actuales:**
- ✅ Valida que `log_id` esté presente (línea 12)
- ✅ Obtiene `restaurant_id` desde `table_assignments_log` (líneas 15-19)
- ✅ Llama a `validateRestaurantAccess(logEntry.restaurant_id)` (línea 26)
- ❌ **NO valida rol específico** (solo verifica pertenencia)
- ❌ **NO valida permisos** para confirmar asignaciones

**Flujo actual:**
1. Parsea body del request
2. Valida `log_id`
3. Obtiene `restaurant_id` del log
4. Llama `validateRestaurantAccess(restaurant_id)` → retorna `null` si no tiene acceso
5. Si `access === null` → retorna 401
6. Actualiza el log

### 1.2 Análisis de `validateRestaurantAccess`

**Ubicación:** `lib/validateRestaurantAccess.ts`

**Qué hace actualmente:**
1. ✅ Obtiene usuario autenticado desde cookies (`supabase.auth.getUser()`)
2. ✅ Valida que el usuario exista y tenga email
3. ✅ Consulta `restaurant_users` para verificar pertenencia:
   ```sql
   SELECT role, restaurant_id 
   FROM restaurant_users 
   WHERE restaurant_id = ? AND user_email = ?
   ```
4. ✅ Valida que el rol sea válido (`owner`, `manager`, o `staff`)
5. ✅ Retorna `RestaurantAccessResult` con `{ user, restaurant_id, role }`

**Qué NO hace:**
- ❌ NO valida si el rol tiene permisos para la acción específica
- ❌ NO diferencia entre roles para diferentes operaciones
- ❌ NO valida permisos desde `users_roles` o `role_permissions`

### 1.3 Vulnerabilidades Identificadas

#### VULN-001: Falta validación de rol específico
**Severidad:** ALTA  
**Descripción:** 
- Cualquier usuario con rol `staff` en `restaurant_users` puede asignar mesas
- Según documentación, `staff` debería tener acceso limitado (solo cocina)
- Solo `owner` y `manager` deberían poder asignar mesas

**Impacto:**
- Un usuario con rol `staff` puede manipular asignaciones de mesas
- Puede asignar todas las mesas a un mesero específico
- Puede crear conflictos operacionales

#### VULN-002: Falta validación de permisos granulares
**Severidad:** MEDIA  
**Descripción:**
- No se valida si el usuario tiene permisos específicos desde `users_roles`/`role_permissions`
- El sistema tiene dos capas de permisos:
  1. `restaurant_users.role` (owner/manager/staff) - por restaurante
  2. `users_roles` + `role_permissions` - permisos globales
- Actualmente solo se usa la primera capa

**Impacto:**
- Si en el futuro se implementan permisos granulares, estos endpoints no los respetarán
- No hay forma de restringir acciones específicas por usuario

#### VULN-003: Código de debug en producción
**Severidad:** BAJA (pero debe removerse)  
**Descripción:**
- Líneas 93-107 en `app/api/assign-table/route.ts` contienen logs de debug temporales
- Expone información de autenticación en logs del servidor

**Impacto:**
- Logs pueden contener información sensible
- Código innecesario que debe limpiarse

---

## 🔍 2. QUÉ VALIDACIONES FALTAN

### 2.1 Validaciones Requeridas (Prioridad)

#### ✅ Ya implementado:
1. **Autenticación:** Usuario debe estar autenticado (vía cookies)
2. **Pertenencia al restaurante:** Usuario debe existir en `restaurant_users` para ese `restaurant_id`

#### ❌ Falta implementar:
1. **Validación de rol específico:**
   - Solo `owner` y `manager` pueden asignar mesas
   - `staff` NO debe poder asignar mesas (solo cocina)
   - Validar que `access.role` esté en `['owner', 'manager']`

2. **Validación de consistencia de `restaurant_id`:**
   - En `/api/assign-table/confirm`: Verificar que el `restaurant_id` del log coincida con el del usuario
   - Ya se hace parcialmente (línea 40), pero debe ser explícito

3. **Remover código de debug:**
   - Eliminar líneas 93-107 de `app/api/assign-table/route.ts`

### 2.2 Matriz de Permisos Esperada

| Rol | Asignar Mesas | Confirmar Asignaciones | Ver Cocina |
|-----|---------------|------------------------|------------|
| `owner` | ✅ SÍ | ✅ SÍ | ✅ SÍ |
| `manager` | ✅ SÍ | ✅ SÍ | ✅ SÍ |
| `staff` | ❌ NO | ❌ NO | ✅ SÍ |

**Fuente:** Documentación en `docs/lanzamiento/22_lanzamiento_y_operacion.txt` (Sección 396):
- `/admin/[slug]` → solo `owner` y `manager`
- `/kitchen/[slug]` → `owner`, `manager` y `staff`

---

## 🛠️ 3. QUÉ HELPER/MIDDLEWARE EXISTENTE DEBERÍA USARSE

### 3.1 Helper Principal: `validateRestaurantAccess`

**Ubicación:** `lib/validateRestaurantAccess.ts`

**Estado:** ✅ Ya existe y funciona correctamente

**Qué retorna:**
```typescript
type RestaurantAccessResult = {
  user: { id: string; email: string };
  restaurant_id: string;
  role: "owner" | "manager" | "staff";
} | null
```

**Uso recomendado:**
- ✅ Mantener el uso actual
- ✅ Agregar validación de rol después de obtener `access`
- ✅ Usar `access.role` para determinar permisos

### 3.2 Helpers NO recomendados para este caso

#### `protectRouteAny` / `protectRoute`
**Ubicación:** `auth/protectRoute.ts`

**Por qué NO usarlo:**
- Valida permisos desde `users_roles` + `role_permissions` (sistema global)
- No valida pertenencia a restaurante específico
- No usa `restaurant_users` (sistema por restaurante)
- Requeriría refactorizar ambos endpoints

**Conclusión:** No usar para P0-001 (requeriría cambios mayores)

### 3.3 Estrategia Recomendada

**Opción A (Recomendada - Cambios mínimos):**
1. Mantener `validateRestaurantAccess` como está
2. Agregar validación de rol después de obtener `access`:
   ```typescript
   const access = await validateRestaurantAccess(restaurant_id);
   if (!access) {
     return unauthorizedResponse("...");
   }
   
   // NUEVA VALIDACIÓN
   if (access.role !== 'owner' && access.role !== 'manager') {
     return forbiddenResponse("Solo owners y managers pueden asignar mesas");
   }
   ```

**Ventajas:**
- ✅ Cambios mínimos (2-3 líneas por endpoint)
- ✅ No rompe contratos existentes
- ✅ No requiere refactorización
- ✅ Fácil de revertir si es necesario

**Opción B (Futuro - No para P0-001):**
- Crear helper `validateRestaurantAccessWithRole(restaurant_id, allowedRoles[])`
- Refactorizar para usar permisos granulares
- **NO implementar ahora** (requeriría más cambios)

---

## 📁 4. QUÉ ARCHIVOS EXACTOS HABRÍA QUE TOCAR

### 4.1 Archivos a Modificar

#### 1. `app/api/assign-table/route.ts`
**Cambios requeridos:**
- **Línea 91-110:** Agregar validación de rol después de `validateRestaurantAccess`
- **Líneas 93-107:** **REMOVER** código de debug temporal
- **Línea 91:** Mantener `validateRestaurantAccess(restaurant_id)`
- **Después de línea 110:** Agregar:
  ```typescript
  // Validar que el rol permita asignar mesas
  if (access.role !== 'owner' && access.role !== 'manager') {
    return forbiddenResponse("Solo owners y managers pueden asignar mesas");
  }
  ```

**Líneas afectadas:** ~20 líneas (remover debug + agregar validación)

#### 2. `app/api/assign-table/confirm/route.ts`
**Cambios requeridos:**
- **Línea 26-29:** Agregar validación de rol después de `validateRestaurantAccess`
- **Después de línea 29:** Agregar:
  ```typescript
  // Validar que el rol permita confirmar asignaciones
  if (access.role !== 'owner' && access.role !== 'manager') {
    return forbiddenResponse("Solo owners y managers pueden confirmar asignaciones");
  }
  ```

**Líneas afectadas:** ~5 líneas (solo agregar validación)

### 4.2 Archivos NO a Modificar

- ❌ `lib/validateRestaurantAccess.ts` - Funciona correctamente, no tocar
- ❌ `auth/protectRoute.ts` - No se usará para este fix
- ❌ `auth/getUserRole.ts` - No se necesita
- ❌ `auth/checkPermission.ts` - No se usará para este fix

### 4.3 Resumen de Cambios

| Archivo | Tipo de Cambio | Líneas Afectadas | Complejidad |
|---------|----------------|------------------|-------------|
| `app/api/assign-table/route.ts` | Remover debug + Agregar validación | ~20 | Baja |
| `app/api/assign-table/confirm/route.ts` | Agregar validación | ~5 | Baja |

**Total:** 2 archivos, ~25 líneas modificadas

---

## 🧪 5. QUÉ PRUEBA MANUAL CONFIRMARÍA QUE QUEDÓ SEGURO

### 5.1 Escenarios de Prueba Obligatorios

#### Escenario 1: Usuario NO autenticado
**Objetivo:** Verificar que se requiere autenticación

**Pasos:**
1. Sin cookies de sesión, hacer POST a `/api/assign-table`:
   ```bash
   curl -X POST http://localhost:3000/api/assign-table \
     -H "Content-Type: application/json" \
     -d '{"restaurant_id":"test-uuid","table_number":"1"}'
   ```

**Resultado esperado:**
- ✅ Status: `401 Unauthorized`
- ✅ Body: `{ ok: false, error: "Unauthorized", message: "..." }`
- ✅ NO se crea registro en `table_assignments_log`

**Confirmación:**
```sql
SELECT COUNT(*) FROM table_assignments_log WHERE restaurant_id = 'test-uuid';
-- Debe retornar 0 (o el mismo número que antes de la prueba)
```

---

#### Escenario 2: Usuario autenticado SIN acceso al restaurante
**Objetivo:** Verificar validación de pertenencia al restaurante

**Setup:**
1. Usuario `user-a@test.com` autenticado
2. Usuario `user-a@test.com` NO existe en `restaurant_users` para `restaurant-id-b`

**Pasos:**
1. Con cookies de `user-a@test.com`, hacer POST a `/api/assign-table`:
   ```bash
   curl -X POST http://localhost:3000/api/assign-table \
     -H "Content-Type: application/json" \
     -H "Cookie: [cookies-de-user-a]" \
     -d '{"restaurant_id":"restaurant-id-b","table_number":"1"}'
   ```

**Resultado esperado:**
- ✅ Status: `401 Unauthorized`
- ✅ Body: `{ ok: false, error: "Unauthorized", message: "Se requiere autenticación y acceso al restaurante..." }`
- ✅ NO se crea registro en `table_assignments_log`

---

#### Escenario 3: Usuario con rol `staff` (NO debe poder asignar)
**Objetivo:** Verificar que `staff` NO puede asignar mesas

**Setup:**
1. Usuario `staff-user@test.com` autenticado
2. En `restaurant_users`:
   ```sql
   INSERT INTO restaurant_users (restaurant_id, user_email, role)
   VALUES ('restaurant-id-a', 'staff-user@test.com', 'staff');
   ```

**Pasos:**
1. Con cookies de `staff-user@test.com`, hacer POST a `/api/assign-table`:
   ```bash
   curl -X POST http://localhost:3000/api/assign-table \
     -H "Content-Type: application/json" \
     -H "Cookie: [cookies-de-staff-user]" \
     -d '{"restaurant_id":"restaurant-id-a","table_number":"1"}'
   ```

**Resultado esperado:**
- ✅ Status: `403 Forbidden`
- ✅ Body: `{ ok: false, error: "Forbidden", message: "Solo owners y managers pueden asignar mesas" }`
- ✅ NO se crea registro en `table_assignments_log`

**Confirmación:**
```sql
SELECT * FROM table_assignments_log 
WHERE restaurant_id = 'restaurant-id-a' 
ORDER BY created_at DESC LIMIT 1;
-- No debe aparecer un nuevo registro de esta prueba
```

---

#### Escenario 4: Usuario con rol `owner` (SÍ debe poder asignar)
**Objetivo:** Verificar que `owner` SÍ puede asignar mesas

**Setup:**
1. Usuario `owner-user@test.com` autenticado
2. En `restaurant_users`:
   ```sql
   INSERT INTO restaurant_users (restaurant_id, user_email, role)
   VALUES ('restaurant-id-a', 'owner-user@test.com', 'owner');
   ```

**Pasos:**
1. Con cookies de `owner-user@test.com`, hacer POST a `/api/assign-table`:
   ```bash
   curl -X POST http://localhost:3000/api/assign-table \
     -H "Content-Type: application/json" \
     -H "Cookie: [cookies-de-owner-user]" \
     -d '{"restaurant_id":"restaurant-id-a","table_number":"1","group_size":2}'
   ```

**Resultado esperado:**
- ✅ Status: `200 OK`
- ✅ Body: `{ ok: true, suggestion: {...}, log_id: "..." }`
- ✅ SÍ se crea registro en `table_assignments_log`

**Confirmación:**
```sql
SELECT * FROM table_assignments_log 
WHERE restaurant_id = 'restaurant-id-a' 
ORDER BY created_at DESC LIMIT 1;
-- Debe mostrar el nuevo registro con restaurant_id correcto
```

---

#### Escenario 5: Usuario con rol `manager` (SÍ debe poder asignar)
**Objetivo:** Verificar que `manager` SÍ puede asignar mesas

**Setup:**
1. Usuario `manager-user@test.com` autenticado
2. En `restaurant_users`:
   ```sql
   INSERT INTO restaurant_users (restaurant_id, user_email, role)
   VALUES ('restaurant-id-a', 'manager-user@test.com', 'manager');
   ```

**Pasos:**
1. Con cookies de `manager-user@test.com`, hacer POST a `/api/assign-table`
2. Luego confirmar con POST a `/api/assign-table/confirm`

**Resultado esperado:**
- ✅ Ambos endpoints retornan `200 OK`
- ✅ Se crea y se confirma el log correctamente

---

#### Escenario 6: Usuario `staff` intenta confirmar asignación
**Objetivo:** Verificar que `staff` NO puede confirmar asignaciones

**Setup:**
1. Usuario `staff-user@test.com` autenticado (rol `staff` en `restaurant-id-a`)
2. Log de asignación existente en `table_assignments_log` para `restaurant-id-a`
3. Obtener `log_id` del log

**Pasos:**
1. Con cookies de `staff-user@test.com`, hacer POST a `/api/assign-table/confirm`:
   ```bash
   curl -X POST http://localhost:3000/api/assign-table/confirm \
     -H "Content-Type: application/json" \
     -H "Cookie: [cookies-de-staff-user]" \
     -d '{"log_id":"[log-id-existente]","accept":true}'
   ```

**Resultado esperado:**
- ✅ Status: `403 Forbidden`
- ✅ Body: `{ ok: false, error: "Forbidden", message: "Solo owners y managers pueden confirmar asignaciones" }`
- ✅ NO se actualiza el log

**Confirmación:**
```sql
SELECT accepted, decided_by, decision_at 
FROM table_assignments_log 
WHERE id = '[log-id-existente]';
-- accepted debe seguir siendo NULL (o el valor anterior)
```

---

#### Escenario 7: Usuario intenta confirmar log de OTRO restaurante
**Objetivo:** Verificar validación de `restaurant_id` en confirmación

**Setup:**
1. Usuario `owner-user@test.com` autenticado
2. Usuario tiene acceso a `restaurant-id-a` (rol `owner`)
3. Log de asignación existe para `restaurant-id-b` (restaurante diferente)
4. Obtener `log_id` del log de `restaurant-id-b`

**Pasos:**
1. Con cookies de `owner-user@test.com`, hacer POST a `/api/assign-table/confirm`:
   ```bash
   curl -X POST http://localhost:3000/api/assign-table/confirm \
     -H "Content-Type: application/json" \
     -H "Cookie: [cookies-de-owner-user]" \
     -d '{"log_id":"[log-id-de-restaurant-b]","accept":true}'
   ```

**Resultado esperado:**
- ✅ Status: `401 Unauthorized` (porque `validateRestaurantAccess` retorna `null`)
- ✅ Body: `{ ok: false, error: "Unauthorized", message: "Se requiere autenticación y acceso al restaurante..." }`
- ✅ NO se actualiza el log

---

### 5.2 Checklist de Verificación Final

**Después de implementar el fix, verificar:**

- [ ] Escenario 1: Usuario NO autenticado → `401`
- [ ] Escenario 2: Usuario sin acceso al restaurante → `401`
- [ ] Escenario 3: Usuario `staff` intenta asignar → `403`
- [ ] Escenario 4: Usuario `owner` asigna → `200`
- [ ] Escenario 5: Usuario `manager` asigna y confirma → `200`
- [ ] Escenario 6: Usuario `staff` intenta confirmar → `403`
- [ ] Escenario 7: Usuario intenta confirmar log de otro restaurante → `401`
- [ ] Código de debug removido de `app/api/assign-table/route.ts`
- [ ] No hay errores de compilación
- [ ] No se rompen contratos de API (request/response iguales)

---

## 📊 6. RESUMEN EJECUTIVO

### 6.1 Problema Identificado
- Los endpoints `/api/assign-table` y `/api/assign-table/confirm` validan autenticación y pertenencia al restaurante
- **NO validan rol específico:** usuarios con rol `staff` pueden asignar mesas (no deberían)
- Código de debug temporal presente en producción

### 6.2 Solución Propuesta
- Agregar validación de rol después de `validateRestaurantAccess`
- Solo permitir `owner` y `manager` para asignar/confirmar mesas
- Remover código de debug temporal
- **Cambios mínimos:** ~25 líneas en 2 archivos

### 6.3 Impacto
- **Seguridad:** ✅ Bloquea acceso no autorizado de usuarios `staff`
- **Funcionalidad:** ✅ No rompe contratos existentes
- **Mantenibilidad:** ✅ Código más limpio (sin debug)

### 6.4 Riesgo de Implementación
- **Riesgo:** BAJO
- **Razón:** Cambios mínimos, validación simple, fácil de revertir
- **Testing:** 7 escenarios de prueba definidos

---

## ✅ 7. APROBACIÓN PARA IMPLEMENTACIÓN

**Estado:** ✅ PLAN APROBADO - Listo para implementación

**Próximos pasos:**
1. Implementar cambios según sección 4
2. Ejecutar pruebas según sección 5
3. Verificar checklist de sección 5.2
4. Remover este documento después de implementación exitosa

---

**Fin del Plan de Corrección**



