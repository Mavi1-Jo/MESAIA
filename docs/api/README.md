# Documentación de la API MAVI IA

Documentación completa de la API REST de MAVI IA, incluyendo endpoints públicos y administrativos.

## 📚 Índice

### Endpoints Administrativos

Endpoints protegidos que requieren autenticación con API key:

- [Generar Menú IA](./admin/generar-menu-ia.md) - `POST /api/admin/generar-menu-ia`
- [Health Check](./admin/health.md) - `GET /api/admin/health`
- [Test](./admin/test.md) - `GET /api/admin/test`

### Endpoints Públicos

Endpoints accesibles sin autenticación (algunos requieren tokens de mesa):

- [Obtener Menú](./public/menu.md) - `GET /api/public/menu`
- [Validar Token de Mesa](./public/mesas-validar-token.md) - `POST /api/public/mesas/validar-token`
- [Crear Pedido](./public/pedidos-crear.md) - `POST /api/public/pedidos`
- [Estado de Pedido](./public/pedidos-estado.md) - `GET /api/public/pedidos/{pedidoId}/estado`
- [Crear Reserva](./public/reservas-crear.md) - `POST /api/public/reservas/crear`

### Endpoints Internos

Endpoints para gestión interna del sistema:

#### Pedidos
- [Crear Pedido (Interno)](./pedidos/crear.md) - `POST /api/pedidos`
- [Marcar Pedido como Listo](./pedidos/marcar-listo.md) - `POST /api/pedidos/marcar_listo`

#### Mesas
- [Validar Token de Mesa (Interno)](./mesas/validar-token.md) - `POST /api/mesas/validar_token`
- [Refrescar QR](./mesas/refrescar-qr.md) - `POST /api/mesas/refrescar_qr`
- [Liberar Mesa Automáticamente](./mesas/liberar-auto.md) - `POST /api/mesas/liberar_auto`

#### Pagos
- [Crear Orden de Pago](./pagos/crear.md) - `POST /api/pagos/crear`
- [Crear Pago Parcial](./pagos/parcial-crear.md) - `POST /api/pagos/parcial/crear`
- [Confirmación de Pago (Webhook)](./pagos/confirmacion.md) - `POST /api/pagos/confirmacion`
- [Registrar Pago POS](./pagos/registrar-pos.md) - `POST /api/pagos/registrar_pos`

#### Reservas
- [Crear Reserva Pagada](./reservas/crear.md) - `POST /api/reservas/crear`
- [Confirmar Reserva (Webhook)](./reservas/confirmar.md) - `POST /api/reservas/confirmar`

#### Conciliación
- [Generar Conciliación](./conciliacion/generar.md) - `POST /api/conciliacion/generar`
- [Obtener Conciliación](./conciliacion/generar.md#get) - `GET /api/conciliacion/generar`

## 🔐 Autenticación

### Endpoints Administrativos

Los endpoints bajo `/api/admin/*` requieren el header `x-api-key`:

```http
x-api-key: tu-api-key-aqui
```

La API key debe configurarse en la variable de entorno `ADMIN_API_KEY`.

### Endpoints Públicos

Los endpoints bajo `/api/public/*` no requieren autenticación, pero algunos pueden requerir tokens de validación de mesa en el body de la solicitud.

### Endpoints Internos

Algunos endpoints internos requieren autenticación Bearer JWT:

```http
Authorization: Bearer tu-token-jwt
```

## 📖 Especificación OpenAPI

La especificación completa en formato OpenAPI 3.1 está disponible en [openapi.yaml](./openapi.yaml).

Puedes usar herramientas como:
- [Swagger UI](https://swagger.io/tools/swagger-ui/)
- [Postman](https://www.postman.com/)
- [Insomnia](https://insomnia.rest/)

Para visualizar e interactuar con la API.

## 🚀 Base URL

- **Desarrollo**: `http://localhost:3000`
- **Producción**: `https://api.mesaia.cl` (ejemplo)

## 📝 Convenciones

### Códigos de Estado HTTP

- `200` - Éxito
- `400` - Solicitud inválida
- `401` - No autorizado
- `403` - Prohibido (sin permisos)
- `404` - No encontrado
- `409` - Conflicto (ej: stock insuficiente)
- `500` - Error del servidor

### Formato de Fechas

Todas las fechas se manejan en formato ISO 8601:

```
2024-01-15T14:30:00.000Z
```

### Moneda

Todos los montos están en CLP (Pesos Chilenos).

## 🔄 Rate Limiting

Actualmente no hay rate limiting implementado, pero se recomienda:

- Máximo 100 requests por minuto para endpoints públicos
- Máximo 1000 requests por minuto para endpoints administrativos

## 📞 Soporte

Para soporte técnico o preguntas sobre la API, contacta al equipo de desarrollo.

