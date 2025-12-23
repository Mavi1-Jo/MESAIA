# Auditoría: Login/Auth UI en el Repositorio

## 📋 Resumen Ejecutivo

**Resultado:** ❌ **NO existe página de login implementada en el código**

**Estado:**
- ✅ Documentación existe (describe cómo crear `/login/page.tsx`)
- ❌ Archivo `app/login/page.tsx` NO existe
- ❌ Componentes de login NO existen
- ⚠️ Referencias a `/login` existen pero están comentadas o en documentación

---

## 1. Rutas/Páginas de Auth

### ❌ No encontradas:
- `app/login/page.tsx` - **NO existe**
- `app/signin/page.tsx` - **NO existe**
- `app/auth/page.tsx` - **NO existe**
- `app/iniciar/page.tsx` - **NO existe**
- `app/sesion/page.tsx` - **NO existe**

### ⚠️ Referencias encontradas:

**1. `app/notificaciones/middleware.js` (línea 32):**
```javascript
// Ejemplo comentado (no activo):
return NextResponse.redirect(new URL('/login', request.url));
```
**Estado:** Comentado, no activo

**2. Documentación (`docs/lanzamiento/22_lanzamiento_y_operacion.txt`):**
- Líneas 11804-11933: Describe cómo crear `/login/page.tsx`
- Líneas 12670-12707: Describe cómo crear `/logout/route.ts`
**Estado:** Solo documentación, no implementado

---

## 2. Componentes de Auth

### ❌ No encontrados:
- `components/Login.tsx` - **NO existe**
- `components/Auth.tsx` - **NO existe**
- `components/SignIn.tsx` - **NO existe**
- `components/SignUp.tsx` - **NO existe**

### Componentes existentes en `components/`:
- `Cart.tsx`
- `MesaIAClientShell.tsx`
- `OrderCard.tsx`
- `ProductList.tsx`

**Conclusión:** No hay componentes de autenticación.

---

## 3. Uso de Supabase Auth en Cliente

### ✅ Cliente Supabase encontrado:

**Archivo:** `lib/supabaseClient.ts`
```typescript
import { createClient } from '@supabase/supabase-js';
export const supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
```
**Estado:** Existe pero NO usa `createBrowserClient` de `@supabase/ssr`

### ❌ No encontrado:
- `createClientComponentClient` - **NO usado**
- `createBrowserClient` - **NO usado** (solo en documentación)
- `supabase.auth.signInWithPassword` - **NO usado en código**
- `supabase.auth.signUp` - **NO usado en código**
- `supabase.auth.signOut` - **NO usado en código**

### ⚠️ Referencias en documentación:
- `docs/lanzamiento/22_lanzamiento_y_operacion.txt` (líneas 11843-11866):
  - Describe `supabase.auth.signInWithPassword()`
  - Describe `supabase.auth.signUp()`
  - Describe `supabaseBrowser()` helper
**Estado:** Solo documentación, no implementado

---

## 4. Layouts y Navegación

### Layout principal:

**Archivo:** `app/layout.tsx`
```typescript
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
```

**Estado:**
- ✅ Layout básico existe
- ❌ NO tiene navegación
- ❌ NO tiene links a login
- ❌ NO tiene header/footer

**Recomendación:** Agregar link a login en el layout principal o en un header compartido.

---

## 📊 Rutas Encontradas (URLs Finales)

### Rutas de Admin (existen):
- `/admin/alerts` - `app/admin/alerts/page.tsx`
- `/admin/assignments` - `app/admin/assignments/page.tsx`
- `/admin/audit` - `app/admin/audit/page.tsx`
- `/admin/menu-ia` - `app/admin/menu-ia/page.jsx`
- `/admin/mfa` - `app/admin/mfa/page.tsx`
- `/admin/roles` - `app/admin/roles/page.tsx`

