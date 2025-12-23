# Debug: 401 en /api/assign-table

## 📋 Problema

El endpoint `/api/assign-table` devuelve 401 aunque el usuario "cree" estar logueado.

## 🔧 Endpoints de Debug Creados

### 1. `/api/_debug/whoami` (Nuevo)

**Path:** `app/api/_debug/whoami/route.ts`

**Propósito:** Diagnosticar si el servidor puede leer la sesión del usuario.

**Método:** Usa el mismo método que `getCurrentUser` para leer la sesión.

**Respuesta:**
```json
{
  "ok": true,
  "hasSession": true,
  "userId": "uuid-del-usuario",
  "email": "usuario@example.com",
  "authError": null
}
```

O si no hay sesión:
```json
{
  "ok": true,
  "hasSession": false,
  "userId": null,
  "email": null,
  "authError": {
    "message": "...",
    "status": 401
  }
}
```

### 2. `/api/assign-table` (Logs temporales agregados)

**Cambios:** Agregados logs temporales antes de devolver 401 para diagnosticar.

**Logs en consola del servidor:**
```
[DEBUG assign-table] Auth check: {
  hasUser: true/false,
  userId: "uuid" | null,
  email: "email" | null,
  authError: "mensaje" | null
}
```

---

## 🧪 Cómo Probar

### Paso 1: Verificar sesión en el navegador

1. **Abrir navegador con sesión activa** (donde el usuario cree estar logueado)

2. **Acceder a:**
   ```
   http://localhost:3000/api/_debug/whoami
   ```

3. **Interpretar resultado:**

   **Si devuelve `hasSession: true` y `userId`:**
   - ✅ La sesión funciona
   - ✅ El servidor puede leer las cookies
   - ❌ El problema está en `validateRestaurantAccess` o en `restaurant_users`

   **Si devuelve `hasSession: false` y `userId: null`:**
   - ❌ El login no está creando cookies correctamente
   - ❌ O el servidor no puede leer las cookies
   - ❌ O las cookies no se están enviando

### Paso 2: Verificar logs en consola del servidor

1. **Hacer request a `/api/assign-table`** (con sesión activa)

2. **Ver en consola del servidor:**
   ```
   [DEBUG assign-table] Auth check: { ... }
   ```

3. **Interpretar:**
   - Si `hasUser: true` pero aún retorna 401 → Problema en `restaurant_users`
   - Si `hasUser: false` → Problema en lectura de cookies/sesión

### Paso 3: Verificar cookies en el navegador

1. **Abrir DevTools → Application → Cookies**
2. **Buscar cookies de Supabase:**
   - `sb-<project-ref>-auth-token`
   - `sb-<project-ref>-auth-token.0` (si está fragmentado)
   - Otras cookies relacionadas con auth

3. **Verificar:**
   - ✅ Las cookies existen
   - ✅ Las cookies tienen valores (no vacías)
   - ✅ El dominio es correcto (`localhost` o el dominio del proyecto)

---

## 🔍 Diagnósticos Posibles

### Escenario 1: `/api/_debug/whoami` retorna `hasSession: false`

**Causa probable:** El login no está creando cookies o el servidor no las lee.

**Verificaciones:**
1. ¿Las cookies existen en el navegador?
2. ¿El dominio de las cookies es correcto?
3. ¿El servidor está corriendo en el mismo dominio?
4. ¿Hay problemas de CORS o SameSite?

**Solución:** Revisar el flujo de login y cómo se crean las cookies.

### Escenario 2: `/api/_debug/whoami` retorna `hasSession: true` pero `/api/assign-table` retorna 401

**Causa probable:** El usuario no tiene registro en `restaurant_users`.

**Verificaciones:**
1. ¿Existe registro en `restaurant_users`?
   ```sql
   SELECT * FROM restaurant_users 
   WHERE user_email = 'email-del-usuario@example.com' 
   AND restaurant_id = 'restaurant-id-del-request';
   ```

2. ¿El `user_email` coincide exactamente?
   - Verificar mayúsculas/minúsculas
   - Verificar espacios
   - Verificar formato del email

**Solución:** Crear registro en `restaurant_users` o verificar que existe.

### Escenario 3: Logs muestran `hasUser: true` pero `validateRestaurantAccess` retorna `null`

**Causa probable:** Error en la consulta a `restaurant_users` o el usuario no tiene acceso.

**Verificaciones:**
1. Ver logs de error en consola del servidor
2. Verificar que la tabla `restaurant_users` existe
3. Verificar que el `restaurant_id` del request es válido

---

## 📝 Comandos para Probar

### 1. Probar endpoint de debug (en navegador):
```
http://localhost:3000/api/_debug/whoami
```

### 2. Probar endpoint de debug (PowerShell):
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/api/_debug/whoami" -Method GET | Select-Object -ExpandProperty Content
```

### 3. Probar `/api/assign-table` y ver logs:
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/api/assign-table" -Method POST -ContentType "application/json" -Body '{"restaurant_id":"test-uuid","table_number":"1","group_size":2}'
```

**Luego revisar consola del servidor para ver logs de debug.**

---

## 🗑️ Limpieza Post-Diagnóstico

**Después de diagnosticar el problema**, eliminar:

1. **Endpoint de debug:**
   ```powershell
   Remove-Item "app\api\_debug\whoami\route.ts"
   ```

2. **Logs temporales en `/api/assign-table`:**
   - Remover el bloque de código marcado con `// DEBUG TEMPORAL` y `// FIN DEBUG TEMPORAL`

---

## ✅ Checklist de Diagnóstico

- [ ] `/api/_debug/whoami` retorna `hasSession: true` → Sesión funciona
- [ ] `/api/_debug/whoami` retorna `hasSession: false` → Problema en cookies/login
- [ ] Logs en consola muestran `hasUser: true` → Autenticación OK, problema en `restaurant_users`
- [ ] Logs en consola muestran `hasUser: false` → Problema en lectura de cookies
- [ ] Cookies existen en navegador → Login crea cookies
- [ ] Cookies no existen → Problema en flujo de login

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ Endpoints de debug creados - Listo para diagnosticar



