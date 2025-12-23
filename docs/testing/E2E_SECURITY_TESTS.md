# 🧪 Tests E2E de Seguridad con Playwright

**Framework:** Playwright  
**Objetivo:** Automatizar validación de endpoints protegidos sin pruebas manuales

---

## 📋 INSTALACIÓN

### 1. Instalar Playwright (ya completado)
```bash
npm install -D @playwright/test
npx playwright install chromium
```

### 2. Configuración
- ✅ `playwright.config.ts` - Configuración principal
- ✅ `tests/e2e/` - Directorio de tests E2E
- ✅ `tests/e2e/helpers/` - Helpers reutilizables

---

## 🛠️ SCRIPTS NPM

### Ejecutar todos los tests E2E:
```bash
npm run test:e2e
```

### Ejecutar solo tests de seguridad:
```bash
npm run test:e2e:security
```

### Ejecutar con UI interactiva:
```bash
npm run test:e2e:ui
```

---

## 📝 TESTS IMPLEMENTADOS

### `tests/e2e/security.assign-table.spec.ts`

**Etiqueta:** `@security`

**Casos de prueba:**

1. **Sin autenticación → 401**
   - POST `/api/assign-table` sin login
   - Esperado: `401 Unauthorized`

2. **Owner/Manager → 200**
   - Login como owner → POST `/api/assign-table`
   - Login como manager → POST `/api/assign-table`
   - Esperado: `200 OK` con `ok: true`

3. **Staff → 403**
   - Login como staff → POST `/api/assign-table`
   - Esperado: `403 Forbidden` con mensaje "Solo owners y managers"

4. **Confirmar asignación → 200**
   - Login como owner → Crear asignación → Confirmar
   - Esperado: `200 OK` en ambos pasos

---

## 🔧 HELPERS DISPONIBLES

### `tests/e2e/helpers/auth.ts`

#### `login(page, email, password)`
Realiza login en la aplicación usando el formulario de `/login`.

**Uso:**
```typescript
import { login } from './helpers/auth';

await login(page, 'owner@test.com', 'password123');
```

**Funcionalidad:**
- Navega a `/login`
- Llena el formulario (email, password)
- Envía el formulario
- Espera redirección o establecimiento de cookies

---

### `tests/e2e/helpers/api.ts`

#### `apiPost(page, url, body)`
Realiza un POST request a una API usando el contexto del navegador (con cookies automáticamente).

**Uso:**
```typescript
import { apiPost } from './helpers/api';

const response = await apiPost(page, '/api/assign-table', {
  restaurant_id: 'test-uuid',
  table_number: '1',
  group_size: 2,
});

expect(response.status).toBe(200);
expect(response.data.ok).toBe(true);
```

**Funcionalidad:**
- Usa `page.request.post()` que incluye cookies automáticamente
- Serializa body a JSON
- Retorna `{ status, data }`

#### `apiGet(page, url)`
Similar a `apiPost` pero para GET requests.

---

## 🧪 VARIABLES DE ENTORNO

Los tests usan variables de entorno para usuarios de prueba:

```env
TEST_OWNER_EMAIL=owner@test.com
TEST_OWNER_PASSWORD=test-password-123
TEST_MANAGER_EMAIL=manager@test.com
TEST_MANAGER_PASSWORD=test-password-123
TEST_STAFF_EMAIL=staff@test.com
TEST_STAFF_PASSWORD=test-password-123
TEST_RESTAURANT_ID=test-restaurant-uuid
```

**Nota:** Si no se definen, se usan valores por defecto (solo para desarrollo).

---

## 📊 OUTPUT ESPERADO

### Comando:
```bash
npm run test:e2e:security
```

### Output esperado (PASS):
```
Running 7 tests using 1 worker

  ✓ tests/e2e/security.assign-table.spec.ts:8:5 › Security: P0-001 - Assign Table API › POST /api/assign-table › debe retornar 401 si no hay autenticación (2.1s)
  ✓ tests/e2e/security.assign-table.spec.ts:15:5 › Security: P0-001 - Assign Table API › POST /api/assign-table › debe retornar 200 si usuario es owner (4.2s)
  ✓ tests/e2e/security.assign-table.spec.ts:30:5 › Security: P0-001 - Assign Table API › POST /api/assign-table › debe retornar 200 si usuario es manager (4.1s)
  ✓ tests/e2e/security.assign-table.spec.ts:45:5 › Security: P0-001 - Assign Table API › POST /api/assign-table › debe retornar 403 si usuario es staff (4.3s)
  ✓ tests/e2e/security.assign-table.spec.ts:60:5 › Security: P0-001 - Assign Table API › POST /api/assign-table/confirm › debe retornar 401 si no hay autenticación (1.8s)
  ✓ tests/e2e/security.assign-table.spec.ts:75:5 › Security: P0-001 - Assign Table API › POST /api/assign-table/confirm › debe retornar 200 si usuario owner confirma asignación (6.5s)
  ✓ tests/e2e/security.assign-table.spec.ts:99:5 › Security: P0-001 - Assign Table API › POST /api/assign-table/confirm › debe retornar 403 si usuario staff intenta confirmar (4.2s)

  7 passed (27.2s)
```

### Output esperado (FAIL - ejemplo):
```
Running 7 tests using 1 worker

  ✗ tests/e2e/security.assign-table.spec.ts:45:5 › Security: P0-001 - Assign Table API › POST /api/assign-table › debe retornar 403 si usuario es staff (4.3s)

    Error: expect(received).toBe(expected) // Object.is equality

    Expected: 403
    Received: 200

      45 |     expect(response.status).toBe(403);
         |                            ^
      46 |     expect(response.data.error).toBe('Forbidden');
```

---

## 🔍 DEBUGGING

### Ver tests en modo UI:
```bash
npm run test:e2e:ui
```

### Ejecutar un test específico:
```bash
npx playwright test security.assign-table.spec.ts
```

### Ejecutar con modo headed (ver navegador):
```bash
npx playwright test --headed
```

### Ver trace de un test fallido:
```bash
npx playwright show-trace trace.zip
```

---

## 📋 CHECKLIST DE VERIFICACIÓN

- [x] Playwright instalado
- [x] Configuración creada (`playwright.config.ts`)
- [x] Helpers de auth y API creados
- [x] Tests E2E de seguridad implementados
- [x] Scripts npm agregados
- [x] Documentación completa

---

## 🚀 PRÓXIMOS PASOS

1. **Agregar más tests E2E:**
   - P0-002: `/api/mesero-state/update`
   - P0-003: `/api/pedidos` (crear)
   - P0-004: `/api/pagos/crear`
   - P0-005: `/api/pagos/confirmacion`

2. **Mejorar helpers:**
   - Fixtures de usuarios/restaurantes
   - Setup/teardown automático
   - Mocks de Supabase para tests

3. **CI/CD:**
   - Agregar tests E2E a pipeline
   - Ejecutar en cada PR

---

**Estado:** ✅ Implementación completa - Listo para usar



