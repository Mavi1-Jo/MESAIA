# Verificación: Sesión en Endpoints Protegidos

## 📋 Estado Actual

### ✅ Todos usan el mismo método:

1. **`/api/_debug/whoami`** → `createSupabaseServerClient()` de `lib/supabase/server.ts`
2. **`validateRestaurantAccess`** → `createSupabaseServerClient()` de `lib/supabase/server.ts`
3. **`getCurrentUser`** → `createSupabaseServerClient()` de `lib/supabase/server.ts`
4. **`/api/assign-table`** → Usa `validateRestaurantAccess()` → `createSupabaseServerClient()`
5. **`/api/assign-table/confirm`** → Usa `validateRestaurantAccess()` → `createSupabaseServerClient()`

### ✅ Todos usan `@supabase/ssr`:
- `lib/supabase/server.ts` usa `createServerClient` de `@supabase/ssr`
- NO usan `@supabase/auth-helpers-nextjs` (deprecated)

### ✅ Runtime correcto:
- `/api/assign-table/route.ts` → `export const runtime = "nodejs"`
- `/api/assign-table/confirm/route.ts` → `export const runtime = "nodejs"`
- `/api/_debug/whoami/route.ts` → `export const runtime = "nodejs"`

---

## 🔍 Flujo de Autenticación

### 1. Login (Cliente):
```
Usuario → /login → supabase.auth.signInWithPassword() → Cookies creadas
```

### 2. Lectura de Sesión (Servidor):
```
Request → cookies() de next/headers → createSupabaseServerClient() → supabase.auth.getUser()
```

### 3. Validación:
```
validateRestaurantAccess() → getUser() → Consulta restaurant_users → Retorna acceso o null
```

---

## ✅ Conclusión

**No se requieren cambios.** Todos los endpoints ya usan el mismo método correcto:
- `createSupabaseServerClient()` de `lib/supabase/server.ts`
- `@supabase/ssr` (no `@supabase/auth-helpers-nextjs`)
- Runtime `nodejs` explícito
- Lectura de cookies con `cookies()` de `next/headers`

---

## 🧪 Cómo Probar

### Paso 1: Verificar sesión con whoami

1. **Hacer login:**
   ```
   http://localhost:3000/login
   ```

2. **Verificar sesión:**
   ```
   http://localhost:3000/api/_debug/whoami
   ```

   **Resultado esperado:**
   ```json
   {
     "ok": true,
     "hasSession": true,
     "userId": "uuid-del-usuario",
     "email": "usuario@example.com"
   }
   ```

### Paso 2: Probar endpoint protegido

#### Opción A: Desde el navegador (con cookies automáticas):
```javascript
// En DevTools Console:
fetch('/api/assign-table', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify({
    restaurant_id: 'restaurant-uuid',
    table_number: '1',
    group_size: 2
  })
}).then(r => r.json()).then(console.log)
```

#### Opción B: PowerShell (requiere cookies manuales):
```powershell
# Primero obtener cookies del navegador después de login
# Luego usar en Invoke-WebRequest con -WebSession
```

**Resultado esperado:**
- Si tiene acceso: `200 OK` o error funcional (no 401)
- Si no tiene acceso: `401 Unauthorized` (no 500)

---

## ⚠️ Nota Importante

Si `/api/_debug/whoami` muestra `hasSession: true` pero `/api/assign-table` aún retorna 401:

**Posibles causas:**
1. El usuario no tiene registro en `restaurant_users`
2. El `restaurant_id` del request no coincide con el del usuario
3. El `user_email` no coincide exactamente (mayúsculas/minúsculas)

**Solución:**
```sql
-- Verificar registro en restaurant_users
SELECT * FROM restaurant_users 
WHERE user_email = 'email-del-usuario@example.com' 
AND restaurant_id = 'restaurant-id-del-request';
```

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ Verificación completa - Todos usan el mismo método correcto



