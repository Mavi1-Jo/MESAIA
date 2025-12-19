# Sistema de Reservas Pagadas con Flow

## 📋 Resumen

Este documento describe el sistema completo de reservas pagadas implementado en MESA IA. Permite a los clientes reservar una mesa pagando un anticipo mediante Flow.cl, garantizando la reserva y mejorando la gestión del restaurante.

## 🎯 Objetivo

Implementar un sistema de reservas donde:
- Los clientes pueden reservar una mesa pagando un anticipo
- El pago se procesa mediante Flow.cl
- El restaurante puede ver todas las reservas del día en tiempo real
- Las reservas expiran automáticamente si no se confirma el pago

## 🗄️ Campos en la Tabla `mesas`

El sistema utiliza las siguientes columnas en la tabla `mesas`:

```sql
-- Campos de reserva
reserva_nombre TEXT,              -- Nombre del cliente que reserva
reserva_hora TIMESTAMPTZ,         -- Hora de llegada programada
reserva_pago_flow_id TEXT,        -- ID de la orden de pago en Flow
reserva_monto INTEGER,            -- Monto pagado como anticipo (en CLP)
estado_reserva TEXT,             -- Estado: 'separada', 'pagada', NULL
reserva_confirmada BOOLEAN,       -- true si el pago fue confirmado por Flow
reserva_expira TIMESTAMPTZ        -- Fecha/hora de expiración (hora_llegada + 1 hora)
```

### Estados de Reserva

- `NULL` o vacío: Mesa sin reserva
- `'separada'`: Reserva creada pero pago pendiente
- `'pagada'`: Reserva confirmada y pago recibido

## 🔄 Flujo Completo

### 1. Cliente Crea la Reserva

**Endpoint:** `POST /api/reservas/crear`

**Request:**
```json
{
  "mesa_id": 1,
  "nombre_cliente": "Juan Pérez",
  "hora_llegada": "2024-12-25T20:00:00Z",
  "monto_reserva": 10000
}
```

**Proceso:**
1. Valida que la mesa existe y está disponible
2. Verifica que no haya otra reserva activa
3. Calcula `reserva_expira = hora_llegada + 1 hora`
4. Crea orden de pago en Flow usando `createReservationOrder()`
5. Guarda los datos en la tabla `mesas`:
   - `reserva_nombre`
   - `reserva_hora`
   - `reserva_pago_flow_id` (flowOrder de Flow)
   - `reserva_monto`
   - `estado_reserva = 'separada'`
   - `reserva_confirmada = false`
   - `reserva_expira`

**Response:**
```json
{
  "url": "https://www.flow.cl/pay/...",
  "flow_order_id": "123456",
  "mesa_id": 1,
  "reserva_expira": "2024-12-25T21:00:00Z"
}
```

### 2. Cliente Paga en Flow

El cliente es redirigido a la URL de Flow y completa el pago.

### 3. Flow Confirma el Pago

**Endpoint:** `POST /api/reservas/confirmar` (Webhook de Flow)

**Request (desde Flow):**
```json
{
  "token": "...",
  "status": 2,  // 1=pendiente, 2=pagado, 3=rechazado, 4=anulado
  "flowOrder": "123456",
  "commerceOrder": "RESERVA-1"
}
```

**Proceso:**
1. Verifica la firma de Flow (`verifySignature()`)
2. Busca la mesa por `reserva_pago_flow_id = flowOrder`
3. Si `status === 2` (pagado):
   - Actualiza `reserva_confirmada = true`
   - Actualiza `estado_reserva = 'pagada'`
   - Notifica internamente vía Supabase Realtime
4. Si `status === 3` o `4` (rechazado/anulado):
   - Libera la reserva (limpia todos los campos)

**Response:**
```json
{
  "ok": true
}
```

### 4. Panel del Restaurante

El panel muestra todas las reservas del día en tiempo real usando Supabase Realtime.

**Ruta:** `/restaurante/reservas`

**Características:**
- Lista todas las reservas del día
- Muestra estado de pago (Pagada / Pendiente)
- Actualización automática cuando hay cambios
- Resumen con totales y estadísticas

## 📁 Archivos Implementados

### Backend

1. **`lib/flow.js`**
   - Función `createReservationOrder()`: Crea orden de pago específica para reservas

