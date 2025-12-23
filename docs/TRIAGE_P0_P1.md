# TRIAGE DE HALLAZGOS - MESA IA
## Clasificación por Severidad Real de Negocio

**Fecha:** 2025-01-15  
**Rol:** TRIAGE LEAD  
**Estado:** Clasificación completa - P0 y P1 únicamente

---

## SECCIÓN A — P0 (CRÍTICOS ABSOLUTOS)

### P0-001: API de Asignación de Mesas Sin Autenticación

**ID:** P0-001  
**Descripción:** Los endpoints `/api/assign-table` y `/api/assign-table/confirm` no tienen ningún tipo de autenticación ni validación de autorización. Cualquier usuario puede asignar mesas a meseros y modificar logs de asignación.

**Archivos involucrados:**
- `app/api/assign-table/route.ts` (líneas 78-145)
- `app/api/assign-table/confirm/route.ts` (líneas 5-23)

**Qué pasaría en producción si NO se corrige:**
- Un atacante puede manipular la asignación de mesas, asignando todas las mesas a un mesero específico o a meseros inexistentes
- Puede generar logs falsos que afecten las métricas y decisiones de negocio
- Puede bloquear el sistema de asignación automática causando caos operativo
- Puede afectar la experiencia del cliente y generar pérdidas por mala asignación

**Por qué es P0 y no P1:**
- Permite acceso no autorizado a funcionalidad crítica del negocio
- Puede bloquear el sistema en producción (asignación masiva de mesas)
- Afecta directamente la operación diaria del restaurante
- No requiere conocimiento técnico avanzado para explotarlo

**Cómo reproducirlo manualmente:**
1. Hacer POST a `/api/assign-table` sin headers de autenticación:
```bash
curl -X POST http://localhost:3000/api/assign-table \
  -H "Content-Type: application/json" \
  -d '{"restaurant_id": "cualquier-id", "table_number": "1", "group_size": 4}'
```
2. Verificar que se crea el log en `table_assignments_log` sin validación
3. Hacer POST a `/api/assign-table/confirm` para modificar cualquier log:
```bash
curl -X POST http://localhost:3000/api/assign-table/confirm \
  -H "Content-Type: application/json" \
  -d '{"log_id": "cualquier-id", "accept": true}'
```

---

### P0-002: API de Estado de Meseros Sin Autenticación

**ID:** P0-002  
**Descripción:** El endpoint `/api/mesero-state/update` permite modificar el estado de cualquier mesero (tablas actuales, clientes, tiempo de servicio) sin autenticación. Esto afecta directamente el algoritmo de asignación de mesas.

**Archivos involucrados:**
- `app/api/mesero-state/update/route.ts` (líneas 4-21)

**Qué pasaría en producción si NO se corrige:**
- Un atacante puede modificar el estado de todos los meseros, haciendo que el sistema asigne mesas incorrectamente
- Puede marcar meseros como sobrecargados cuando no lo están (o viceversa)
- Puede causar que el algoritmo de asignación falle completamente
- Puede generar pérdidas por mala asignación de recursos humanos
- Puede bloquear la operación del restaurante

**Por qué es P0 y no P1:**
- Permite acceso no autorizado a datos críticos de operación
- Puede bloquear el sistema en producción (algoritmo de asignación)
- Afecta directamente la operación diaria del restaurante
- Es explotable sin conocimiento técnico avanzado

**Cómo reproducirlo manualmente:**
1. Hacer POST a `/api/mesero-state/update` sin autenticación:
```bash
curl -X POST http://localhost:3000/api/mesero-state/update \
  -H "Content-Type: application/json" \
  -d '{
    "restaurant_id": "cualquier-id",
    "waiter_id": "cualquier-id",
    "current_tables": 999,
    "current_customers": 999,
    "avg_service_time_minutes": 999
  }'
```
2. Verificar que se actualiza `mesero_state` sin validación
3. Hacer una asignación de mesa y verificar que el algoritmo usa datos falsos

---

### P0-003: Creación de Pedidos Sin Validación de Autorización de Restaurante

**ID:** P0-003  
**Descripción:** El endpoint `/api/pedidos` acepta `restaurantId` del body sin validar que el usuario tenga acceso a ese restaurante. Permite crear pedidos en cualquier restaurante del sistema.

**Archivos involucrados:**
- `app/api/pedidos/route.js` (líneas 15-379)

**Qué pasaría en producción si NO se corrige:**
- Un atacante puede crear pedidos falsos en cualquier restaurante
- Puede generar pedidos masivos que consuman stock de restaurantes ajenos
- Puede crear pedidos que afecten las métricas y reportes de otros restaurantes
- Puede causar pérdidas económicas al consumir stock sin pago real
- Puede bloquear el sistema con pedidos masivos