### Rutas de API Auth (existen):
- `/api/auth/roles` - `app/api/auth/roles/route.ts`
- `/api/auth/mfa/setup` - `app/api/auth/mfa/setup/route.ts`
- `/api/auth/mfa/verify` - `app/api/auth/mfa/verify/route.ts`
- `/api/auth/mfa/disable` - `app/api/auth/mfa/disable/route.ts`

### Rutas de Login (NO existen):
- `/login` - **NO existe**
- `/logout` - **NO existe**
- `/signin` - **NO existe**
- `/signup` - **NO existe**

---

## 🎯 Recomendación: Mejor Ruta para Login

### Opción 1: `/login` (Recomendada)

**Razón:**
- ✅ Estándar y simple
- ✅ Ya referenciada en documentación
- ✅ Ya referenciada en middleware (aunque comentado)
- ✅ Consistente con convenciones Next.js

**Path sugerido:** `app/login/page.tsx`

**Implementación sugerida:**
- Usar `createBrowserClient` de `@supabase/ssr` (no `@supabase/auth-helpers-nextjs`)
- Formulario simple con email/password
- Redirigir a `/admin` después de login exitoso
- Manejar errores de autenticación

### Opción 2: `/auth/login` (Alternativa)

**Razón:**
- ✅ Permite agregar `/auth/signup` después
- ✅ Más organizado si hay múltiples flujos de auth

**Path sugerido:** `app/auth/login/page.tsx`

---

## 📝 Archivos y Líneas Relevantes

### Referencias a `/login`:

1. **`app/notificaciones/middleware.js` (línea 32):**
   - Referencia: `return NextResponse.redirect(new URL('/login', request.url));`
   - Estado: Comentado, no activo

2. **`docs/lanzamiento/22_lanzamiento_y_operacion.txt` (líneas 11804-11933):**
   - Describe implementación completa de `/login/page.tsx`
   - Estado: Solo documentación

### Cliente Supabase:

1. **`lib/supabaseClient.ts` (líneas 1-13):**
   - Usa `createClient` de `@supabase/supabase-js`
   - NO usa `createBrowserClient` de `@supabase/ssr`
   - Estado: Existe pero necesita actualización

### Helpers de Auth:

1. **`auth/getUserRole.ts` (líneas 57-72):**
   - `getCurrentUser()` - Lee sesión server-side
   - Usa `createSupabaseServerClient` (correcto)

2. **`auth/protectRoute.ts` (líneas 22-66):**
   - `protectRoute()` - Protege rutas API
   - Usa `getCurrentUser()` internamente

---

## 🔧 Dónde Agregar Link a Login

### Opción 1: Layout Principal (`app/layout.tsx`)

**Agregar header simple:**
```tsx
<header>
  <Link href="/login">Iniciar Sesión</Link>
</header>
```

### Opción 2: Layout de Admin (`app/admin/layout.tsx`)

**Si existe, agregar:**
```tsx
<nav>
  <Link href="/login">Login</Link>
</nav>
```

### Opción 3: Página Principal (`app/page.tsx`)

**Agregar botón/link:**
```tsx
<Link href="/login">Acceder al Panel</Link>
```

**Recomendación:** Agregar en `app/layout.tsx` para que esté disponible en todas las páginas.

---

## ✅ Conclusión

### Estado Actual:
- ❌ **NO existe página de login implementada**
- ❌ **NO existen componentes de auth**
- ⚠️ **Solo existe documentación** sobre cómo implementarlo
- ✅ **Existen helpers de auth server-side** (`getCurrentUser`, `protectRoute`)
- ✅ **Existe cliente Supabase** pero necesita actualización a `@supabase/ssr`

### Acción Requerida:
1. Crear `app/login/page.tsx` usando `@supabase/ssr`
2. Actualizar `lib/supabaseClient.ts` para usar `createBrowserClient` de `@supabase/ssr`
3. Agregar link a login en `app/layout.tsx` o página principal

### Mejor Ruta Recomendada:
**`/login`** → `app/login/page.tsx`

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ Auditoría completa - No existe login UI implementado



