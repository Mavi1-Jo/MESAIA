# Fase 3 - Paso 15: Sistema de Roles, Permisos, Autorización y MFA

## ✅ Implementación Completada

Este documento describe la implementación completa del sistema de roles, permisos, autorización avanzada y MFA opcional para MESA IA.

## 📁 Archivos Creados

### Archivos de Autenticación Base

1. **`auth/getUserRole.ts`**
   - `getUserRole(userId)`: Obtiene roles de un usuario desde `users_roles`
   - `getCurrentUserRoles()`: Obtiene roles del usuario autenticado actual
   - `getCurrentUser()`: Obtiene el usuario autenticado actual

2. **`auth/checkPermission.ts`**
   - `checkPermission(userId, permissionCode)`: Verifica si un usuario tiene un permiso
   - `checkCurrentUserPermission(permissionCode)`: Verifica permiso del usuario actual
   - `checkAnyPermission(userId, permissionCodes)`: Verifica si tiene alguno de los permisos
   - `checkAllPermissions(userId, permissionCodes)`: Verifica si tiene todos los permisos

3. **`auth/protectRoute.ts`**
   - `protectRoute(req, requiredPermission, handler)`: Middleware para proteger rutas API
   - `protectRouteAny(req, requiredPermissions, handler)`: Requiere cualquiera de los permisos
   - `protectRouteAll(req, requiredPermissions, handler)`: Requiere todos los permisos

### Archivos de MFA

4. **`auth/mfa/setupMFA.ts`**
   - `setupMFA(userId, userEmail)`: Genera secreto TOTP y QR code
   - `enableMFA(userId, verified)`: Habilita MFA después de verificación
   - `disableMFA(userId)`: Deshabilita MFA
   - `getMFAStatus(userId)`: Obtiene estado de MFA

5. **`auth/mfa/verifyMFA.ts`**
   - `verifyMFA(userId, token)`: Verifica código TOTP de 6 dígitos
   - `isMFAEnabled(userId)`: Verifica si MFA está habilitado
   - `requiresMFA(roleCodes)`: Verifica si un rol requiere MFA obligatorio
   - `shouldRequireMFA(userId)`: Verifica si el usuario debe tener MFA según su rol

### Rutas API

6. **`app/api/auth/mfa/setup/route.ts`**
   - `POST /api/auth/mfa/setup`: Genera QR code para configurar MFA
   - `GET /api/auth/mfa/status`: Obtiene estado de MFA del usuario

7. **`app/api/auth/mfa/verify/route.ts`**
   - `POST /api/auth/mfa/verify`: Verifica código TOTP y habilita MFA

8. **`app/api/auth/mfa/disable/route.ts`**
   - `POST /api/auth/mfa/disable`: Deshabilita MFA

9. **`app/api/auth/roles/route.ts`**
   - `GET /api/auth/roles`: Obtiene roles y permisos del usuario actual

### Páginas UI

10. **`app/admin/roles/page.tsx`**
    - Muestra roles y permisos del usuario actual
    - Interfaz visual con información detallada

11. **`app/admin/mfa/page.tsx`**
    - Configuración de MFA
    - Escaneo de QR code
    - Verificación de código TOTP
    - Habilitar/deshabilitar MFA

### Ejemplo de Protección

12. **`app/api/admin/generar-menu-ia-protected/route.js`**
    - Ejemplo de cómo proteger una ruta API con `protectRoute`
    - Requiere permiso: `manage_menu`

### Scripts SQL

13. **`docs/sql/fase3_step15_users_mfa.sql`**
    - Script para crear tabla `users_mfa`
    - Incluye RLS (Row Level Security)
    - Políticas de seguridad

## 🔐 Permisos Requeridos

El sistema espera los siguientes permisos en la base de datos:

- `view_admin_panel`: Acceso al panel de administración
- `manage_menu`: Gestión del menú
- `access_kitchen`: Acceso a cocina
- `process_payments`: Procesar pagos
- `view_kpi`: Ver KPIs y analíticas
- `manage_security`: Gestión de seguridad (MFA, etc.) - opcional

## 📋 Pasos Manuales Pendientes

### 1. Ejecutar Script SQL para MFA

Ejecuta en Supabase SQL Editor:

```sql
-- Ver archivo: docs/sql/fase3_step15_users_mfa.sql
```

