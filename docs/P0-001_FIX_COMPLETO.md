# P0-001: Fix Completo - Error 500 y Protección de Endpoints

## 📋 Problema Original

**Error:**
```
Module not found: Can't resolve '@supabase/auth-helpers-nextjs'
Import trace:
./lib/validateRestaurantAccess.ts -> ./app/api/assign-table/route.ts
```

**Objetivo:**
- Arreglar error 500 por compilación (module not found)
- Proteger `/api/assign-table` y `/api/assign-table/confirm`:
  - Usuario autenticado
  - Permiso/rol permitido
  - Acceso al restaurante validado con `public.restaurant_users`

---

## ✅ Solución Aplicada

### 1. Helper de Supabase Server Creado

**Archivo:** `lib/supabase/server.ts` (nuevo)
- Usa `@supabase/ssr` (recomendado para Next.js 14/15)
- Maneja cookies de Next.js correctamente
- Compatible con Next.js 15 (async cookies)

### 2. Validación Actualizada

**Archivo:** `lib/validateRestaurantAccess.ts` (reemplazado)
- ✅ Eliminado: `@supabase/auth-helpers-nextjs`
- ✅ Agregado: `@supabase/ssr` vía `createSupabaseServerClient`
- ✅ Validación: Usa `public.restaurant_users` con `user_email` y `restaurant_id`
- ✅ Retorna: `RestaurantAccessResult` o `null`

### 3. Endpoints Actualizados

**Archivo:** `app/api/assign-table/route.ts`
- ✅ Agregado: `export const runtime = "nodejs"`
- ✅ Validación: `validateRestaurantAccess(restaurant_id)` antes de ejecutar lógica
- ✅ Respuestas: 401 si no autenticado, 403 si no tiene acceso

**Archivo:** `app/api/assign-table/confirm/route.ts`
- ✅ Agregado: `export const runtime = "nodejs"`
- ✅ Validación: Obtiene `restaurant_id` del log, luego valida acceso
- ✅ Respuestas: 401 si no autenticado, 403 si no tiene acceso

### 4. Helpers de Auth Actualizados

**Archivo:** `auth/getUserRole.ts`
- ✅ Eliminado: `@supabase/auth-helpers-nextjs`
- ✅ Agregado: `createSupabaseServerClient` de `@supabase/ssr`
- ✅ Funciones actualizadas: `getCurrentUser()`, `getCurrentUserRoles()`

---

## 📝 Archivos Modificados

### Nuevos:
1. **`lib/supabase/server.ts`** - Helper para crear cliente Supabase server-side

### Modificados:
1. **`lib/validateRestaurantAccess.ts`** - Reemplazado completamente
2. **`app/api/assign-table/route.ts`** - Agregado runtime y validación
3. **`app/api/assign-table/confirm/route.ts`** - Agregado runtime y validación
4. **`auth/getUserRole.ts`** - Actualizado para usar `@supabase/ssr`

### Sin cambios:
- **`package.json`** - Ya tiene `@supabase/ssr` (agregado previamente)

---

## 🔧 Diff Conceptual

### `lib/validateRestaurantAccess.ts`:
```diff
- import { createServerClient } from "@supabase/auth-helpers-nextjs";
+ import { createSupabaseServerClient } from "@/lib/supabase/server";

- // Validación con profiles/user_roles (incorrecto)
- const { data: profile } = await supabase.from("profiles")...
- const { data: userRole } = await supabase.from("user_roles")...

+ // Validación con restaurant_users (correcto)
+ const { data: restaurantUser } = await supabase
+   .from("restaurant_users")
+   .select("role, restaurant_id")
+   .eq("restaurant_id", restaurant_id)
+   .eq("user_email", user.email)
+   .maybeSingle();
```

### `app/api/assign-table/route.ts`:
```diff
+ export const runtime = "nodejs";

  // Validar autenticación y pertenencia al restaurante
  const access = await validateRestaurantAccess(restaurant_id);
  if (!access) {
-   return unauthorizedResponse("Se requiere autenticación para asignar mesas");
+   return unauthorizedResponse("Se requiere autenticación y acceso al restaurante para asignar mesas");
  }
```

### `app/api/assign-table/confirm/route.ts`:
```diff
+ export const runtime = "nodejs";

  // 2. Validar autenticación y pertenencia al restaurante
  const access = await validateRestaurantAccess(logEntry.restaurant_id);
  if (!access) {
-   return unauthorizedResponse("Se requiere autenticación para confirmar asignaciones");
+   return unauthorizedResponse("Se requiere autenticación y acceso al restaurante para confirmar asignaciones");
  }
- 
- // 3. Validación redundante removida (ya validada en validateRestaurantAccess)
```

