# Confirmación: Sesión en Endpoints Protegidos

## ✅ Verificación Completa

### Estado: **TODO CORRECTO - No se requieren cambios**

Todos los endpoints y helpers ya usan el mismo método correcto para leer la sesión desde cookies.

---

## 📊 Comparación de Implementaciones

### 1. `/api/_debug/whoami` (Referencia):
```typescript
const supabase = await createSupabaseServerClient();
const { data: { user } } = await supabase.auth.getUser();
```

### 2. `validateRestaurantAccess` (Usado por assign-table):
```typescript
const supabase = await createSupabaseServerClient();
const { data: { user } } = await supabase.auth.getUser();
```

### 3. `getCurrentUser` (Usado por protectRouteAny):
```typescript
const supabase = await createSupabaseServerClient();
const { data: { user } } = await supabase.auth.getUser();
```

**Conclusión:** ✅ **Todos usan exactamente el mismo método**

---

## 🔧 Helper Unificado

**Archivo:** `lib/supabase/server.ts`

```typescript
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          // Manejo de cookies
        },
      },
    }
  );
}
```

**Características:**
- ✅ Usa `@supabase/ssr` (recomendado)
- ✅ Lee cookies con `cookies()` de `next/headers`
- ✅ Compatible con Next.js 15 (async cookies)
- ✅ NO usa `@supabase/auth-helpers-nextjs` (deprecated)

---

## 📝 Endpoints Verificados

### `/api/assign-table`:
- ✅ Runtime: `nodejs`
- ✅ Usa: `validateRestaurantAccess()` → `createSupabaseServerClient()`
- ✅ Mismo método que `/api/_debug/whoami`

### `/api/assign-table/confirm`:
- ✅ Runtime: `nodejs`
- ✅ Usa: `validateRestaurantAccess()` → `createSupabaseServerClient()`
- ✅ Mismo método que `/api/_debug/whoami`

### `/api/_debug/whoami`:
- ✅ Runtime: `nodejs`
- ✅ Usa: `createSupabaseServerClient()` directamente
- ✅ Método de referencia

---

## 🧪 Cómo Probar

### Paso 1: Verificar sesión con whoami

1. **Hacer login:**
   ```
   http://localhost:3000/login
   ```
   - Ingresar email y password
   - Click "Iniciar sesión"
   - Verificar redirección a `/admin`

2. **Verificar sesión en servidor:**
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

   **Si `hasSession: false`:**
   - ❌ Las cookies no se están creando o leyendo correctamente
   - Verificar cookies en DevTools → Application → Cookies
   - Verificar logs en consola del servidor

### Paso 2: Probar endpoint protegido

#### Opción A: Desde DevTools Console (recomendado):
```javascript
// En DevTools Console del navegador (con sesión activa):
fetch('/api/assign-table', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include', // IMPORTANTE: incluir cookies
  body: JSON.stringify({
    restaurant_id: 'restaurant-uuid-aqui',
    table_number: '1',
    group_size: 2
  })
})
.then(r => r.json())
.then(console.log)
.catch(console.error)
```

**Resultado esperado:**
- Si tiene acceso en `restaurant_users`: `200 OK` o error funcional (no 401)
- Si NO tiene acceso: `401 Unauthorized` (no 500)

#### Opción B: PowerShell (requiere cookies manuales):
```powershell
# Nota: Invoke-WebRequest NO envía cookies automáticamente
# Usar DevTools Console o curl con cookies del navegador
```

---

## 🔍 Diagnóstico

### Escenario 1: `/api/_debug/whoami` retorna `hasSession: false`

**Causa:** Las cookies no se están creando o leyendo correctamente.

**Verificaciones:**
1. Ver cookies en DevTools → Application → Cookies
2. Buscar: `sb-<project-ref>-auth-token`
3. Verificar que existen y tienen valores
4. Verificar dominio: debe ser `localhost` o el dominio correcto

**Solución:** Revisar flujo de login y creación de cookies.

### Escenario 2: `/api/_debug/whoami` retorna `hasSession: true` pero `/api/assign-table` retorna 401

**Causa:** El usuario no tiene registro en `restaurant_users` o el `restaurant_id` no coincide.

**Verificaciones:**
```sql
-- Verificar registro en restaurant_users
SELECT * FROM restaurant_users 
WHERE user_email = 'email-del-usuario@example.com' 
AND restaurant_id = 'restaurant-id-del-request';
```

**Solución:** Crear registro en `restaurant_users`:
```sql
INSERT INTO restaurant_users (restaurant_id, user_email, role)
VALUES ('restaurant-uuid', 'usuario@email.com', 'owner');
```

### Escenario 3: Logs muestran `hasUser: true` pero aún retorna 401

**Causa:** Error en consulta a `restaurant_users` o validación de rol.

**Verificaciones:**
1. Ver logs en consola del servidor: `[DEBUG assign-table] Auth check:`
2. Verificar que `email` coincide exactamente (mayúsculas/minúsculas)
3. Verificar que `restaurant_id` es válido

---

## ✅ Checklist de Verificación

- [x] `/api/_debug/whoami` usa `createSupabaseServerClient()`
- [x] `validateRestaurantAccess` usa `createSupabaseServerClient()`
- [x] `getCurrentUser` usa `createSupabaseServerClient()`
- [x] Todos usan `@supabase/ssr` (no `@supabase/auth-helpers-nextjs`)
- [x] Todos tienen `runtime = "nodejs"`
- [x] Todos leen cookies con `cookies()` de `next/headers`

---

## 📋 Cambios Realizados

**Ninguno necesario.** Todo ya está correctamente implementado usando el mismo método.

**Estado anterior:**
- ✅ Ya usaba `createSupabaseServerClient` de `lib/supabase/server.ts`
- ✅ Ya usaba `@supabase/ssr`
- ✅ Ya tenía `runtime = "nodejs"`

**Estado actual:**
- ✅ Sin cambios - Todo correcto

---

## 🧪 Instrucciones de Prueba Finales

### 1. Verificar sesión:
```
http://localhost:3000/api/_debug/whoami
```
**Debe mostrar:** `userId` no-null

### 2. Probar endpoint protegido:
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

**Resultado esperado:**
- Si tiene acceso: `200 OK` o error funcional (no 401)
- Si no tiene acceso: `401 Unauthorized` (no 500)

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ Verificación completa - No se requieren cambios