2. **`app/api/reservas/crear/route.js`**
   - Endpoint para crear reserva y orden de pago

3. **`app/api/reservas/confirmar/route.js`**
   - Webhook de Flow para confirmar pagos

### Frontend Cliente

4. **`app/mesa/[mesaID]/page.jsx`**
   - Botón "Reservar Mesa"
   - Modal con formulario (nombre, hora, monto)
   - Redirección a Flow para pagar

### Frontend Restaurante

5. **`app/restaurante/reservas/page.tsx`**
   - Panel "Reservas de Hoy"
   - Lista de reservas con estado
   - Resumen con estadísticas

## 🔐 Seguridad

- **Firma de Flow**: Todos los webhooks se validan con `verifySignature()`
- **Validación de datos**: Campos requeridos y formatos validados
- **Prevención de duplicados**: Verifica que la mesa no tenga reserva activa
- **Expiración automática**: Las reservas expiran 1 hora después de la hora de llegada

## 🔔 Notificaciones

El sistema utiliza Supabase Realtime para notificar cambios:

- Cuando se confirma un pago, la tabla `mesas` se actualiza
- Los clientes suscritos al canal `mesas` reciben la actualización automáticamente
- El panel del restaurante se actualiza en tiempo real

## 📊 Diagrama de Estados

```
┌─────────────┐
│ Sin Reserva │
└──────┬──────┘
       │ Cliente crea reserva
       ▼
┌─────────────────┐
│ Separada        │ ← estado_reserva = 'separada'
│ (Pago pendiente)│   reserva_confirmada = false
└──────┬──────────┘
       │
       ├─→ Pago confirmado ──┐
       │                     ▼
       │              ┌──────────────┐
       │              │ Pagada       │ ← estado_reserva = 'pagada'
       │              │ (Confirmada) │   reserva_confirmada = true
       │              └──────────────┘
       │
       └─→ Pago rechazado/anulado
            │
            ▼
       ┌─────────────┐
       │ Sin Reserva │ ← Campos limpiados
       └─────────────┘
```

## 🧪 Pruebas

### Crear una Reserva

```bash
curl -X POST http://localhost:3000/api/reservas/crear \
  -H "Content-Type: application/json" \
  -d '{
    "mesa_id": 1,
    "nombre_cliente": "Test Cliente",
    "hora_llegada": "2024-12-25T20:00:00Z",
    "monto_reserva": 10000
  }'
```

### Verificar Reserva en Base de Datos

```sql
SELECT 
  id, 
  name, 
  reserva_nombre, 
  reserva_hora, 
  reserva_monto, 
  estado_reserva, 
  reserva_confirmada 
FROM mesas 
WHERE reserva_nombre IS NOT NULL;
```

## ⚠️ Consideraciones Importantes

1. **Variables de Entorno Requeridas:**
   - `FLOW_API_KEY`
   - `FLOW_SECRET_KEY`
   - `FLOW_COMMERCE_ID`
   - `NEXT_PUBLIC_SERVIDOR_URL` o `NEXT_PUBLIC_BASE_URL`

2. **Configuración de Flow:**
   - El webhook debe estar configurado en Flow para apuntar a `/api/reservas/confirmar`
   - La URL debe ser accesible públicamente (no localhost en producción)

3. **Expiración de Reservas:**
   - Las reservas expiran 1 hora después de la hora de llegada
   - Se recomienda implementar un job que limpie reservas expiradas automáticamente

4. **Separación de Módulos:**
   - Este sistema es independiente del módulo de pedidos
   - No modifica la lógica de pagos existente
   - Puede coexistir con el sistema de pedidos sin conflictos

## 🚀 Próximas Mejoras Sugeridas

1. **Limpieza Automática**: Job que limpie reservas expiradas
2. **Notificaciones**: Email/SMS al cliente cuando se confirma la reserva
3. **Recordatorios**: Notificar al cliente antes de la hora de llegada
4. **Cancelaciones**: Permitir cancelar reservas con reembolso
5. **Historial**: Guardar historial de reservas en tabla separada

## 📝 Notas de Implementación

- El sistema está diseñado para ser modular y no interferir con otros módulos
- Todas las funciones están documentadas con JSDoc
- Los errores se manejan de forma robusta y se registran en consola
- El código sigue las mejores prácticas de Next.js 14 y React