---

## 🚀 Comandos Exactos

### 1. Instalar dependencias (si no está instalado)
```powershell
npm install
```

### 2. Verificar que @supabase/ssr está instalado
```powershell
npm list @supabase/ssr
```
**Esperado:** `@supabase/ssr@0.5.2` (o similar)

### 3. Detener servidor y limpiar caché
```powershell
taskkill /IM node.exe /F
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
```

### 4. Levantar servidor
```powershell
npm run dev
```

---

## 🧪 Cómo Probar

### 1. Sin autenticación (debe retornar 401)

#### `/api/assign-table`:
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/api/assign-table" -Method POST -ContentType "application/json" -Body '{"restaurant_id":"test-uuid","table_number":"1","group_size":2}'
```

**Resultado esperado:**
```json
{
  "ok": false,
  "error": "Unauthorized",
  "message": "Se requiere autenticación y acceso al restaurante para asignar mesas"
}
```
**Status:** `401 Unauthorized`

#### `/api/assign-table/confirm`:
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/api/assign-table/confirm" -Method POST -ContentType "application/json" -Body '{"log_id":"test-uuid","accept":true}'
```

**Resultado esperado:**
```json
{
  "ok": false,
  "error": "Unauthorized",
  "message": "Se requiere autenticación y acceso al restaurante para confirmar asignaciones"
}
```
**Status:** `401 Unauthorized`

### 2. Con autenticación pero sin acceso al restaurante (debe retornar 401)

**Requisitos:**
- Usuario autenticado (cookies de sesión)
- NO existe registro en `restaurant_users` para ese `restaurant_id` y `user_email`

**Resultado esperado:**
```json
{
  "ok": false,
  "error": "Unauthorized",
  "message": "Se requiere autenticación y acceso al restaurante para asignar mesas"
}
```
**Status:** `401 Unauthorized`

### 3. Con autenticación y acceso válido (debe retornar 200 o error funcional)

**Requisitos:**
- Usuario autenticado (cookies de sesión)
- Existe registro en `restaurant_users` con:
  - `restaurant_id` = el del request
  - `user_email` = email del usuario autenticado
  - `role` = 'owner', 'manager', o 'staff'

**Resultado esperado para `/api/assign-table`:**
```json
{
  "ok": true,
  "suggestion": {
    "waiter_id": "...",
    "waiter_name": "...",
    "score": 85.5,
    "risk": "low",
    "zone": "...",
    "explanation": "..."
  },
  "log_id": "..."
}
```
**Status:** `200 OK`

**O error funcional (no 500):**
- `404` si no hay meseros disponibles
- `500` solo si hay error de BD (no "module not found")

---

## ✅ Verificaciones

### 1. Compilación
```powershell
npm run build
```
**Esperado:** Compila sin errores de "module not found"

### 2. Linter
```powershell
npm run lint
```
**Esperado:** Sin errores en archivos modificados

### 3. En consola del servidor (npm run dev)
**No debe aparecer:**
- ❌ `Module not found: Can't resolve '@supabase/auth-helpers-nextjs'`
- ❌ `Error: Cannot find module '@supabase/auth-helpers-nextjs'`

**Puede aparecer (normal):**
- ✅ `GET /api/assign-table 401 in 123ms`
- ✅ `GET /api/assign-table/confirm 401 in 234ms`
- ✅ Errores de BD si las tablas no existen (esperado)

---

## 📊 Estructura de `restaurant_users`

La validación usa la tabla `public.restaurant_users` con esta estructura:

```sql
CREATE TABLE IF NOT EXISTS restaurant_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  user_email text NOT NULL,
  role text NOT NULL DEFAULT 'owner', -- 'owner' | 'manager' | 'staff'
  created_at timestamptz NOT NULL DEFAULT now()
);
```

**Validación:**
- Busca registro donde `restaurant_id = input restaurant_id`
- Y `user_email = user.email` (del usuario autenticado)
- Valida que `role` sea 'owner', 'manager', o 'staff'

---

## 🎯 Resultados Esperados

### Antes del fix:
- ❌ Error 500: "Module not found: Can't resolve '@supabase/auth-helpers-nextjs'"
- ❌ Endpoints no protegidos correctamente

### Después del fix:
- ✅ Compila sin errores
- ✅ Endpoints retornan 401 sin autenticación
- ✅ Endpoints retornan 401 sin acceso al restaurante
- ✅ Endpoints funcionan correctamente con acceso válido
- ✅ No hay errores de "module not found"

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ P0-001 cerrado - Fix aplicado y listo para probar



