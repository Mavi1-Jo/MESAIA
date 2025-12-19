# Flujo de Pago con Flow.cl

## 📋 Resumen

Este documento describe la implementación completa del sistema de pagos con Flow.cl en MESA IA. El flujo permite a los clientes pagar sus pedidos directamente desde la mesa usando Flow.cl como procesador de pagos.

## 🏗️ Arquitectura

El sistema de pagos está compuesto por 4 componentes principales:

1. **Endpoint de creación de orden** (`/api/pagos/crear`)
2. **Endpoint de confirmación** (`/api/pagos/confirmacion`) - Webhook de Flow
3. **Página de retorno** (`/pagos/retorno`) - UI para el cliente
4. **Botón de pago en mesa** (`/mesa/[mesaID]`) - Frontend del cliente

## 🔄 Flujo Completo

```
Cliente → Envía Pedido → Confirma Pedido → Click "Pagar con Flow"
    ↓
Backend crea orden en Flow → Guarda flow_order_id
    ↓
Cliente redirigido a Flow → Completa pago
    ↓
Flow redirige a /pagos/retorno → Muestra mensaje de confirmación
    ↓
Flow envía webhook a /api/pagos/confirmacion → Valida firma
    ↓
Backend actualiza pedido: pagado=true, estado='pagado'
```

## 📁 Archivos Implementados

### 1. `/lib/flow.js`

Módulo central para interactuar con la API de Flow.cl.

**Funciones principales:**

- `createOrder(pedidoId, total, email, urlReturn, urlConfirmation)`: Crea una orden de pago en Flow
- `verifySignature(params)`: Verifica la firma HMAC de las peticiones de Flow

