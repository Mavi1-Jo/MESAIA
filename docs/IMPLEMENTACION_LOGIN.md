# Implementación: Pantalla de Login Funcional

## 📋 Archivos Creados/Modificados

### Nuevos:
1. **`lib/supabase/client.ts`** - Helper para crear cliente Supabase en client components
2. **`app/login/page.tsx`** - Página de login con formulario
3. **`app/signup/page.tsx`** - Página de registro (opcional)
4. **`components/LogoutButton.tsx`** - Componente reutilizable para cerrar sesión

### Modificados:
1. **`app/page.tsx`** - Agregado botón "Login" en la home

---

## 📝 Código Completo por Archivo

### 1. `lib/supabase/client.ts`
```typescript
"use client";
import { createBrowserClient } from "@supabase/ssr";

export function createSupabaseClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export function supabaseClient() {
  return createSupabaseClient();
}
```

### 2. `app/login/page.tsx`
- Formulario con email y password
- Manejo de errores visible
- Redirige a `/admin` después de login exitoso
- Link a `/signup`

### 3. `app/signup/page.tsx`
- Formulario de registro
- Maneja confirmación de email si es requerida
- Link a `/login`

### 4. `components/LogoutButton.tsx`
- Botón reutilizable para cerrar sesión
- Usa `supabase.auth.signOut()`
- Redirige a `/login`

### 5. `app/page.tsx`
- Agregado botón "Login" en la esquina superior derecha

---

## 🚀 Instrucciones para Probar

### Paso 1: Verificar Dependencias

```powershell
npm list @supabase/supabase-js @supabase/ssr
```

**Esperado:**
- `@supabase/supabase-js@^2.87.1`
- `@supabase/ssr@^0.5.2`

Si faltan, instalar:
```powershell
npm install
```

### Paso 2: Verificar Variables de Entorno

Asegúrate de tener en `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=tu-url-de-supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
```

### Paso 3: Reiniciar Servidor

```powershell
# Detener servidor
taskkill /IM node.exe /F

# Borrar caché
if (Test-Path .next) { Remove-Item -Recurse -Force .next }

# Levantar servidor
npm run dev
```

### Paso 4: Probar Login

#### 4.1. Acceder a la página de login:
```
http://localhost:3000/login
```

#### 4.2. Crear cuenta (si no tienes usuario):
```
http://localhost:3000/signup
```

**O desde login:** Click en "Crear cuenta"

#### 4.3. Iniciar sesión:
1. Ingresar email y password
2. Click en "Iniciar sesión"
3. Debe redirigir a `/admin` (o `/` si no existe)

#### 4.4. Verificar que la sesión funciona:
```
http://localhost:3000/api/_debug/whoami
```

**Resultado esperado:**
```json
{
  "ok": true,
  "hasSession": true,
  "userId": "uuid-del-usuario",
  "email": "usuario@example.com",
  "authError": null
}
```

#### 4.5. Probar endpoint protegido:
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/api/assign-table" -Method POST -ContentType "application/json" -Body '{"restaurant_id":"test-uuid","table_number":"1","group_size":2}'
```

**Resultado esperado:**
- Si el usuario tiene acceso al restaurante: `200 OK` o error funcional (no 401)
- Si no tiene acceso: `401 Unauthorized` (no 500)

#### 4.6. Probar logout:
- Agregar `<LogoutButton />` en cualquier página
- O crear endpoint `/api/logout` si prefieres

---

## ✅ Verificaciones

### 1. Cookies en el navegador:
1. Abrir DevTools → Application → Cookies
2. Buscar cookies de Supabase:
   - `sb-<project-ref>-auth-token`
   - `sb-<project-ref>-auth-token.0` (si está fragmentado)
3. Verificar que existen después de login

### 2. Redirección:
- Login exitoso → `/admin` (o `/` si no existe)
- Logout → `/login`

### 3. Errores:
- Email inválido → Mensaje de error visible
- Password incorrecto → Mensaje de error visible
- Usuario no existe → Mensaje de error visible

---

## 🧪 Casos de Prueba

### Caso 1: Login exitoso
1. Ir a `/login`
2. Ingresar email y password válidos
3. Click "Iniciar sesión"
4. **Esperado:** Redirige a `/admin` y cookies se crean

### Caso 2: Login con credenciales incorrectas
1. Ir a `/login`
2. Ingresar email o password incorrectos
3. Click "Iniciar sesión"
4. **Esperado:** Mensaje de error visible, no redirige

### Caso 3: Crear cuenta nueva
1. Ir a `/signup`
2. Ingresar email y password (mínimo 6 caracteres)
3. Click "Crear cuenta"
4. **Esperado:** 
   - Si requiere confirmación: Mensaje indicando revisar email
   - Si no requiere: Redirige a `/admin`

### Caso 4: Verificar sesión después de login
1. Hacer login exitoso
2. Ir a `/api/_debug/whoami`
3. **Esperado:** `hasSession: true` con `userId` y `email`

### Caso 5: Endpoint protegido después de login
1. Hacer login exitoso
2. Llamar a `/api/assign-table` (con cookies de sesión)
3. **Esperado:** 
   - Si tiene acceso: `200 OK` o error funcional
   - Si no tiene acceso: `401 Unauthorized` (no 500)

---

## 🔧 Uso del Componente LogoutButton

### En cualquier página:
```tsx
import LogoutButton from "@/components/LogoutButton";

export default function MyPage() {
  return (
    <div>
      <LogoutButton />
    </div>
  );
}
```

### Con estilos personalizados:
```tsx
<LogoutButton className="mi-clase-personalizada">
  Salir
</LogoutButton>
```

---

## 📊 Flujo Completo

1. **Usuario accede a `/login`**
2. **Ingresa email y password**
3. **Click "Iniciar sesión"**
4. **Supabase crea sesión y cookies**
5. **Redirige a `/admin`**
6. **Endpoints protegidos ahora pueden leer la sesión**
7. **`validateRestaurantAccess` puede obtener `user.email`**
8. **Valida en `restaurant_users` y permite acceso**

---

## ⚠️ Notas Importantes

1. **Confirmación de email:**
   - Si Supabase requiere confirmación de email, el usuario debe confirmar antes de poder hacer login
   - Configurar en Supabase Dashboard → Authentication → Email Templates

2. **Crear registro en `restaurant_users`:**
   - Después de crear cuenta, crear registro en `restaurant_users`:
   ```sql
   INSERT INTO restaurant_users (restaurant_id, user_email, role)
   VALUES ('restaurant-uuid', 'usuario@email.com', 'owner');
   ```

3. **Variables de entorno:**
   - `NEXT_PUBLIC_SUPABASE_URL` - URL de tu proyecto Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Anon key (pública, segura para cliente)

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ Login implementado - Listo para probar