**Por qué es P0 y no P1:**
- Permite crear pedidos falsos (criterio explícito P0)
- Puede generar pérdida de dinero (stock consumido sin pago)
- Puede bloquear el sistema en producción (pedidos masivos)
- Afecta directamente la operación diaria del restaurante

**Cómo reproducirlo manualmente:**
1. Obtener un `restaurantId` de otro restaurante (puede ser de logs o pruebas)
2. Hacer POST a `/api/pedidos` con `restaurantId` ajeno:
```bash
curl -X POST http://localhost:3000/api/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "mesaId": 1,
    "restaurantId": "uuid-restaurante-ajeno",
    "items": [{"producto_id": "uuid-producto", "quantity": 10}]
  }'
```
3. Verificar que se crea el pedido en el restaurante ajeno
4. Verificar que se consume stock del restaurante ajeno

---

### P0-004: Creación de Pagos Sin Validación de Autorización

**ID:** P0-004  
**Descripción:** Los endpoints `/api/pagos/crear` y `/api/pagos/parcial/crear` no validan que el usuario tenga permiso para crear pagos para el pedido especificado. Solo validan que el pedido existe, pero no validan autorización del restaurante.

**Archivos involucrados:**
- `app/api/pagos/crear/route.js` (líneas 15-134)
- `app/api/pagos/parcial/crear/route.js` (líneas 21-169)

**Qué pasaría en producción si NO se corrige:**
- Un atacante puede crear órdenes de pago para pedidos de cualquier restaurante
- Puede generar URLs de pago falsas que confundan a clientes
- Puede crear pagos parciales que afecten la contabilidad de restaurantes ajenos
- Puede generar pérdidas económicas al crear pagos que no corresponden
- Puede afectar la reconciliación financiera

**Por qué es P0 y no P1:**
- Puede generar pérdida de dinero (pagos falsos)
- Puede crear pedidos falsos (criterio explícito P0)
- Afecta directamente la operación financiera del restaurante
- Es explotable sin conocimiento técnico avanzado

**Cómo reproducirlo manualmente:**
1. Obtener un `pedido_id` de otro restaurante
2. Hacer POST a `/api/pagos/crear` sin autenticación:
```bash
curl -X POST http://localhost:3000/api/pagos/crear \
  -H "Content-Type: application/json" \
  -d '{"pedido_id": 123}'
```
3. Verificar que se crea la orden de pago en Flow para un pedido ajeno
4. Hacer lo mismo con `/api/pagos/parcial/crear`:
```bash
curl -X POST http://localhost:3000/api/pagos/parcial/crear \
  -H "Content-Type: application/json" \
  -d '{"pedido_id": 123, "monto": 10000}'
```

---

### P0-005: Webhook de Confirmación de Pago Sin Validación de Monto

**ID:** P0-005  
**Descripción:** El endpoint `/api/pagos/confirmacion` (webhook de Flow) valida la firma pero no valida que el monto recibido coincida con el monto esperado del pedido. Un atacante que comprometa el webhook secret puede confirmar pagos con montos incorrectos.

**Archivos involucrados:**
- `app/api/pagos/confirmacion/route.js` (líneas 16-297)

**Qué pasaría en producción si NO se corrige:**
- Si el `FLOW_WEBHOOK_SECRET` se compromete, un atacante puede confirmar pagos con montos menores al real
- Puede generar pérdidas económicas al marcar pedidos como pagados con montos incorrectos
- Puede crear inconsistencias en la contabilidad
- Puede afectar la reconciliación con Flow

**Por qué es P0 y no P1:**
- Puede generar pérdida de dinero (pagos confirmados con montos incorrectos)
- Afecta directamente la operación financiera del restaurante
- Es crítico para la integridad de los pagos

**Cómo reproducirlo manualmente:**
1. Obtener el `FLOW_WEBHOOK_SECRET` (si está comprometido)
2. Hacer POST a `/api/pagos/confirmacion` con un monto menor:
```bash
curl -X POST http://localhost:3000/api/pagos/confirmacion \
  -H "Content-Type: application/json" \
  -d '{
    "secret": "FLOW_WEBHOOK_SECRET",
    "event": "payment_status_changed",
    "data": {
      "payment_external_id": "FAKEFLOW-123",
      "status": "paid",
      "amount_clp": 1000
    }
  }'
```
3. Verificar que se confirma un pedido de $50,000 con un pago de $1,000

---

## SECCIÓN B — P1 (GRAVES)

### P1-001: Actualización de Estado de Pedidos Sin Validación de Restaurante

