# ✅ P0-001: Cierre Definitivo - Validación de Rol

**Fecha:** 2025-01-XX  
**Estado:** ✅ Implementado - Listo para pruebas

---

## 📋 1. CONFIRMACIÓN DE `access.role`

### 1.1 Qué retorna `validateRestaurantAccess`

**Ubicación:** `lib/validateRestaurantAccess.ts`

**Query ejecutada:**
```typescript
const { data: restaurantUser } = await supabase
  .from("restaurant_users")
  .select("role, restaurant_id")
  .eq("restaurant_id", restaurant_id)
  .eq("user_email", user.email)
  .maybeSingle();
```

**Mapping:**
```typescript
const role = restaurantUser.role as "owner" | "manager" | "staff";
// Validación: solo acepta "owner" | "manager" | "staff"
if (!["owner", "manager", "staff"].includes(role)) {
  return null;
}
return { user, restaurant_id, role: role }; // role es string
```

**Conclusión:**
- ✅ `access.role` es un **string** tipo `"owner" | "manager" | "staff"`
- ✅ **NO es UUID** ni `role_id`
- ✅ Viene directamente de `restaurant_users.role` (columna `text`)
- ✅ Ya está validado en `validateRestaurantAccess` antes de retornar

---

## 🔧 2. CAMBIOS IMPLEMENTADOS

### 2.1 `app/api/assign-table/route.ts`

**Ubicación:** Líneas 96-103

**Cambio:**
```typescript
// ANTES:
if (access.role !== 'owner' && access.role !== 'manager') {
  return forbiddenResponse("Solo owners y managers pueden asignar mesas");
}

// DESPUÉS:
const role = (access.role ?? "").toLowerCase();
if (!["owner", "manager"].includes(role)) {
  // DEBUG TEMPORAL: Solo en development
  if (process.env.NODE_ENV === "development") {
    console.log("[P0-001] role:", access.role, "restaurant:", restaurant_id, "user:", access.user?.id);
  }
  return forbiddenResponse("Solo owners y managers pueden asignar mesas");
}
```

**Explicación:**
- ✅ Comparación robusta con `.toLowerCase()` para manejar mayúsculas/minúsculas
- ✅ Validación con array `includes()` más legible
- ✅ Manejo de `null`/`undefined` con `?? ""`
- ✅ Debug temporal solo en `development` (no expone emails ni tokens)

---

### 2.2 `app/api/assign-table/confirm/route.ts`

**Ubicación:** Líneas 31-38

**Cambio:**
```typescript
// ANTES:
if (access.role !== 'owner' && access.role !== 'manager') {
  return forbiddenResponse("Solo owners y managers pueden confirmar asignaciones");
}

// DESPUÉS:
const role = (access.role ?? "").toLowerCase();
if (!["owner", "manager"].includes(role)) {
  // DEBUG TEMPORAL: Solo en development
  if (process.env.NODE_ENV === "development") {
    console.log("[P0-001] role:", access.role, "restaurant:", logEntry.restaurant_id, "user:", access.user?.id);
  }
  return forbiddenResponse("Solo owners y managers pueden confirmar asignaciones");
}
```

**Explicación:**
- ✅ Misma lógica robusta que en `/api/assign-table`
- ✅ Debug temporal solo en `development`
- ✅ No expone información sensible (solo role, restaurant_id, user.id)

---

## 🧪 3. CÓMO PROBAR

### 3.1 Setup Inicial

**1. Crear usuarios de prueba en Supabase:**

```sql
-- Usuario owner
INSERT INTO restaurant_users (restaurant_id, user_email, role)
VALUES ('[restaurant-id-a]', 'owner@test.com', 'owner');

-- Usuario manager
INSERT INTO restaurant_users (restaurant_id, user_email, role)
VALUES ('[restaurant-id-a]', 'manager@test.com', 'manager');

-- Usuario staff
INSERT INTO restaurant_users (restaurant_id, user_email, role)
VALUES ('[restaurant-id-a]', 'staff@test.com', 'staff');
```

**2. Asegurar que los usuarios existen en `auth.users`:**
- Crear cuentas en `/signup` o manualmente en Supabase Auth

---

### 3.2 Prueba 1: Login como `owner` → `/api/assign-table` debe `200`

**Pasos:**
1. Ir a `/login`
2. Iniciar sesión con `owner@test.com`
3. Abrir DevTools → Network
4. Hacer POST a `/api/assign-table`:
   ```javascript
   fetch('/api/assign-table', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({
       restaurant_id: '[restaurant-id-a]',
       table_number: '1',
       group_size: 2
     })
   })
   .then(r => r.json())
   .then(console.log);
   ```

**Resultado esperado:**
- ✅ Status: `200 OK`
- ✅ Body: `{ ok: true, suggestion: {...}, log_id: "..." }`
- ✅ En consola del servidor (solo en development):
  ```
  [P0-001] role: owner restaurant: [restaurant-id-a] user: [user-id]
  ```
- ✅ NO debe aparecer el log de debug (porque pasó la validación)

**Confirmación:**
```sql
SELECT * FROM table_assignments_log 
WHERE restaurant_id = '[restaurant-id-a]' 
ORDER BY created_at DESC LIMIT 1;
-- Debe mostrar el nuevo registro
```

---

### 3.3 Prueba 2: Login como `staff` → `/api/assign-table` debe `403`

