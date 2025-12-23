# Endpoint de Debug: /api/_debug/whoami

## 📋 Descripción

Endpoint temporal para confirmar si el servidor puede ver la sesión del usuario después de hacer login.

## 📁 Archivo

**Path:** `app/api/_debug/whoami/route.ts`

## 🔧 Implementación

### Características:
- ✅ Runtime: `nodejs` (explícito)
- ✅ Usa `createSupabaseServerClient` de `lib/supabase/server.ts`
- ✅ Lee cookies de Next.js con `@supabase/ssr`
- ✅ Obtiene usuario con `supabase.auth.getUser()`
- ✅ NO expone tokens ni secretos

### Respuesta JSON:

**Si hay sesión:**
```json
{
  "ok": true,
  "hasSession": true,
  "userId": "uuid-del-usuario",
  "email": "usuario@example.com"
}
```

**Si NO hay sesión:**
```json
{
  "ok": true,
  "hasSession": false,
  "userId": null,
  "email": null
}
```

**Si hay error:**
```json
{
  "ok": false,
  "hasSession": false,
  "userId": null,
  "email": null
}
```

---

## 🧪 Instrucciones de Prueba

### Paso 1: Iniciar sesión

1. Abrir navegador en:
   ```
   http://localhost:3000/login
   ```

2. Ingresar email y password válidos

3. Click en "Iniciar sesión"

4. Verificar que redirige a `/admin` (o `/`)

### Paso 2: Verificar sesión en el servidor

1. Abrir en el navegador (con la sesión activa):
   ```
   http://localhost:3000/api/_debug/whoami
   ```

2. **Resultado esperado si la sesión funciona:**
   ```json
   {
     "ok": true,
     "hasSession": true,
     "userId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
     "email": "usuario@example.com"
   }
   ```

3. **Resultado si NO hay sesión:**
   ```json
   {
     "ok": true,
     "hasSession": false,
     "userId": null,
     "email": null
   }
   ```

### Paso 3: Verificar cookies en el navegador

1. Abrir DevTools → Application → Cookies
2. Buscar cookies de Supabase:
   - `sb-<project-ref>-auth-token`
   - `sb-<project-ref>-auth-token.0` (si está fragmentado)
3. Verificar que existen y tienen valores

---

## 🔍 Diagnóstico

### Si `hasSession: false` después de login:

**Posibles causas:**
1. Las cookies no se están creando correctamente
2. El servidor no puede leer las cookies
3. Las cookies tienen dominio/path incorrecto
4. El login no se completó correctamente

**Verificaciones:**
- Ver cookies en DevTools → Application → Cookies
- Ver logs en consola del servidor
- Verificar que `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` están correctos

### Si `hasSession: true`:

✅ **La sesión funciona correctamente**
- El servidor puede leer las cookies
- Los endpoints protegidos deberían funcionar
- `validateRestaurantAccess` debería poder obtener `user.email`

---

## 📝 Uso del Helper

El endpoint usa `createSupabaseServerClient` de `lib/supabase/server.ts`:

```typescript
import { createSupabaseServerClient } from "@/lib/supabase/server";

const supabase = await createSupabaseServerClient();
const { data: { user } } = await supabase.auth.getUser();
```

Este helper:
- Usa `@supabase/ssr` (recomendado para Next.js 14/15)
- Lee cookies de Next.js con `cookies()` de `next/headers`
- Maneja cookies correctamente para App Router

---

## 🗑️ Limpieza Post-Diagnóstico

**Después de diagnosticar el problema**, eliminar:

```powershell
Remove-Item "app\api\_debug\whoami\route.ts"
```

O mantenerlo si es útil para debugging futuro.

---

## ✅ Checklist de Verificación

- [ ] Endpoint existe: `app/api/_debug/whoami/route.ts`
- [ ] Runtime: `nodejs` (explícito)
- [ ] Usa `createSupabaseServerClient` de `lib/supabase/server.ts`
- [ ] Respuesta JSON con formato correcto
- [ ] NO expone tokens ni secretos
- [ ] Funciona después de login exitoso

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ Endpoint creado - Listo para probar



