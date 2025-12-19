-- ============================================
-- MESA IA - Tablas para Asignación Inteligente de Mesas
-- Módulo: Sistema de asignación automática de meseros a mesas
-- ============================================

-- 1) Tabla de configuración de asignaciones por restaurante
-- Almacena los parámetros de configuración para el algoritmo de asignación
CREATE TABLE IF NOT EXISTS public.assignments_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  max_tables_per_waiter INTEGER NOT NULL DEFAULT 8,
  max_customers_per_waiter INTEGER NOT NULL DEFAULT 40,
  critical_load_threshold NUMERIC(3,2) NOT NULL DEFAULT 0.85, -- 85% de carga crítica
  warning_load_threshold NUMERIC(3,2) NOT NULL DEFAULT 0.70,   -- 70% de carga de advertencia
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(restaurant_id)
);

-- 2) Tabla de estado actual de los meseros
-- Mantiene el estado en tiempo real de cada mesero (mesas atendidas, clientes, etc.)
CREATE TABLE IF NOT EXISTS public.mesero_state (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  waiter_id UUID NOT NULL, -- Referencia a auth.users o tabla waiters (según implementación)
  waiter_name TEXT,
  current_tables INTEGER NOT NULL DEFAULT 0, -- Número de mesas actualmente asignadas
  current_customers INTEGER NOT NULL DEFAULT 0, -- Número total de clientes atendidos
  avg_service_time_minutes NUMERIC(5,2) DEFAULT 10, -- Tiempo promedio de servicio en minutos
  zone TEXT, -- Zona del restaurante (ej: "terraza", "interior", "bar")
  is_overloaded BOOLEAN DEFAULT false, -- Flag de sobrecarga
  last_update TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(restaurant_id, waiter_id)
);

-- 3) Tabla de log de asignaciones sugeridas
-- Registra cada sugerencia de asignación generada por el sistema
CREATE TABLE IF NOT EXISTS public.table_assignments_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL, -- Número o identificador de la mesa
  group_size INTEGER NOT NULL DEFAULT 1, -- Tamaño del grupo de clientes
  suggested_waiter UUID, -- ID del mesero sugerido
  suggested_zone TEXT, -- Zona sugerida
  score NUMERIC(5,2), -- Score calculado para esta asignación (0-100)
  context JSONB, -- Snapshot completo del contexto (meseros, scores, etc.)
  accepted BOOLEAN, -- null = pendiente, true = aceptada, false = rechazada
  decided_by UUID, -- ID del usuario que tomó la decisión (auth.users)
  decision_at TIMESTAMPTZ, -- Timestamp de la decisión
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4) Tabla de historial de asignaciones confirmadas
-- Registra las asignaciones finales que fueron aceptadas y ejecutadas
CREATE TABLE IF NOT EXISTS public.assignments_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  waiter_id UUID NOT NULL,
  waiter_name TEXT,
  group_size INTEGER NOT NULL,
  zone TEXT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  assigned_by UUID, -- Usuario que realizó la asignación (auth.users)
  completed_at TIMESTAMPTZ, -- Timestamp cuando se completó el servicio
  notes TEXT, -- Notas adicionales sobre la asignación
  log_id UUID REFERENCES public.table_assignments_log(id) ON DELETE SET NULL -- Referencia al log original
);

-- Índices para mejorar rendimiento de consultas
CREATE INDEX IF NOT EXISTS idx_mesero_state_restaurant ON public.mesero_state(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_mesero_state_waiter ON public.mesero_state(waiter_id);
CREATE INDEX IF NOT EXISTS idx_assignments_log_restaurant ON public.table_assignments_log(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_assignments_log_created ON public.table_assignments_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assignments_log_accepted ON public.table_assignments_log(accepted);
CREATE INDEX IF NOT EXISTS idx_assignments_history_restaurant ON public.assignments_history(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_assignments_history_waiter ON public.assignments_history(waiter_id);
CREATE INDEX IF NOT EXISTS idx_assignments_history_assigned_at ON public.assignments_history(assigned_at DESC);

-- Comentarios en las tablas para documentación
COMMENT ON TABLE public.assignments_config IS 'Configuración de parámetros de asignación por restaurante';
COMMENT ON TABLE public.mesero_state IS 'Estado en tiempo real de cada mesero (carga de trabajo actual)';
COMMENT ON TABLE public.table_assignments_log IS 'Log de todas las sugerencias de asignación generadas';
COMMENT ON TABLE public.assignments_history IS 'Historial de asignaciones confirmadas y ejecutadas';

