# Pagos Parciales + Propina - Fase 3 Paso 5B

## 📋 Resumen

Este documento describe la implementación completa del sistema de pagos parciales y propina en MESA IA. Permite a los clientes realizar múltiples pagos sobre un mismo pedido, incluyendo propinas opcionales, facilitando el pago dividido entre varias personas.

## 🏗️ Arquitectura

El sistema de pagos parciales está compuesto por:

1. **Nuevas columnas en la tabla `pedidos`**:
   - `total_original`: Total original del pedido (sin propina)
   - `total_pagado`: Suma acumulada de todos los pagos realizados
   - `saldos`: Array JSONB con historial de pagos individuales
   - `flow_order_id`: ID de la última orden en Flow (para compatibilidad)

2. **Tabla auxiliar `pagos_parciales`**:
   - Rastrea cada pago parcial antes de confirmación
   - Guarda monto, propina, persona y estado

3. **Endpoint de creación de pago parcial** (`/api/pagos/parcial/crear`)
4. **Endpoint de confirmación actualizado** (`/api/pagos/confirmacion`) - Reutiliza el del paso 5A
5. **UI en la mesa** (`/mesa/[mesaID]`) con modal de pago parcial y barra de progreso

## 🔄 Flujo Completo

```
Cliente → Envía Pedido → Ve estado del pago
    ↓
Click "Pagar Parcial" → Abre modal
    ↓
Selecciona: Monto exacto / Porcentaje
    ↓
Selecciona propina: 10%, 12%, 15% o personalizada
    ↓
(Opcional) Ingresa nombre de quien paga
    ↓
Backend crea orden parcial en Flow → Guarda en pagos_parciales
    ↓
Cliente redirigido a Flow → Completa pago
    ↓
Flow envía webhook → Backend busca pago parcial
    ↓
Backend aplica pago: actualiza total_pagado y saldos
    ↓
Si total_pagado >= total_original + propina → estado = 'pagado'
```

## 📁 Archivos Implementados

### 1. Scripts SQL

#### `docs/sql/fase3_step5b_pagos_parciales.sql`
Agrega las columnas necesarias a la tabla `pedidos`:
- `total_original`: Total original del pedido
- `total_pagado`: Suma de pagos realizados
- `saldos`: Array JSONB con historial de pagos
- `flow_order_id`: ID de orden en Flow (puede ya existir)
- `pagado`: Boolean indicando si está completamente pagado

#### `docs/sql/fase3_step5b_pagos_parciales_tabla_aux.sql`
Crea la tabla `pagos_parciales` para rastrear pagos antes de confirmación:
- `pedido_id`: Referencia al pedido
- `flow_order_id`: ID de la orden en Flow
- `monto`: Monto base del pago
- `propina`: Propina del pago
- `persona`: Nombre de quien paga (opcional)
- `estado`: 'pending', 'confirmed', 'failed', 'cancelled'

### 2. `/lib/flow.js` (Actualizado)

**Nueva función:**
- `createPartialOrder(pedidoId, monto, propina, email, urlReturn, urlConfirmation, persona)`: Crea una orden de pago parcial en Flow

### 3. `/lib/pagos.js` (Nuevo)

Módulo con funciones auxiliares para pagos parciales:

- `calcularPendiente(totalOriginal, totalPagado, propinaTotal)`: Calcula el monto pendiente
- `calcularPorcentajePagado(totalOriginal, totalPagado, propinaTotal)`: Calcula el porcentaje pagado (0-100)
- `aplicarPago(pedido, monto, propina, flowOrderId, persona)`: Aplica un pago y actualiza saldos
- `calcularPropina(monto, porcentaje)`: Calcula propina basada en porcentaje
- `validarMontoParcial(monto, pendiente)`: Valida que un monto sea válido

### 4. `/app/api/pagos/parcial/crear/route.js` (Nuevo)

**Endpoint:** `POST /api/pagos/parcial/crear`

**Body:**
```json
{
  "pedido_id": 123,
  "monto": 15000,
  "propina": 1500,
  "persona": "Juan Pérez",
  "tipo_monto": "exacto",  // o "porcentaje"
  "porcentaje": 50  // Solo si tipo_monto es "porcentaje"
}
```

**Proceso:**
1. Valida que se recibió `pedido_id`
2. Obtiene el pedido desde Supabase
3. Calcula el total original y el pendiente
4. Valida el monto según el tipo (exacto o porcentaje)
5. Valida que el pedido no esté completamente pagado
6. Crea orden parcial en Flow usando `createPartialOrder()`
7. Guarda el pago parcial en la tabla `pagos_parciales`
8. Actualiza `flow_order_id` en el pedido
9. Devuelve la URL de pago

**Respuesta exitosa:**
```json
{
  "url": "https://www.flow.cl/pay/...",
  "flow_order_id": "123456",
  "pedido_id": 123,
  "monto": 15000,
  "propina": 1500,
  "total": 16500
}
```

### 5. `/app/api/pagos/confirmacion/route.js` (Actualizado)

**Cambios realizados:**
- Busca el pago parcial por `flow_order_id` en la tabla `pagos_parciales`
- Obtiene monto y propina del pago parcial
- Usa `aplicarPago()` para actualizar `total_pagado` y `saldos`
- Verifica si el pedido está completamente pagado
- Actualiza el estado del pago parcial a 'confirmed', 'failed' o 'cancelled'

**Compatibilidad:**
- Sigue funcionando con pagos completos del paso 5A
- Si no encuentra pago parcial, usa el total del pedido (comportamiento anterior)

