# 🔒 PLAN DE IMPLEMENTACIÓN - Fixes P0/P1 con Tests Automatizados

**Fecha:** 2025-01-XX  
**Estado:** En Ejecución

---

## 📋 ESTRATEGIA GENERAL

### A) Triage Automático
- ✅ Ya completado en `docs/TRIAGE_P0_P1.md`
- 5 P0 (Críticos) + 5 P1 (Graves) identificados

### B) Fix Incremental por Prioridad
1. **P0-001** ✅ (Ya corregido - asign-table)
2. **P0-002** → mesero-state/update
3. **P0-003** → pedidos (crear)
4. **P0-004** → pagos/crear
5. **P0-005** → pagos/confirmacion
6. **P1-001** → pedidos/update-status
7. **P1-002** → pagos/registrar_pos
8. **P1-003** → public/pedidos
9. **P1-004** → pedidos (token opcional)
10. **P1-005** → public/pedidos (race condition stock)

### C) Test Harness
- Helper para requests con autenticación
- Fixtures de restaurant/user/roles
- Mocks de Supabase mejorados

### D) Scripts npm
- `npm run test:security` → corre todos los tests de seguridad
- `npm run test:security:watch` → watch mode
- `npm run test:security:coverage` → coverage report

---

## 🛠️ TEST HARNESS

### Archivos a crear:
1. `tests/helpers/security.ts` - Helpers para autenticación en tests
2. `tests/fixtures/restaurants.ts` - Fixtures de restaurantes
3. `tests/fixtures/users.ts` - Fixtures de usuarios y roles
4. `tests/mocks/supabaseAuthMock.ts` - Mock mejorado de auth

---

## 📝 IMPLEMENTACIÓN POR ISSUE

### P0-001: ✅ COMPLETADO
- **Archivo:** `app/api/assign-table/route.ts` + `confirm/route.ts`
- **Fix:** Validación de rol (owner/manager)
- **Test:** `tests/integration/security/assign-table.test.ts`

---

### P0-002: mesero-state/update
- **Archivo:** `app/api/mesero-state/update/route.ts`
- **Fix:** Agregar `validateRestaurantAccess` + validación de rol
- **Test:** `tests/integration/security/mesero-state-update.test.ts`

---

### P0-003: pedidos (crear)
- **Archivo:** `app/api/pedidos/route.js` (si existe) o `app/api/public/pedidos/route.ts`
- **Fix:** Validar que usuario tenga acceso al restaurante
- **Test:** `tests/integration/security/pedidos-create.test.ts`

---

### P0-004: pagos/crear
- **Archivo:** `app/api/pagos/crear/route.js` (si existe)
- **Fix:** Validar que pedido pertenezca al restaurante del usuario
- **Test:** `tests/integration/security/pagos-crear.test.ts`

---

### P0-005: pagos/confirmacion
- **Archivo:** `app/api/pagos/confirmacion/route.js` (si existe)
- **Fix:** Validar monto recibido vs monto esperado del pedido
- **Test:** `tests/integration/security/pagos-confirmacion.test.ts`

---

### P1-001: pedidos/update-status
- **Archivo:** `app/api/pedidos/update-status/route.ts`
- **Fix:** Validar que pedido pertenezca al restaurante del usuario
- **Test:** `tests/integration/security/pedidos-update-status.test.ts`

---

## ✅ CHECKLIST DE IMPLEMENTACIÓN

- [ ] Test harness creado
- [ ] P0-001 tests (ya existe fix)
- [ ] P0-002 fix + tests
- [ ] P0-003 fix + tests
- [ ] P0-004 fix + tests
- [ ] P0-005 fix + tests
- [ ] P1-001 fix + tests
- [ ] Scripts npm agregados
- [ ] Documentación final generada

---

**Próximo paso:** Crear test harness y empezar con P0-002