**ID:** P1-001  
**Descripción:** El endpoint `/api/pedidos/update-status` valida permisos del usuario pero no valida que el pedido pertenezca al restaurante del usuario autenticado. Un usuario autenticado puede cambiar el estado de pedidos de otros restaurantes.

**Archivos involucrados:**
- `app/api/pedidos/update-status/route.ts` (líneas 31-140)

**Impacto en operación real:**
- Un mesero o cocinero de un restaurante puede cambiar el estado de pedidos de otros restaurantes
- Puede causar estados inconsistentes en el sistema
- Puede afectar las métricas y reportes de otros restaurantes
- Puede generar confusión en cocina si se cambian estados de pedidos ajenos

**Por qué es P1:**
- Requiere autenticación previa (no es explotable sin credenciales)
- No permite escalar roles (ya requiere permisos)
- No genera pérdida directa de dinero
- Pero rompe flujos principales y causa estados inconsistentes

**Cómo detectarlo manualmente:**
1. Autenticarse como usuario de restaurante A
2. Obtener un `pedido_id` de restaurante B (de logs o pruebas)
3. Hacer POST a `/api/pedidos/update-status`:
```bash
curl -X POST http://localhost:3000/api/pedidos/update-status \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN_USUARIO_A" \
  -d '{"pedido_id": "ID_PEDIDO_RESTAURANTE_B", "nuevo_status": "ready"}'
```
4. Verificar que se actualiza el pedido del restaurante B

---

### P1-002: Registro de Pago POS Con Validación Débil de Restaurante

**ID:** P1-002  
**Descripción:** El endpoint `/api/pagos/registrar_pos` valida el rol del usuario pero solo valida que el `restaurant_id` del pedido coincida con el del usuario si `userRole.restaurant_id` existe. Si el usuario tiene múltiples restaurantes o no tiene `restaurant_id` en el rol, la validación puede fallar.

**Archivos involucrados:**
- `app/api/pagos/registrar_pos/route.js` (líneas 13-168, específicamente línea 88)

**Impacto en operación real:**
- Un mesero puede registrar pagos POS en restaurantes donde no trabaja
- Puede generar inconsistencias en la contabilidad
- Puede afectar los reportes financieros
- Puede causar errores silenciosos en la reconciliación

**Por qué es P1:**
- Requiere autenticación y rol válido (no es explotable sin credenciales)
- No genera pérdida directa de dinero (el pago es real)
- Pero causa estados inconsistentes y afecta operación diaria
- La validación existe pero es débil

**Cómo detectarlo manualmente:**
1. Autenticarse como mesero del restaurante A
2. Obtener un `pedidoId` y `mesaId` del restaurante B
3. Hacer POST a `/api/pagos/registrar_pos`:
```bash
curl -X POST http://localhost:3000/api/pagos/registrar_pos \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN_MESERO_A" \
  -d '{
    "mesaId": "MESA_RESTAURANTE_B",
    "pedidoId": "PEDIDO_RESTAURANTE_B",
    "monto": 50000,
    "voucherData": {}
  }'
```
4. Verificar que se registra el pago si `userRole.restaurant_id` es null o diferente

---

### P1-003: Endpoint Público de Pedidos Acepta restaurantId Sin Validación Robusta

**ID:** P1-003  
**Descripción:** El endpoint `/api/public/pedidos` valida que la mesa pertenezca al restaurante, pero acepta `restaurantId` del body. Si hay una inconsistencia entre el `restaurantId` del body y el de la mesa, puede crear pedidos en el restaurante incorrecto.

**Archivos involucrados:**
- `app/api/public/pedidos/route.ts` (líneas 39-418, específicamente líneas 106, 123-136)

**Impacto en operación real:**
- Un cliente puede crear pedidos en restaurantes incorrectos si hay inconsistencia de datos
- Puede generar pedidos que no corresponden a la mesa escaneada
- Puede afectar las métricas y reportes
- Puede causar confusión en cocina

**Por qué es P1:**
- Tiene validación (mesa debe pertenecer al restaurante)
- Pero la validación depende de que los datos sean consistentes
- No es explotable fácilmente pero es peligroso
- Puede generar errores silenciosos

**Cómo detectarlo manualmente:**
1. Obtener una mesa del restaurante A
2. Hacer POST a `/api/public/pedidos` con `restaurantId` del restaurante B:
```bash
curl -X POST http://localhost:3000/api/public/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "mesaId": "MESA_RESTAURANTE_A",
    "restaurantId": "UUID_RESTAURANTE_B",
    "items": [{"producto_id": "uuid", "quantity": 1}]
  }'
```
3. Verificar que se rechaza correctamente (debería rechazar, pero si hay bug puede aceptar)

---

### P1-004: Token de Mesa Opcional Permite Pedidos Sin Autorización