**Dependencias de variables de entorno:**
- `FLOW_API_KEY`: Clave API de Flow
- `FLOW_SECRET_KEY`: Clave secreta para firmar/verificar
- `FLOW_COMMERCE_ID`: ID del comercio en Flow
- `FLOW_BASE_URL`: URL base de la API de Flow (default: https://www.flow.cl/api)

### 2. `/app/api/pagos/crear/route.js`

**Endpoint:** `POST /api/pagos/crear`

**Body:**
```json
{
  "pedido_id": 123
}
```

**Proceso:**
1. Valida que se recibió `pedido_id`
2. Obtiene el pedido desde Supabase
3. Valida que el pedido tiene un total válido (> 0)
4. Valida que el pedido no esté ya pagado
5. Crea la orden en Flow usando `createOrder()`
6. Guarda `flow_order_id` en la tabla `pedidos`
7. Devuelve la URL de pago

**Respuesta exitosa:**
```json
{
  "url": "https://www.flow.cl/pay/...",
  "flow_order_id": "123456",
  "pedido_id": 123
}
```

**Errores posibles:**
- `400`: Faltan datos o pedido inválido
- `404`: Pedido no encontrado
- `500`: Error al crear orden en Flow

### 3. `/app/api/pagos/confirmacion/route.js`

**Endpoint:** `POST /api/pagos/confirmacion`

**Descripción:** Webhook que Flow.cl llama cuando el estado de un pago cambia.

**Proceso:**
1. Recibe la petición de Flow (form-urlencoded o JSON)
2. **Valida la firma** usando `verifySignature()` - **CRÍTICO para seguridad**
3. Extrae `token`, `status`, `flowOrder`, `commerceOrder`
4. Busca el pedido por `flow_order_id` o `commerceOrder` (pedido_id)
5. Procesa según el estado:
   - `status = 2` (pagado): Actualiza `pagado=true`, `estado='pagado'`
   - `status = 3` (rechazado): Actualiza `estado='pago_rechazado'`
   - `status = 4` (anulado): Actualiza `estado='pago_anulado'`
6. Responde `200 OK` a Flow

**Estados de Flow:**
- `1`: Pendiente
- `2`: Pagado
- `3`: Rechazado
- `4`: Anulado

**Seguridad:**
- La firma se valida usando HMAC-SHA256 con `FLOW_SECRET_KEY`
- Si la firma es inválida, se responde `401 Unauthorized`
- El endpoint debe ser accesible públicamente para que Flow pueda llamarlo

### 4. `/app/pagos/retorno/page.jsx`

**Ruta:** `/pagos/retorno`

**Descripción:** Página a la que Flow redirige al cliente después de completar el pago.

**Funcionalidad:**
- Muestra mensaje "Pago en proceso de confirmación..."
- Detecta el estado del pago desde parámetros URL (`status`)
- Muestra mensajes diferentes según el resultado:
  - `status=2`: "¡Pago confirmado exitosamente!"
  - `status=3`: "El pago fue rechazado"
  - `status=4`: "El pago fue anulado"
- Botón para volver al inicio

### 5. `/app/mesa/[mesaID]/page.jsx` (Actualizado)

**Cambios realizados:**
- Agregado estado `pedidoIdConfirmado` para guardar el ID del pedido después de enviarlo
- Agregado estado `procesandoPago` para manejar el estado de carga
- Agregada función `pagarConFlow()` que:
  - Llama a `/api/pagos/crear`
  - Redirige al usuario a la URL de Flow
- Agregado botón "💳 Pagar con Flow" que aparece solo cuando hay un pedido confirmado

**Flujo en la UI:**
1. Cliente agrega productos al carrito
2. Cliente hace click en "Enviar pedido"
3. Si el pedido se crea exitosamente, aparece el botón "Pagar con Flow"
4. Cliente hace click en "Pagar con Flow"
5. Se redirige a Flow para completar el pago

## 🔐 Seguridad

### Variables de Entorno Requeridas

```env
FLOW_API_KEY=tu_api_key
FLOW_SECRET_KEY=tu_secret_key
FLOW_COMMERCE_ID=tu_commerce_id
FLOW_BASE_URL=https://www.flow.cl/api
NEXT_PUBLIC_SERVIDOR_URL=https://tu-dominio.com
```

**IMPORTANTE:**
- Las claves de Flow **NUNCA** deben exponerse en el frontend
- Toda la comunicación con Flow ocurre en la capa backend
- El webhook valida la firma para asegurar que las peticiones vienen de Flow

### Validación de Firmas

Flow.cl usa HMAC-SHA256 para firmar las peticiones. El proceso:

1. Ordenar los parámetros alfabéticamente
2. Concatenar: `key1value1key2value2...`
3. Generar HMAC-SHA256 con `FLOW_SECRET_KEY`
4. Comparar con la firma recibida (timing-safe comparison)

## 🗄️ Base de Datos

### Tabla `pedidos`

La tabla debe tener las siguientes columnas:

- `id`: ID del pedido (SERIAL)
- `total_clp`: Monto total en CLP
- `flow_order_id`: ID de la orden en Flow (TEXT, nullable)
- `pagado`: Boolean indicando si está pagado
- `status`: Estado del pedido ('draft', 'pending_payment', 'pagado', etc.)

**Nota:** Si las columnas `pagado` y `flow_order_id` no existen, deben agregarse con:

```sql
ALTER TABLE pedidos 
ADD COLUMN IF NOT EXISTS pagado BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS flow_order_id TEXT;
```

## 🧪 Testing

### Flujo de Prueba

1. **Crear pedido:**
   - Ir a `/mesa/[mesaID]`
   - Agregar productos al carrito
   - Hacer click en "Enviar pedido"
   - Verificar que aparece el botón "Pagar con Flow"

2. **Iniciar pago:**
   - Hacer click en "Pagar con Flow"
   - Verificar que se redirige a Flow

3. **Completar pago en Flow:**
   - Usar tarjeta de prueba de Flow
   - Completar el pago

4. **Verificar webhook:**
   - Revisar logs del servidor para confirmar que el webhook fue recibido
   - Verificar en Supabase que el pedido tiene `pagado=true` y `estado='pagado'`

### Errores Comunes

1. **"Firma inválida" en webhook:**
   - Verificar que `FLOW_SECRET_KEY` está correctamente configurado
   - Verificar que Flow está enviando la firma correcta

2. **"Pedido no encontrado" en webhook:**
   - Verificar que `flow_order_id` se guardó correctamente
   - Verificar que el `commerceOrder` en Flow coincide con el `pedido_id`

3. **Error al crear orden:**
   - Verificar que todas las variables de entorno están configuradas
   - Verificar que las URLs de retorno y confirmación son accesibles públicamente

## 📝 Notas de Implementación

1. **Email del cliente:** Actualmente se usa un email por defecto. En el futuro, se debe obtener el email del cliente desde la sesión o la mesa.

2. **Manejo de errores:** Todos los errores se registran en la consola del servidor para debugging.

3. **Estados del pedido:** El sistema actualiza el estado del pedido según el resultado del pago. Esto permite que la cocina vea solo los pedidos pagados.

4. **Reintentos:** Flow puede reenviar el webhook si no recibe respuesta 200. El endpoint está diseñado para ser idempotente.

## 🔗 Referencias

- [Documentación de Flow.cl](https://www.flow.cl/documentacion/api.html)
- [Documentación de pagos en MESA IA](../pagos/12_pagos.txt)

## ✅ Checklist de Implementación

- [x] Crear `/lib/flow.js` con funciones de Flow
- [x] Crear endpoint `/api/pagos/crear`
- [x] Crear endpoint `/api/pagos/confirmacion` (webhook)
- [x] Crear página `/pagos/retorno`
- [x] Actualizar página `/mesa/[mesaID]` con botón de pago
- [x] Documentar el flujo completo
- [ ] Agregar columnas `pagado` y `flow_order_id` a la tabla `pedidos` (si no existen)
- [ ] Configurar variables de entorno en producción
- [ ] Configurar URL del webhook en el panel de Flow.cl
- [ ] Probar el flujo completo en ambiente de desarrollo
- [ ] Probar el flujo completo en producción