### 6. `/app/mesa/[mesaID]/page.jsx` (Actualizado)

**Nuevas funcionalidades:**

1. **Carga de datos del pedido confirmado:**
   - Carga automática cuando hay un `pedidoIdConfirmado`
   - Refresco automático cada 5 segundos para ver actualizaciones

2. **Barra de progreso:**
   - Muestra porcentaje pagado visualmente
   - Color verde cuando está 100% pagado

3. **Detalle de montos:**
   - Total del pedido
   - Propina total acumulada
   - Total pagado
   - Pago pendiente (resaltado en rojo si hay pendiente)

4. **Lista de pagos individuales:**
   - Muestra cada pago realizado
   - Incluye persona, monto, propina y fecha

5. **Modal de pago parcial:**
   - Opciones de monto: exacto o porcentaje
   - Propina sugerida: 10%, 12%, 15% o personalizada
   - Campo opcional para nombre de quien paga
   - Validación de montos

6. **Botones de pago:**
   - "Pagar Parcial": Abre el modal
   - "Pagar Total": Paga el monto pendiente completo (reutiliza endpoint del paso 5A)

## 🗄️ Estructura de Datos

### Tabla `pedidos`

```sql
total_original INTEGER DEFAULT 0,  -- Total original sin propina
total_pagado INTEGER DEFAULT 0,     -- Suma de pagos realizados
saldos JSONB DEFAULT '[]'::jsonb,  -- Array de pagos
flow_order_id TEXT,                -- ID de última orden Flow
pagado BOOLEAN DEFAULT false       -- Si está completamente pagado
```

### Estructura de `saldos` (JSONB)

```json
[
  {
    "persona": "Juan Pérez",
    "monto": 15000,
    "propina": 1500,
    "flow_id": "123456",
    "fecha": "2024-01-15T12:30:00Z"
  },
  {
    "persona": "María González",
    "monto": 10000,
    "propina": 1000,
    "flow_id": "123457",
    "fecha": "2024-01-15T12:35:00Z"
  }
]
```

### Tabla `pagos_parciales`

```sql
id SERIAL PRIMARY KEY,
pedido_id INTEGER REFERENCES pedidos(id),
flow_order_id TEXT UNIQUE,
monto INTEGER NOT NULL,
propina INTEGER DEFAULT 0,
persona TEXT,
estado TEXT DEFAULT 'pending',
created_at TIMESTAMPTZ DEFAULT now(),
confirmed_at TIMESTAMPTZ
```

## 🔐 Seguridad

- La validación de firmas de Flow se mantiene igual que en el paso 5A
- Los montos se validan antes de crear la orden
- No se permite pagar más del pendiente
- El webhook valida la firma antes de aplicar pagos

## 🧪 Casos de Uso

### Caso 1: Pago parcial con propina sugerida
1. Cliente hace pedido de $30.000
2. Cliente paga $15.000 (50%) con propina del 10% ($1.500)
3. Total pagado: $16.500
4. Pendiente: $13.500 (sin propina adicional)

### Caso 2: Múltiples personas pagando
1. Pedido de $50.000
2. Persona 1 paga $20.000 con propina $2.000
3. Persona 2 paga $15.000 con propina $1.500
4. Persona 3 paga $15.000 con propina $1.500
5. Total pagado: $55.000 (incluye $5.000 de propina total)
6. Si el total original era $50.000, el pedido queda completamente pagado

### Caso 3: Pago por porcentaje
1. Pedido de $40.000
2. Cliente selecciona "Porcentaje" y elige 25%
3. Sistema calcula: $10.000
4. Cliente agrega propina del 12%: $1.200
5. Total del pago: $11.200

## 📝 Notas de Implementación

1. **Compatibilidad con paso 5A:**
   - El endpoint de confirmación funciona con ambos tipos de pago
   - Los pagos completos siguen funcionando igual
   - Los pagos parciales agregan funcionalidad sin romper lo existente

2. **Manejo de propina:**
   - La propina se suma al total a pagar en Flow
   - Se guarda por separado en `saldos` para trazabilidad
   - El total con propina se usa para determinar si está completamente pagado

3. **Actualización en tiempo real:**
   - La UI se refresca cada 5 segundos
   - Los cambios se reflejan automáticamente cuando Flow confirma un pago

4. **Limpieza de datos:**
   - Los registros en `pagos_parciales` se mantienen para auditoría
   - Se puede crear un job de limpieza para eliminar registros antiguos si es necesario

## ✅ Checklist de Implementación

- [x] Crear scripts SQL para columnas y tabla auxiliar
- [x] Agregar función `createPartialOrder` en `lib/flow.js`
- [x] Crear `lib/pagos.js` con funciones auxiliares
- [x] Crear endpoint `/api/pagos/parcial/crear`
- [x] Actualizar endpoint `/api/pagos/confirmacion` para pagos parciales
- [x] Agregar modal de pago parcial en la UI
- [x] Agregar barra de progreso en la UI
- [x] Agregar lista de pagos individuales en la UI
- [x] Crear documentación completa
- [ ] Ejecutar scripts SQL en Supabase
- [ ] Probar flujo completo en desarrollo
- [ ] Probar con múltiples pagos parciales
- [ ] Probar con propinas variadas
- [ ] Verificar compatibilidad con pagos completos del paso 5A

## 🔗 Referencias

- [Documentación de pagos completos (Paso 5A)](./01_flujo_de_pago.md)
- [Documentación general de pagos](./12_pagos.txt)
- [Documentación de Flow.cl](https://www.flow.cl/documentacion/api.html)

