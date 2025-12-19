-- ============================================
-- MESA IA - Fase 3 Paso 5B: Pagos Parciales + Propina
-- Agregar columnas necesarias para pagos parciales
-- ============================================

-- Agregar columnas a la tabla pedidos para soportar pagos parciales
ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS total_original INTEGER DEFAULT 0,  -- Total original del pedido (sin propina)
  ADD COLUMN IF NOT EXISTS total_pagado INTEGER DEFAULT 0,     -- Suma de todos los pagos realizados
  ADD COLUMN IF NOT EXISTS saldos JSONB DEFAULT '[]'::jsonb,   -- Array de pagos individuales
  ADD COLUMN IF NOT EXISTS flow_order_id TEXT,                 -- ID de la orden en Flow (ya puede existir)
  ADD COLUMN IF NOT EXISTS pagado BOOLEAN DEFAULT false;        -- Boolean indicando si está completamente pagado (ya puede existir)

-- Crear índice para búsquedas por flow_order_id
CREATE INDEX IF NOT EXISTS idx_pedidos_flow_order_id
  ON public.pedidos (flow_order_id)
  WHERE flow_order_id IS NOT NULL;

-- Actualizar total_original para pedidos existentes que no lo tengan
UPDATE public.pedidos
SET total_original = total_clp
WHERE total_original = 0 AND total_clp > 0;

-- Comentarios para documentación
COMMENT ON COLUMN public.pedidos.total_original IS 'Total original del pedido sin propina';
COMMENT ON COLUMN public.pedidos.total_pagado IS 'Suma acumulada de todos los pagos realizados';
COMMENT ON COLUMN public.pedidos.saldos IS 'Array JSONB con historial de pagos: [{"persona": "nombre", "monto": 10000, "propina": 1000, "flow_id": "123", "fecha": "2024-01-01T12:00:00Z"}]';
COMMENT ON COLUMN public.pedidos.flow_order_id IS 'ID de la orden en Flow.cl para tracking de pagos';