**ID:** P1-004  
**Descripción:** El endpoint `/api/pedidos` acepta `token` como opcional. Si no se proporciona token, solo registra un evento de riesgo medio pero permite crear el pedido. Esto permite crear pedidos sin validación de QR.

**Archivos involucrados:**
- `app/api/pedidos/route.js` (líneas 46-102)

**Impacto en operación real:**
- Permite crear pedidos sin escanear el QR de la mesa
- Puede generar pedidos falsos desde cualquier ubicación
- Puede afectar el sistema anti-fraude
- Puede generar pedidos que no corresponden a mesas físicas

**Por qué es P1:**
- No es explotable fácilmente (requiere conocer mesaId y restaurantId)
- Pero rompe el flujo principal de validación de QR
- Genera errores silenciosos (pedidos sin token)
- Afecta la operación diaria del restaurante

**Cómo detectarlo manualmente:**
1. Hacer POST a `/api/pedidos` sin el campo `token`:
```bash
curl -X POST http://localhost:3000/api/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "mesaId": 1,
    "restaurantId": "uuid",
    "items": [{"producto_id": "uuid", "quantity": 1}]
  }'
```
2. Verificar que se crea el pedido y se registra evento de riesgo medio
3. Verificar en la tabla de eventos anti-fraude que se registró `PEDIDO_SIN_AUTORIZACION`

---

### P1-005: Decremento de Stock Sin Validación de Race Condition Robusta

**ID:** P1-005  
**Descripción:** El endpoint `/api/public/pedidos` decrementa stock con validación `.gte('stock', quantity)`, pero no verifica que la actualización fue exitosa antes de insertar los items del pedido. Si falla el decremento, el pedido ya está creado.

**Archivos involucrados:**
- `app/api/public/pedidos/route.ts` (líneas 312-340)

**Impacto en operación real:**
- Puede crear pedidos sin decrementar stock correctamente
- Puede generar inconsistencias entre pedidos y stock
- Puede causar que se vendan productos sin stock
- Puede afectar la gestión de inventario

**Por qué es P1:**
- Tiene validación de stock antes de crear pedido
- Tiene validación condicional en el UPDATE
- Pero no verifica que el UPDATE fue exitoso antes de insertar items
- Puede generar estados inconsistentes

**Cómo detectarlo manualmente:**
1. Crear dos pedidos simultáneos para el mismo producto con stock = 1
2. Verificar que uno de los pedidos se crea sin decrementar stock
3. Verificar en la base de datos que hay pedidos con items pero stock no decrementado

---

## SECCIÓN C — RESUMEN EJECUTIVO

### Números Totales

- **P0 (Críticos):** 5 hallazgos
- **P1 (Graves):** 5 hallazgos
- **Total analizado:** 10 hallazgos

### Riesgo Global del Proyecto

**ALTO**

**Justificación:**
- 5 vulnerabilidades P0 que permiten acceso no autorizado y pueden generar pérdidas económicas
- Múltiples endpoints críticos sin autenticación (asignación de mesas, estado de meseros)
- Endpoints de pagos y pedidos sin validación de autorización de restaurante
- Riesgo de pérdida de dinero por pedidos falsos y pagos incorrectos
- Riesgo de bloqueo del sistema en producción

### Bloqueadores para Pasar a Fase 4

**BLOQUEADORES CRÍTICOS (P0):**

1. **P0-001 y P0-002:** Sistema de asignación de mesas completamente vulnerable. Debe implementarse autenticación y autorización antes de producción.

2. **P0-003:** Creación de pedidos sin validación de restaurante. Debe validarse que el usuario tenga acceso al restaurante antes de crear pedidos.

3. **P0-004:** Creación de pagos sin validación de autorización. Debe validarse que el usuario tenga permiso para crear pagos en el restaurante del pedido.

4. **P0-005:** Webhook de pagos sin validación de monto. Debe validarse que el monto recibido coincida con el monto esperado del pedido.

**NO BLOQUEADORES PERO CRÍTICOS (P1):**

Los hallazgos P1 deben corregirse antes de producción pero no bloquean completamente el sistema. Sin embargo, deben priorizarse según impacto operativo.

### Recomendaciones Inmediatas

1. **Implementar autenticación en TODOS los endpoints** que modifiquen datos de negocio
2. **Validar autorización de restaurante** en todos los endpoints que acepten `restaurantId` o `pedido_id`
3. **Implementar validación de monto** en el webhook de confirmación de pagos
4. **Hacer obligatorio el token de mesa** para crear pedidos (no opcional)
5. **Verificar éxito de decremento de stock** antes de insertar items del pedido

---

**FIN DEL DOCUMENTO DE TRIAGE**

