# Dashboard de Cocina - MESA IA

## Descripción General

El Dashboard de Cocina es un sistema en tiempo real que permite a los usuarios con rol "kitchen" o "admin" ver, gestionar y actualizar el estado de los pedidos activos. El sistema utiliza Supabase Realtime para actualizaciones instantáneas sin necesidad de recargar la página.

## Ubicación

- **Frontend**: `/app/kitchen-dashboard/page.tsx`
- **API**: `/app/api/pedidos/update-status/route.ts`

## Estados de Pedido

El sistema maneja los siguientes estados de pedido:

### Estados Disponibles

1. **`pending`** - Pedido pendiente de aceptación
   - El pedido ha sido creado pero aún no ha sido aceptado por la cocina
   - Botón disponible: "Aceptar pedido"

2. **`accepted`** - Pedido aceptado
   - La cocina ha aceptado el pedido y está listo para comenzar la preparación
   - Botón disponible: "Comenzar preparación"

3. **`preparing`** - En preparación
   - El pedido está siendo preparado actualmente en la cocina
   - Botón disponible: "Listo para servir"

4. **`ready`** - Listo para servir
   - El pedido ha sido completado y está listo para ser entregado al cliente
   - Botón disponible: "Servido / Entregado"
   - **Notificación**: Se envía una alerta (sonido y notificación del navegador) cuando un pedido pasa a este estado

5. **`served`** - Servido/Entregado
   - El pedido ha sido entregado al cliente
   - **No se muestra** en el dashboard (se filtra automáticamente)

6. **`cancelled`** - Cancelado
   - El pedido ha sido cancelado
   - **No se muestra** en el dashboard (se filtra automáticamente)

## Flujo de Estados

El sistema valida que las transiciones de estado sean válidas. Solo se permiten las siguientes transiciones:

```
pending → accepted → preparing → ready → served
```

**Reglas importantes:**
- No se puede saltar estados (ej: no se puede ir de `pending` directamente a `ready`)
- No se puede retroceder estados (ej: no se puede volver de `preparing` a `accepted`)
- Una vez que un pedido está en `served` o `cancelled`, no puede cambiar de estado

## Cómo Cambiar el Estado de un Pedido

### Desde el Dashboard

1. Abre el Dashboard de Cocina en `/kitchen-dashboard`
2. Localiza el pedido que deseas actualizar
3. Haz clic en el botón correspondiente al estado actual:
   - Si está en `pending` → "Aceptar pedido"
   - Si está en `accepted` → "Comenzar preparación"
   - Si está en `preparing` → "Listo para servir"
   - Si está en `ready` → "Servido / Entregado"
4. El sistema validará la transición y actualizará el estado
5. La actualización se reflejará automáticamente en todos los dispositivos conectados gracias a Supabase Realtime

### Desde la API

```bash
POST /api/pedidos/update-status
Content-Type: application/json

{
  "pedido_id": 123,
  "nuevo_status": "accepted"
}
```

**Respuesta exitosa:**
```json
{
  "success": true,
  "message": "Estado del pedido actualizado correctamente",
  "data": {
    "pedido_id": 123,
    "status_anterior": "pending",
    "nuevo_status": "accepted",
    "pedido": { ... }
  }
}
```

**Errores posibles:**
- `400`: Datos inválidos o transición de estado no permitida
- `401`: Usuario no autenticado
- `403`: Usuario sin permisos (requiere rol kitchen o admin)
- `404`: Pedido no encontrado
- `500`: Error interno del servidor

## Permisos y Seguridad

### Roles Permitidos

El dashboard y la API están protegidos y solo pueden ser accedidos por usuarios con:

- Rol **"kitchen"** - Personal de cocina
- Rol **"admin"** - Administradores del sistema

### Protección de Rutas

- El dashboard utiliza el middleware `protectRoute` para verificar permisos
- La API route utiliza `protectRouteAny` con los permisos: `view_kitchen_dashboard`, `view_admin_panel`, o `manage_orders`

## Características del Dashboard

### Visualización de Pedidos

