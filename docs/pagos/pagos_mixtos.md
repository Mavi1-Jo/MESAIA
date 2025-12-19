# Pagos Mixtos - Fase 3 Paso 6

## Resumen

Este documento describe la implementación completa del sistema de pagos mixtos en MESA IA, que permite a los clientes pagar sus pedidos tanto con Flow (pago digital) como con POS físico (pago en caja). El sistema incluye conciliación diaria y registro formal de todos los pagos.

## Objetivo

Crear un motor de pagos mixtos que permita:
- Registrar pagos POS físicos realizados por meseros
- Integrar pagos digitales Flow ya implementados
- Unificar ambos métodos en una tabla de pagos centralizada
- Mostrar panel de conciliación diaria
- Advertir diferencias entre ventas y pagos
- Prevenir que clientes pidan y se vayan sin pagar

## Arquitectura

### Componentes Principales

1. **Tabla `pagos`**: Registro centralizado de todos los pagos (Flow y POS)
2. **Tabla `conciliacion_diaria`**: Resumen diario de ventas vs pagos
3. **Endpoint `/api/pagos/registrar_pos`**: Registro de pagos POS físicos
4. **Módulo `lib/pagos.js`**: Funciones auxiliares para pagos
5. **Módulo `lib/conciliacion.js`**: Lógica de conciliación diaria
6. **Interfaz `/app/dashboard/conciliacion/page.jsx`**: Panel de conciliación
7. **UI del cliente**: Botones para pagar con Flow o POS físico

## Flujo de Pagos

### 1. Pago con Flow (Digital)

```
Cliente → Selecciona "Pagar con Flow" 
  → Endpoint /api/pagos/crear
  → Flow genera URL de pago
  → Cliente completa pago en Flow
  → Webhook /api/pagos/confirmacion
  → registerFlowPayment() registra en tabla pagos
  → Pedido marcado como "pagado"
```

### 2. Pago con POS Físico

```
Cliente → Selecciona "Pagar con POS físico"
  → Muestra mensaje "Llama al mesero para pagar"
  → Mesero procesa pago en máquina física
  → Mesero llama a /api/pagos/registrar_pos
  → registerPosPayment() registra en tabla pagos
  → Pedido marcado como "cerrado"
  → Mesa cambia estado a "pagado"
```

## Estructura de Datos

### Tabla `pagos`