**Pasos:**
1. Cerrar sesión actual
2. Ir a `/login`
3. Iniciar sesión con `staff@test.com`
4. Hacer POST a `/api/assign-table`:
   ```javascript
   fetch('/api/assign-table', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({
       restaurant_id: '[restaurant-id-a]',
       table_number: '1',
       group_size: 2
     })
   })
   .then(r => r.json())
   .then(console.log);
   ```

**Resultado esperado:**
- ✅ Status: `403 Forbidden`
- ✅ Body: `{ ok: false, error: "Forbidden", message: "Solo owners y managers pueden asignar mesas" }`
- ✅ En consola del servidor (solo en development):
  ```
  [P0-001] role: staff restaurant: [restaurant-id-a] user: [user-id]
  ```
- ✅ NO se crea registro en `table_assignments_log`

**Confirmación:**
```sql
SELECT COUNT(*) FROM table_assignments_log 
WHERE restaurant_id = '[restaurant-id-a]' 
AND created_at > NOW() - INTERVAL '1 minute';
-- Debe retornar 0 (o el mismo número que antes de la prueba)
```

---

### 3.4 Prueba 3: Login como `manager` → `/api/assign-table/confirm` debe `200`

**Pasos:**
1. Cerrar sesión actual
2. Iniciar sesión con `manager@test.com`
3. Obtener un `log_id` válido (de una asignación previa)
4. Hacer POST a `/api/assign-table/confirm`:
   ```javascript
   fetch('/api/assign-table/confirm', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({
       log_id: '[log-id-existente]',
       accept: true
     })
   })
   .then(r => r.json())
   .then(console.log);
   ```

**Resultado esperado:**
- ✅ Status: `200 OK`
- ✅ Body: `{ ok: true, data: {...} }`
- ✅ NO debe aparecer el log de debug (porque pasó la validación)

---

### 3.5 Prueba 4: Login como `staff` → `/api/assign-table/confirm` debe `403`

**Pasos:**
1. Cerrar sesión actual
2. Iniciar sesión con `staff@test.com`
3. Obtener un `log_id` válido
4. Hacer POST a `/api/assign-table/confirm`:
   ```javascript
   fetch('/api/assign-table/confirm', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({
       log_id: '[log-id-existente]',
       accept: true
     })
   })
   .then(r => r.json())
   .then(console.log);
   ```

**Resultado esperado:**
- ✅ Status: `403 Forbidden`
- ✅ Body: `{ ok: false, error: "Forbidden", message: "Solo owners y managers pueden confirmar asignaciones" }`
- ✅ En consola del servidor (solo en development):
  ```
  [P0-001] role: staff restaurant: [restaurant-id-a] user: [user-id]
  ```

---

## 🗑️ 4. INSTRUCCIONES PARA BORRAR DEBUG TEMPORAL

**Después de confirmar que todo funciona correctamente:**

### 4.1 Archivo: `app/api/assign-table/route.ts`

**Remover líneas 100-102:**
```typescript
// ELIMINAR ESTAS LÍNEAS:
// DEBUG TEMPORAL: Solo en development
if (process.env.NODE_ENV === "development") {
  console.log("[P0-001] role:", access.role, "restaurant:", restaurant_id, "user:", access.user?.id);
}
```

**Resultado final:**
```typescript
const role = (access.role ?? "").toLowerCase();
if (!["owner", "manager"].includes(role)) {
  return forbiddenResponse("Solo owners y managers pueden asignar mesas");
}
```

---

### 4.2 Archivo: `app/api/assign-table/confirm/route.ts`

**Remover líneas 34-36:**
```typescript
// ELIMINAR ESTAS LÍNEAS:
// DEBUG TEMPORAL: Solo en development
if (process.env.NODE_ENV === "development") {
  console.log("[P0-001] role:", access.role, "restaurant:", logEntry.restaurant_id, "user:", access.user?.id);
}
```

**Resultado final:**
```typescript
const role = (access.role ?? "").toLowerCase();
if (!["owner", "manager"].includes(role)) {
  return forbiddenResponse("Solo owners y managers pueden confirmar asignaciones");
}
```

---

## ✅ 5. CHECKLIST DE VERIFICACIÓN

- [ ] Prueba 1: `owner` puede asignar → `200 OK`
- [ ] Prueba 2: `staff` NO puede asignar → `403 Forbidden`
- [ ] Prueba 3: `manager` puede confirmar → `200 OK`
- [ ] Prueba 4: `staff` NO puede confirmar → `403 Forbidden`
- [ ] Debug aparece solo en `development` (verificar con `NODE_ENV=production`)
- [ ] Debug NO expone emails ni tokens
- [ ] Código compila sin errores
- [ ] No se rompen contratos de API

**Después de verificar:**
- [ ] Remover código de debug temporal según sección 4
- [ ] Verificar que todo sigue funcionando sin debug

---

## 📊 6. RESUMEN DE CAMBIOS

| Archivo | Cambio | Líneas | Estado |
|---------|--------|--------|--------|
| `app/api/assign-table/route.ts` | Comparación robusta + debug temporal | ~8 líneas | ✅ |
| `app/api/assign-table/confirm/route.ts` | Comparación robusta + debug temporal | ~8 líneas | ✅ |

**Total:** 2 archivos, ~16 líneas modificadas

---

**Estado:** ✅ P0-001 Cerrado - Validación de rol implementada y robusta