- **Lista de pedidos activos**: Muestra todos los pedidos con estado diferente a `cancelled` o `served`
- **Ordenamiento**: Los pedidos se ordenan por `created_at` ascendente (más antiguos primero)
- **Información mostrada**:
  - Número de mesa
  - ID del pedido
  - Hora de creación
  - Estado actual
  - Items del pedido con detalles
  - Notas del pedido (si existen)
  - Total del pedido

### Alertas de Stock

El dashboard muestra alertas visuales cuando un pedido contiene productos con:

- **Stock agotado**: El producto no tiene stock disponible
- **Stock bajo**: El producto está por debajo del stock mínimo configurado
- **Reserva bloqueada**: El producto tiene reserva bloqueada

Los pedidos con problemas de stock aparecen con un borde rojo y un mensaje de alerta.

### Actualizaciones en Tiempo Real

El dashboard utiliza Supabase Realtime para:

- **Nuevos pedidos**: Aparecen automáticamente cuando se crean
- **Cambios de estado**: Se reflejan instantáneamente en todos los dispositivos
- **Actualizaciones de stock**: Los cambios en el stock de productos se reflejan en tiempo real

### Notificaciones

Cuando un pedido pasa al estado `ready`:

1. **Sonido**: Se reproduce un sonido de notificación (si el navegador lo permite)
2. **Notificación del navegador**: Se muestra una notificación del sistema (si el usuario ha dado permiso)

## Integración con Supabase Realtime

### Configuración Requerida

Para que el sistema funcione correctamente, es necesario:

1. Habilitar Realtime en Supabase para la tabla `pedidos`:
   - Ve a Supabase Dashboard
   - Database → Replication
   - Habilita Realtime para la tabla `pedidos`

2. Habilitar Realtime para la tabla `productos` (opcional, para actualizaciones de stock):
   - Habilita Realtime para la tabla `productos` en el mismo lugar

### Canales de Realtime

El dashboard se suscribe a dos canales:

1. **`kitchen-dashboard-pedidos`**: Escucha cambios en la tabla `pedidos`
2. **`kitchen-dashboard-stock`**: Escucha cambios en la tabla `productos` (solo UPDATE)

## Ejemplos de Uso

### Ejemplo 1: Aceptar un Pedido Nuevo

1. Un cliente crea un pedido desde la mesa
2. El pedido aparece en el dashboard con estado `pending`
3. El cocinero hace clic en "Aceptar pedido"
4. El estado cambia a `accepted`
5. Todos los dispositivos conectados ven el cambio instantáneamente

### Ejemplo 2: Marcar Pedido como Listo

1. El cocinero termina de preparar un pedido
2. Hace clic en "Listo para servir"
3. El estado cambia a `ready`
4. Se reproduce un sonido y aparece una notificación
5. El mesero puede ver que el pedido está listo para entregar

### Ejemplo 3: Entregar Pedido

1. El mesero entrega el pedido al cliente
2. Hace clic en "Servido / Entregado"
3. El estado cambia a `served`
4. El pedido desaparece del dashboard automáticamente

## Solución de Problemas

### El dashboard no muestra pedidos

1. Verifica que hay pedidos con estado diferente a `cancelled` o `served`
2. Verifica que Realtime está habilitado en Supabase
3. Revisa la consola del navegador para errores

### Los cambios no se reflejan en tiempo real

1. Verifica la conexión a Internet
2. Verifica que Realtime está habilitado en Supabase
3. Revisa la consola del navegador para errores de conexión

### No puedo cambiar el estado de un pedido

1. Verifica que tienes los permisos necesarios (rol kitchen o admin)
2. Verifica que la transición de estado es válida
3. Revisa los logs del servidor para errores

### Las notificaciones no funcionan

1. Verifica que has dado permiso al navegador para mostrar notificaciones
2. Verifica que el navegador soporta la API de Notificaciones
3. Algunos navegadores requieren HTTPS para notificaciones

## Próximas Mejoras

- [ ] Agregar filtros por estado
- [ ] Agregar búsqueda de pedidos
- [ ] Agregar estadísticas de tiempo de preparación
- [ ] Agregar modo de pantalla completa para tablets
- [ ] Agregar sonidos personalizables
- [ ] Agregar historial de cambios de estado