Este script crea la tabla `users_mfa` con RLS habilitado.

### 2. Verificar Estructura de Tablas

Asegúrate de que existan las siguientes tablas:

- `roles`: Tabla de roles (owner, admin, manager, staff, etc.)
- `permissions`: Tabla de permisos
- `role_permissions`: Relación roles-permisos
- `users_roles`: Relación usuarios-roles
- `users_mfa`: Tabla para MFA (crear con el script SQL)

### 3. Verificar Permisos en Base de Datos

Asegúrate de que los permisos mencionados arriba estén insertados en la tabla `permissions` y asignados a los roles correspondientes en `role_permissions`.

## 🚀 Cómo Usar

### Proteger una Ruta API

```typescript
import { protectRoute } from '@/auth/protectRoute';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  return protectRoute(req, 'view_admin_panel', async (user) => {
    // Tu lógica aquí
    // user ya está autenticado y tiene el permiso
    return NextResponse.json({ data: '...' });
  });
}
```

### Verificar Permiso en Código

```typescript
import { checkCurrentUserPermission } from '@/auth/checkPermission';

const canManageMenu = await checkCurrentUserPermission('manage_menu');
if (!canManageMenu) {
  // No tiene permiso
}
```

### Obtener Roles del Usuario

```typescript
import { getCurrentUserRoles } from '@/auth/getUserRole';

const roles = await getCurrentUserRoles();
// ['owner', 'admin']
```

## 🔒 Integración con Rutas Existentes

Para proteger rutas existentes, reemplaza el código actual con `protectRoute`:

**Antes:**
```javascript
export async function POST(req) {
  // Lógica sin protección
}
```

**Después:**
```javascript
import { protectRoute } from '@/auth/protectRoute';

export async function POST(req) {
  return protectRoute(req, 'manage_menu', async (user) => {
    // Lógica protegida
  });
}
```

## 📍 Rutas Protegidas Recomendadas

- `/api/admin/*` → `view_admin_panel`
- `/api/admin/generar-menu-ia` → `manage_menu`
- `/api/pagos/*` → `process_payments`
- `/api/kitchen/*` → `access_kitchen`
- `/api/admin/analytics/*` → `view_kpi`

## 🎯 MFA Opcional

### Configuración

1. El usuario accede a `/admin/mfa`
2. Hace clic en "Configurar MFA"
3. Escanea el QR code con Google Authenticator
4. Ingresa el código de 6 dígitos
5. MFA queda habilitado

### MFA Obligatorio

Los roles `owner` y `admin` requieren MFA obligatorio según la función `requiresMFA()` en `auth/mfa/verifyMFA.ts`.

## 📦 Dependencias Instaladas

- `speakeasy`: Generación de secretos TOTP
- `qrcode`: Generación de QR codes
- `@types/speakeasy`: Tipos TypeScript
- `@types/qrcode`: Tipos TypeScript

## ⚠️ Notas Importantes

1. **Permiso `manage_security`**: Si no existe en tu base de datos, las rutas MFA usan `view_admin_panel` temporalmente. Crea el permiso `manage_security` y asígnalo a los roles apropiados.

2. **Tabla `users_mfa`**: Debe crearse ejecutando el script SQL antes de usar MFA.

3. **RLS en Supabase**: Asegúrate de que RLS esté habilitado en todas las tablas relacionadas con roles y permisos.

4. **Autenticación**: El sistema asume que el usuario está autenticado mediante Supabase Auth. Las funciones obtienen el usuario desde las cookies de sesión.

## ✅ Checklist de Implementación

- [x] Archivos de autenticación creados
- [x] Funciones MFA implementadas
- [x] Rutas API creadas
- [x] Páginas UI creadas
- [x] Dependencias instaladas
- [x] Ejemplo de protección de ruta
- [x] Script SQL para tabla MFA
- [ ] Ejecutar script SQL en Supabase
- [ ] Verificar permisos en base de datos
- [ ] Integrar protección en rutas existentes
- [ ] Probar flujo completo de MFA

## 🔗 Enlaces Útiles

- Página de Roles: `/admin/roles`
- Página de MFA: `/admin/mfa`
- API de Roles: `/api/auth/roles`
- API de MFA Setup: `/api/auth/mfa/setup`
- API de MFA Verify: `/api/auth/mfa/verify`