```sql
CREATE TABLE IF NOT EXISTS public.pagos (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES public.pedidos(id),
  mesa_id INTEGER REFERENCES public.mesas(id),
  restaurant_id INTEGER NOT NULL REFERENCES public.restaurants(id),
  monto INTEGER NOT NULL,
  metodo TEXT NOT NULL, -- 'flow' | 'pos_fisico'
  flow_order_id TEXT, -- ID de la orden en Flow (solo para pagos Flow)
  voucher_data JSONB, -- Datos del voucher/recibo
  fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### Tabla `conciliacion_diaria`

```sql
CREATE TABLE IF NOT EXISTS public.conciliacion_diaria (
  id SERIAL PRIMARY KEY,
  restaurant_id INTEGER NOT NULL REFERENCES public.restaurants(id),
  fecha DATE NOT NULL,
  total_flow INTEGER DEFAULT 0,
  total_pos INTEGER DEFAULT 0,
  total_pedidos INTEGER DEFAULT 0,
  total_pagos INTEGER DEFAULT 0,
  total_mesas INTEGER DEFAULT 0,
  diferencia INTEGER DEFAULT 0,
  pedidos_cerrados INTEGER DEFAULT 0,
  pagos_sin_mesa INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(restaurant_id, fecha)
);
```

## Endpoints

### POST /api/pagos/registrar_pos

Registra un pago POS físico realizado por un mesero.

**Autenticación**: Requiere token Bearer. Solo roles: `mesero`, `admin`, `owner`, `manager`, `staff`.

**Body**:
```json
{
  "mesaId": 1,
  "pedidoId": 123,
  "monto": 25000,
  "voucherData": {
    "terminal_id": "POS-001",
    "transaction_id": "TXN-12345",
    "metodo_pago": "tarjeta"
  }
}
```

**Respuesta**:
```json
{
  "ok": true,
  "pago_id": 456,
  "message": "Pago POS registrado correctamente"
}
```

**Acciones**:
1. Valida autenticación y rol del usuario
2. Valida que el pedido existe y pertenece a la mesa
3. Registra el pago en tabla `pagos` con `metodo="pos_fisico"`
4. Actualiza el pedido: `status="cerrado"`, `pagado=true`
5. Actualiza el estado de la mesa
6. Envía evento en tiempo real

### POST /api/conciliacion/generar

Genera una conciliación diaria para un restaurante.

**Body**:
```json
{
  "restaurant_id": 1,
  "fecha": "2024-01-15" // Opcional, por defecto hoy
}
```

**Respuesta**:
```json
{
  "ok": true,
  "conciliacion": {
    "restaurant_id": 1,
    "fecha": "2024-01-15",
    "total_flow": 150000,
    "total_pos": 80000,
    "total_pedidos": 230000,
    "total_pagos": 230000,
    "total_mesas": 12,
    "diferencia": 0,
    "pedidos_cerrados": 15,
    "pagos_sin_mesa": 0,
    "alertas": []
  }
}
```

### GET /api/conciliacion/generar

Obtiene la conciliación del día (si existe).

**Query Params**:
- `restaurant_id`: ID del restaurante (requerido)
- `fecha`: Fecha en formato YYYY-MM-DD (opcional, por defecto hoy)

## Funciones del Módulo `lib/pagos.js`

### registerFlowPayment(supabase, payload)

Registra un pago Flow en la tabla `pagos`.

**Parámetros**:
- `supabase`: Cliente de Supabase
- `payload`: Objeto con `pedido_id`, `mesa_id`, `restaurant_id`, `monto`, `flow_order_id`, `voucher_data`

### registerPosPayment(supabase, payload)

Registra un pago POS físico en la tabla `pagos`.

**Parámetros**:
- `supabase`: Cliente de Supabase
- `payload`: Objeto con `pedido_id`, `mesa_id`, `restaurant_id`, `monto`, `voucher_data`

### obtenerPagosDelDia(supabase, restaurant_id, fecha)

Obtiene todos los pagos del día para un restaurante.

**Retorna**: Array de pagos

### obtenerDiferencias(supabase, restaurant_id, fecha)

Calcula las diferencias entre ventas (pedidos) y pagos registrados.

**Retorna**: Objeto con totales y diferencias

## Funciones del Módulo `lib/conciliacion.js`

### generarConciliacion(supabase, restaurant_id, fecha)

Genera una conciliación diaria completa.

**Proceso**:
1. Obtiene totales de pedidos del día
2. Obtiene totales de pagos del día (Flow y POS)
3. Calcula diferencias
4. Identifica pagos sin mesa asociada (riesgo)
5. Genera alertas si hay problemas
6. Guarda o actualiza en `conciliacion_diaria`

**Retorna**: Objeto con conciliación completa y alertas

### obtenerConciliacionDelDia(supabase, restaurant_id, fecha)

Obtiene la conciliación del día si existe.

## Interfaz de Usuario

### Panel de Conciliación (`/app/dashboard/conciliacion/page.jsx`)

Características:
- Selector de fecha
- Tabla con totales (pedidos, pagos Flow, pagos POS, diferencia)
- Alertas si hay diferencias
- Lista de pagos sin mesa asociada (riesgo)
- Botón "Generar Conciliación del Día"

### UI del Cliente (`/app/mesa/[mesaID]/page.jsx`)

Botones agregados:
- **"Pagar con Flow"**: Inicia pago digital con Flow
- **"Pagar con POS físico"**: Muestra mensaje "Llama al mesero para pagar"

## Seguridad

### Endpoint `/api/pagos/registrar_pos`

- **Autenticación**: Requiere token Bearer válido
- **Autorización**: Solo roles `mesero`, `admin`, `owner`, `manager`, `staff`
- **Validación**: Verifica que el pedido pertenece a la mesa
- **Restricción**: Los clientes nunca pueden llamar a este endpoint

### Webhook de Flow

- **Validación de firma**: Verifica la firma HMAC-SHA256 de Flow
- **Registro automático**: Todos los pagos Flow confirmados se registran en tabla `pagos`

## Integración con Sistema Existente

### Compatibilidad

- ✅ Compatible con sistema de pagos parciales existente
- ✅ Compatible con sistema de propinas
- ✅ Compatible con sistema de pedidos
- ✅ Compatible con sistema de stock inteligente
- ✅ Compatible con sistema de reservas

### Modificaciones Realizadas

1. **Webhook de Flow** (`/api/pagos/confirmacion/route.js`):
   - Agregada llamada a `registerFlowPayment()` cuando el pago es confirmado

2. **UI del Cliente** (`/app/mesa/[mesaID]/page.jsx`):
   - Agregados botones "Pagar con Flow" y "Pagar con POS físico"
   - Mantenido botón de pago parcial para compatibilidad

## Alertas y Monitoreo

### Alertas Generadas

1. **Diferencia significativa**: Si la diferencia entre ventas y pagos es > $1.000 CLP
2. **Pagos sin mesa**: Si hay pagos sin mesa asociada (riesgo de registro incorrecto)
3. **Pedidos sin pago**: Si hay pedidos que no tienen pago registrado

### Prevención de No Pagos

- Los pedidos solo pasan a cocina cuando están pagados
- El sistema advierte diferencias en la conciliación diaria
- Los pagos sin mesa asociada se identifican como riesgo

## Próximos Pasos

### Mejoras Futuras

1. **Notificaciones en tiempo real**: Alertar al restaurante cuando hay diferencias
2. **Reportes automáticos**: Generar conciliación automáticamente al final del día
3. **Integración con caja**: Conectar con sistemas de punto de venta externos
4. **Auditoría**: Historial completo de cambios en pagos y conciliaciones
5. **Exportación**: Exportar conciliaciones a Excel/PDF

## Archivos Creados/Modificados

### Nuevos Archivos

- `app/api/pagos/registrar_pos/route.js`
- `app/api/conciliacion/generar/route.js`
- `app/dashboard/conciliacion/page.jsx`
- `lib/conciliacion.js`
- `docs/pagos/pagos_mixtos.md`

### Archivos Modificados

- `lib/pagos.js` (agregadas funciones `registerFlowPayment`, `registerPosPayment`, `obtenerPagosDelDia`, `obtenerDiferencias`)
- `app/api/pagos/confirmacion/route.js` (agregada llamada a `registerFlowPayment`)
- `app/mesa/[mesaID]/page.jsx` (agregados botones de pago Flow y POS)

## Testing

### Casos de Prueba

1. **Registro de pago POS**:
   - Mesero autenticado puede registrar pago
   - Cliente no puede registrar pago
   - Pedido se marca como cerrado
   - Mesa cambia estado

2. **Registro de pago Flow**:
   - Webhook registra pago automáticamente
   - Pedido se marca como pagado
   - Pago aparece en tabla `pagos`

3. **Conciliación**:
   - Genera conciliación correctamente
   - Detecta diferencias
   - Identifica pagos sin mesa

## Notas Técnicas

- Los pagos se registran con timestamp preciso para auditoría
- La conciliación se puede regenerar múltiples veces (actualiza registro existente)
- Los pagos sin mesa se identifican como riesgo pero no bloquean el sistema
- El sistema es tolerante a fallos: si el registro en `pagos` falla, el webhook no falla

## Referencias

- [Documentación de pagos completos (Paso 5A)](./01_flujo_de_pago.md)
- [Documentación de pagos parciales (Paso 5B)](./parcial.md)
- [Documentación general de pagos](./12_pagos.txt)

