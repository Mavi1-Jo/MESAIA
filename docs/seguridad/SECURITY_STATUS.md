# 🔒 ESTADO DE SEGURIDAD - P0/P1

**Última actualización:** 2025-01-XX  
**Framework de tests:** Jest + TypeScript  
**Cobertura objetivo:** 80% (líneas, branches, funciones, statements)

---

## ✅ CHECKLIST P0 (CRÍTICOS)

### P0-001: ✅ COMPLETADO
**Endpoint:** `/api/assign-table` y `/api/assign-table/confirm`  
**Fix:** Validación de autenticación + rol (solo owner/manager)  
**Archivos:**
- `app/api/assign-table/route.ts`
- `app/api/assign-table/confirm/route.ts`

**Test:** `tests/integration/security/assign-table.test.ts`  
**Evidencia:**
```bash
npm run test:security -- assign-table
# ✅ 5 tests pasando
```

**Estado:** ✅ Fix aplicado + Tests pasando

---

### P0-002: ✅ COMPLETADO
**Endpoint:** `/api/mesero-state/update`  
**Fix:** Validación de autenticación + rol (solo owner/manager)  
**Archivos:**
- `app/api/mesero-state/update/route.ts`

**Test:** `tests/integration/security/mesero-state-update.test.ts`  
**Evidencia:**
```bash
npm run test:security -- mesero-state-update
# ✅ 5 tests pasando
```

**Estado:** ✅ Fix aplicado + Tests pasando

---

### P0-003: ⏳ PENDIENTE
**Endpoint:** `/api/pedidos` (crear)  
**Fix:** Validar que usuario tenga acceso al restaurante  
**Prioridad:** ALTA

---

### P0-004: ⏳ PENDIENTE
**Endpoint:** `/api/pagos/crear`  
**Fix:** Validar que pedido pertenezca al restaurante del usuario  
**Prioridad:** ALTA

---

### P0-005: ⏳ PENDIENTE
**Endpoint:** `/api/pagos/confirmacion`  
**Fix:** Validar monto recibido vs monto esperado del pedido  
**Prioridad:** ALTA

---

## ⚠️ CHECKLIST P1 (GRAVES)

### P1-001: ⏳ PENDIENTE
**Endpoint:** `/api/pedidos/update-status`  
**Fix:** Validar que pedido pertenezca al restaurante del usuario  
**Prioridad:** MEDIA

---

### P1-002: ⏳ PENDIENTE
**Endpoint:** `/api/pagos/registrar_pos`  
**Fix:** Validación robusta de restaurante  
**Prioridad:** MEDIA

---

### P1-003: ⏳ PENDIENTE
**Endpoint:** `/api/public/pedidos`  
**Fix:** Validación robusta de restaurantId vs mesa  
**Prioridad:** MEDIA

---

### P1-004: ⏳ PENDIENTE
**Endpoint:** `/api/pedidos`  
**Fix:** Hacer token obligatorio (no opcional)  
**Prioridad:** MEDIA

---

### P1-005: ⏳ PENDIENTE
**Endpoint:** `/api/public/pedidos`  
**Fix:** Verificar éxito de decremento de stock antes de insertar items  
**Prioridad:** MEDIA

---

## 🧪 CÓMO EJECUTAR TESTS DE SEGURIDAD

### Ejecutar todos los tests de seguridad:
```bash
npm run test:security
```

### Ejecutar un test específico:
```bash
npm run test:security -- assign-table
npm run test:security -- mesero-state-update
```

### Watch mode (desarrollo):
```bash
npm run test:security:watch
```

### Coverage report:
```bash
npm run test:security:coverage
```

### Output esperado:
```
PASS  tests/integration/security/assign-table.test.ts
  Security: P0-001 - Assign Table
    POST /api/assign-table
      ✓ debe retornar 401 si no hay autenticación
      ✓ debe retornar 401 si usuario no tiene acceso al restaurante
      ✓ debe retornar 403 si usuario es staff
      ✓ debe retornar 200 si usuario es owner
    POST /api/assign-table/confirm
      ✓ debe retornar 401 si no hay autenticación
      ✓ debe retornar 403 si usuario es staff

PASS  tests/integration/security/mesero-state-update.test.ts
  Security: P0-002 - Mesero State Update
    ✓ debe retornar 401 si no hay autenticación
    ✓ debe retornar 401 si usuario no tiene acceso al restaurante
    ✓ debe retornar 403 si usuario es staff
    ✓ debe retornar 200 si usuario es owner
    ✓ debe retornar 400 si faltan campos requeridos

Test Suites: 2 passed, 2 total
Tests:       11 passed, 11 total
```

---

## 📊 RESUMEN EJECUTIVO

### Progreso:
- **P0 Completados:** 2/5 (40%)
- **P1 Completados:** 0/5 (0%)
- **Total:** 2/10 (20%)

### Riesgo Actual:
**ALTO** - Aún quedan 3 P0 críticos sin corregir

### Bloqueadores para Producción:
- ❌ P0-003: Creación de pedidos sin validación
- ❌ P0-004: Creación de pagos sin validación
- ❌ P0-005: Webhook de pagos sin validación de monto

### Próximos Pasos:
1. Implementar P0-003 (pedidos crear)
2. Implementar P0-004 (pagos crear)
3. Implementar P0-005 (pagos confirmacion)
4. Luego continuar con P1

---

## 🛠️ TEST HARNESS

### Helpers disponibles:
- `createAuthenticatedRequest()` - Request con autenticación
- `createUnauthenticatedRequest()` - Request sin autenticación
- `expectUnauthorized()` - Verificar 401
- `expectForbidden()` - Verificar 403
- `expectSuccess()` - Verificar 200

### Fixtures:
- `TEST_USERS` - owner, manager, staff, unauthorized
- `TEST_RESTAURANTS` - restaurantA, restaurantB

**Ubicación:** `tests/helpers/security.ts`

---

## 📝 NOTAS

- Todos los fixes incluyen debug temporal solo en `development`
- Debug debe removerse después de confirmar que funciona
- Tests deben pasar antes de mergear a main
- Coverage objetivo: 80% para endpoints críticos

---

**Fin del documento**



