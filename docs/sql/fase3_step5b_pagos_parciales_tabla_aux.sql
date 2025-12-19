-- ============================================
-- MESA IA - Fase 3 Paso 5B: Tabla auxiliar para pagos parciales
-- Esta tabla guarda temporalmente los datos de cada pago parcial antes de confirmación
-- ============================================

-- Tabla para rastrear pagos parciales pendientes
CREATE TABLE IF NOT EXISTS public.pagos_parciales (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  flow_order_id TEXT NOT NULL UNIQUE,
  monto INTEGER NOT NULL,
  propina INTEGER DEFAULT 0,
  persona TEXT,
  estado TEXT DEFAULT 'pending', -- 'pending', 'confirmed', 'failed', 'cancelled'
  created_at TIMESTAMPTZ DEFAULT now(),
  confirmed_at TIMESTAMPTZ
);

-- Índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_pagos_parciales_pedido
  ON public.pagos_parciales (pedido_id);

CREATE INDEX IF NOT EXISTS idx_pagos_parciales_flow_order
  ON public.pagos_parciales (flow_order_id);

CREATE INDEX IF NOT EXISTS idx_pagos_parciales_estado
  ON public.pagos_parciales (estado, created_at);

COMMENT ON TABLE public.pagos_parciales IS 'Tabla auxiliar para rastrear pagos parciales antes de confirmación de Flow';
COMMENT ON COLUMN public.pagos_parciales.flow_order_id IS 'ID de la orden en Flow.cl';
COMMENT ON COLUMN public.pagos_parciales.estado IS 'Estado del pago: pending, confirmed, failed, cancelled';

