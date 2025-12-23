-- ============================================
-- MESA IA - Reconstrucción Completa del Esquema
-- ============================================
-- Este script recrea TODO el esquema de la base de datos
-- Basado en evidencia del repositorio
-- SQL IDEMPOTENTE (puede ejecutarse múltiples veces)
-- ============================================

-- ============================================
-- 1. EXTENSIONES
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- 2. TABLAS BASE (Multi-tenant)
-- ============================================

-- 2.0. Plans (planes de suscripción)
CREATE TABLE IF NOT EXISTS public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL, -- 'basic', 'pro', 'ia_plus'
  name TEXT NOT NULL, -- 'Básico', 'Pro', 'IA+'
  monthly_price_clp INTEGER NOT NULL,
  max_tables INTEGER, -- null = ilimitado
  max_orders_per_month INTEGER, -- null = ilimitado
  include_advanced_analytics BOOLEAN NOT NULL DEFAULT false,
  include_ai_assistant BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.1. Restaurantes (UUID - usado en restaurant_users y tablas modernas)
CREATE TABLE IF NOT EXISTS public.restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  owner_email TEXT,
  country TEXT,
  city TEXT,
  timezone TEXT DEFAULT 'America/Santiago',
  is_active BOOLEAN DEFAULT true,
  max_reservations_per_slot INTEGER DEFAULT 10,
  reservation_slot_minutes INTEGER DEFAULT 60,
  auto_cancel_reservation_minutes INTEGER DEFAULT 20,
  plan_id UUID REFERENCES public.plans(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2.2. Restaurant Users (relación usuario-restaurante)
CREATE TABLE IF NOT EXISTS public.restaurant_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner', -- 'owner' | 'manager' | 'staff'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS restaurant_users_unique
ON public.restaurant_users (restaurant_id, user_email);

-- 2.3. Mesas (tabla principal usada en código - usa TEXT para restaurant_id por compatibilidad)
-- NOTA: El código usa restaurant_id como string, por lo que usamos TEXT para compatibilidad
CREATE TABLE IF NOT EXISTS public.mesas (
  id SERIAL PRIMARY KEY,
  restaurant_id TEXT NOT NULL, -- TEXT para compatibilidad con UUID strings
  name TEXT NOT NULL,
  qr_token TEXT UNIQUE NOT NULL DEFAULT gen_random_uuid()::TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2.4. Tables (tabla alternativa con UUID - usada en algunos endpoints)
CREATE TABLE IF NOT EXISTS public.tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  qr_token UUID NOT NULL DEFAULT gen_random_uuid(),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3. MENÚ Y PRODUCTOS
-- ============================================

-- 3.1. Categorías de menú
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  position INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3.2. Items de menú (UUID)
CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.menu_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  price_clp INT NOT NULL,
  is_available BOOLEAN DEFAULT true,
  stock_quantity INT,
  stock_status TEXT DEFAULT 'available', -- 'available', 'low', 'soldout'
  stock_minimo INT DEFAULT 0,
  alerta_stock BOOLEAN DEFAULT false,
  is_recommended BOOLEAN DEFAULT false,
  is_chef_special BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3.3. Productos (SERIAL - usado en código principal)
-- NOTA: restaurant_id como TEXT para compatibilidad con UUID strings
CREATE TABLE IF NOT EXISTS public.productos (
  id SERIAL PRIMARY KEY,
  restaurant_id TEXT NOT NULL, -- TEXT para compatibilidad con UUID strings
  name TEXT NOT NULL,
  description TEXT,
  price_clp INTEGER NOT NULL,
  is_available BOOLEAN DEFAULT true,
  stock INTEGER,
  stock_quantity INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 4. PEDIDOS Y ÓRDENES
-- ============================================

-- 4.1. Pedidos (SERIAL - usado en código principal)
-- NOTA: restaurant_id como TEXT para compatibilidad con UUID strings
CREATE TABLE IF NOT EXISTS public.pedidos (
  id SERIAL PRIMARY KEY,
  restaurant_id TEXT NOT NULL, -- TEXT para compatibilidad con UUID strings
  mesa_id INTEGER NOT NULL REFERENCES public.mesas(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft',
  subtotal_clp INTEGER DEFAULT 0,
  discount_clp INTEGER DEFAULT 0,
  total_clp INTEGER DEFAULT 0,
  total_original INTEGER DEFAULT 0,
  total_pagado INTEGER DEFAULT 0,
  saldos JSONB DEFAULT '[]'::jsonb,
  flow_order_id TEXT,
  pagado BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4.2. Pedido Items (SERIAL)
CREATE TABLE IF NOT EXISTS public.pedido_items (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES public.productos(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price_clp INTEGER NOT NULL,
  total_price_clp INTEGER NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4.3. Orders (UUID - usado en algunos endpoints)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id UUID NOT NULL REFERENCES public.tables(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.chat_sessions(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  people_count INT,
  notes TEXT,
  subtotal_clp INT DEFAULT 0,
  discount_clp INT DEFAULT 0,
  total_clp INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4.4. Order Items (UUID)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE RESTRICT,
  quantity INT NOT NULL DEFAULT 1,
  unit_price_clp INT NOT NULL,
  total_price_clp INT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 5. PAGOS
-- ============================================

-- 5.1. Pagos (SERIAL)
-- NOTA: restaurant_id como TEXT para compatibilidad
CREATE TABLE IF NOT EXISTS public.pagos (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES public.pedidos(id),
  mesa_id INTEGER REFERENCES public.mesas(id),
  restaurant_id TEXT NOT NULL, -- TEXT para compatibilidad con UUID strings
  monto INTEGER NOT NULL,
  metodo TEXT NOT NULL, -- 'flow' | 'pos_fisico'
  flow_order_id TEXT,
  voucher_data JSONB,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5.2. Pagos Parciales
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

-- ============================================
-- 6. CHAT Y SESIONES
-- ============================================

-- 6.1. Chat Sessions
CREATE TABLE IF NOT EXISTS public.chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL,
  table_id UUID REFERENCES public.tables(id) ON DELETE SET NULL,
  device_fingerprint TEXT,
  started_at TIMESTAMPTZ DEFAULT now(),
  last_seen_at TIMESTAMPTZ DEFAULT now(),
  ended_at TIMESTAMPTZ,
  status TEXT DEFAULT 'active' -- 'active', 'closed'
);

-- 6.2. Chat Messages
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL, -- 'user', 'assistant', 'system'
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 7. MESEROS Y ASIGNACIONES
-- ============================================

-- 7.1. Mesero State
CREATE TABLE IF NOT EXISTS public.mesero_state (
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  waiter_id TEXT NOT NULL,
  waiter_name TEXT,
  current_tables INT DEFAULT 0,
  current_customers INT DEFAULT 0,
  avg_service_time_minutes INT DEFAULT 15,
  zone TEXT,
  last_update TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (waiter_id, restaurant_id)
);

-- 7.2. Assignments Config
CREATE TABLE IF NOT EXISTS public.assignments_config (
  restaurant_id UUID PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  max_tables_per_waiter INT DEFAULT 8,
  max_customers_per_waiter INT DEFAULT 40,
  critical_load_threshold NUMERIC(3, 2) DEFAULT 0.85,
  warning_load_threshold NUMERIC(3, 2) DEFAULT 0.7,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 7.3. Table Assignments Log
CREATE TABLE IF NOT EXISTS public.table_assignments_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  group_size INT NOT NULL,
  suggested_waiter TEXT,
  suggested_zone TEXT,
  score NUMERIC(5, 2),
  context JSONB,
  accepted BOOLEAN,
  decided_by TEXT,
  decision_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 8. RESERVAS
-- ============================================

CREATE TABLE IF NOT EXISTS public.reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id),
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  customer_email TEXT,
  party_size INTEGER NOT NULL,
  reservation_date DATE NOT NULL,
  reservation_time TIME NOT NULL,
  table_code TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'confirmed', 'cancelled', 'no_show', 'arrived'
  created_at TIMESTAMPTZ DEFAULT now(),
  notes TEXT
);

-- NOTA: Las columnas de reservas ya están incluidas en la definición de restaurants arriba

-- ============================================
-- 9. AUDITORÍA Y LOGS
-- ============================================

-- 9.1. Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  restaurant_id UUID,
  action TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9.2. System Alerts
CREATE TABLE IF NOT EXISTS public.system_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warn', 'error', 'critical')),
  message TEXT NOT NULL,
  detail JSONB DEFAULT '{}'::jsonb,
  restaurant_id UUID,
  user_id UUID,
  resolved BOOLEAN DEFAULT false,
  resolved_at TIMESTAMPTZ,
  resolved_by UUID,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9.3. Intent Events
CREATE TABLE IF NOT EXISTS public.intent_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id UUID REFERENCES public.tables(id) ON DELETE SET NULL,
  conversation_id UUID,
  user_id UUID,
  user_text TEXT NOT NULL,
  detected_intent TEXT NOT NULL,
  confidence NUMERIC(3, 2) NOT NULL DEFAULT 0.0,
  parsed_data JSONB DEFAULT '{}',
  action_executed BOOLEAN DEFAULT false,
  action_success BOOLEAN,
  action_response TEXT,
  action_executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9.4. Users MFA
CREATE TABLE IF NOT EXISTS public.users_mfa (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mfa_secret TEXT,
  mfa_enabled BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  enabled_at TIMESTAMPTZ,
  disabled_at TIMESTAMPTZ,
  UNIQUE(user_id)
);

-- ============================================
-- 10. CONCILIACIÓN
-- ============================================

-- NOTA: restaurant_id como TEXT para compatibilidad
CREATE TABLE IF NOT EXISTS public.conciliacion_diaria (
  id SERIAL PRIMARY KEY,
  restaurant_id TEXT NOT NULL, -- TEXT para compatibilidad con UUID strings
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

-- ============================================
-- 11. ÍNDICES
-- ============================================

-- Plans
CREATE INDEX IF NOT EXISTS idx_plans_code ON public.plans(code);

-- Restaurants
CREATE INDEX IF NOT EXISTS idx_restaurants_slug ON public.restaurants(slug);
CREATE INDEX IF NOT EXISTS idx_restaurants_active ON public.restaurants(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_restaurants_plan ON public.restaurants(plan_id);

-- Restaurant Users
CREATE INDEX IF NOT EXISTS idx_restaurant_users_email ON public.restaurant_users(user_email);
CREATE INDEX IF NOT EXISTS idx_restaurant_users_restaurant ON public.restaurant_users(restaurant_id);

-- Mesas
CREATE INDEX IF NOT EXISTS idx_mesas_restaurant ON public.mesas(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_mesas_qr_token ON public.mesas(qr_token);
CREATE INDEX IF NOT EXISTS idx_mesas_active ON public.mesas(restaurant_id, is_active) WHERE is_active = true;

-- Tables
CREATE INDEX IF NOT EXISTS idx_tables_restaurant ON public.tables(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_tables_qr_token ON public.tables(qr_token);

-- Menu Categories
CREATE INDEX IF NOT EXISTS idx_menu_categories_restaurant ON public.menu_categories(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_categories_position ON public.menu_categories(restaurant_id, position);

-- Menu Items
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON public.menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON public.menu_items(category_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_alerta_stock ON public.menu_items(restaurant_id, alerta_stock) WHERE alerta_stock = true;
CREATE INDEX IF NOT EXISTS idx_menu_items_stock_status ON public.menu_items(restaurant_id, stock_status) WHERE stock_status = 'soldout';

-- Productos
CREATE INDEX IF NOT EXISTS idx_productos_restaurant ON public.productos(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_productos_available ON public.productos(restaurant_id, is_available) WHERE is_available = true;

-- Pedidos
CREATE INDEX IF NOT EXISTS idx_pedidos_restaurant ON public.pedidos(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_mesa ON public.pedidos(mesa_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_status ON public.pedidos(status, created_at);
CREATE INDEX IF NOT EXISTS idx_pedidos_flow_order_id ON public.pedidos(flow_order_id) WHERE flow_order_id IS NOT NULL;

-- Pedido Items
CREATE INDEX IF NOT EXISTS idx_pedido_items_pedido ON public.pedido_items(pedido_id);
CREATE INDEX IF NOT EXISTS idx_pedido_items_producto ON public.pedido_items(producto_id);

-- Orders
CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON public.orders(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_orders_table ON public.orders(table_id);
CREATE INDEX IF NOT EXISTS idx_orders_session ON public.orders(session_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status, created_at);

-- Order Items
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_menu_item ON public.order_items(menu_item_id);

-- Pagos
CREATE INDEX IF NOT EXISTS idx_pagos_pedido ON public.pagos(pedido_id);
CREATE INDEX IF NOT EXISTS idx_pagos_restaurant ON public.pagos(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_pagos_fecha ON public.pagos(fecha DESC);

-- Pagos Parciales
CREATE INDEX IF NOT EXISTS idx_pagos_parciales_pedido ON public.pagos_parciales(pedido_id);
CREATE INDEX IF NOT EXISTS idx_pagos_parciales_flow_order ON public.pagos_parciales(flow_order_id);
CREATE INDEX IF NOT EXISTS idx_pagos_parciales_estado ON public.pagos_parciales(estado, created_at);

-- Chat Sessions
CREATE INDEX IF NOT EXISTS idx_chat_sessions_restaurant ON public.chat_sessions(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_table ON public.chat_sessions(table_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_status ON public.chat_sessions(status);

-- Chat Messages
CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON public.chat_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created ON public.chat_messages(created_at DESC);

-- Mesero State
CREATE INDEX IF NOT EXISTS idx_mesero_state_restaurant ON public.mesero_state(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_mesero_state_waiter ON public.mesero_state(waiter_id);

-- Table Assignments Log
CREATE INDEX IF NOT EXISTS idx_table_assignments_log_restaurant ON public.table_assignments_log(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_table_assignments_log_created ON public.table_assignments_log(created_at DESC);

-- Reservations
CREATE INDEX IF NOT EXISTS idx_reservations_restaurant ON public.reservations(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_reservations_date ON public.reservations(reservation_date, reservation_time);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON public.reservations(status);

-- Audit Logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_restaurant_id ON public.audit_logs(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_severity ON public.audit_logs(severity);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_restaurant_created ON public.audit_logs(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON public.audit_logs(user_id, created_at DESC);

-- System Alerts
CREATE INDEX IF NOT EXISTS idx_system_alerts_severity ON public.system_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_system_alerts_type ON public.system_alerts(type);
CREATE INDEX IF NOT EXISTS idx_system_alerts_restaurant_id ON public.system_alerts(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_system_alerts_resolved ON public.system_alerts(resolved);
CREATE INDEX IF NOT EXISTS idx_system_alerts_created_at ON public.system_alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_alerts_severity_created ON public.system_alerts(severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_alerts_restaurant_created ON public.system_alerts(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_alerts_unresolved ON public.system_alerts(resolved, severity, created_at DESC) WHERE resolved = false;

-- Intent Events
CREATE INDEX IF NOT EXISTS idx_intent_events_restaurant ON public.intent_events(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_intent_events_table ON public.intent_events(table_id);
CREATE INDEX IF NOT EXISTS idx_intent_events_conversation ON public.intent_events(conversation_id);
CREATE INDEX IF NOT EXISTS idx_intent_events_intent ON public.intent_events(detected_intent);
CREATE INDEX IF NOT EXISTS idx_intent_events_created ON public.intent_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_intent_events_restaurant_table_created ON public.intent_events(restaurant_id, table_id, created_at DESC);

-- Users MFA
CREATE INDEX IF NOT EXISTS idx_users_mfa_user_id ON public.users_mfa(user_id);
CREATE INDEX IF NOT EXISTS idx_users_mfa_enabled ON public.users_mfa(mfa_enabled);

-- Conciliacion Diaria
CREATE INDEX IF NOT EXISTS idx_conciliacion_restaurant_fecha ON public.conciliacion_diaria(restaurant_id, fecha);

-- ============================================
-- 12. FUNCIONES
-- ============================================

-- 12.1. Función para actualizar stock_status automáticamente
CREATE OR REPLACE FUNCTION public.update_stock_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Actualizar stock_status basado en stock_quantity
  IF NEW.stock_quantity IS NULL OR NEW.stock_quantity <= 0 THEN
    NEW.stock_status := 'soldout';
    NEW.is_available := false;
  ELSIF NEW.stock_minimo > 0 AND NEW.stock_quantity < NEW.stock_minimo THEN
    NEW.stock_status := 'low';
    NEW.alerta_stock := true;
  ELSE
    NEW.stock_status := 'available';
    NEW.alerta_stock := false;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 12.2. Función para decrementar stock de forma segura
CREATE OR REPLACE FUNCTION public.decrement_stock(
  producto_id UUID,
  cantidad_a_decrementar INT
)
RETURNS TABLE(
  exito BOOLEAN,
  stock_anterior INT,
  stock_nuevo INT,
  mensaje TEXT
) AS $$
DECLARE
  stock_actual INT;
BEGIN
  -- Obtener stock actual
  SELECT stock_quantity INTO stock_actual
  FROM public.menu_items
  WHERE id = producto_id;

  -- Si no existe el producto
  IF stock_actual IS NULL AND NOT EXISTS (SELECT 1 FROM public.menu_items WHERE id = producto_id) THEN
    RETURN QUERY SELECT false, NULL::INT, NULL::INT, 'Producto no encontrado'::TEXT;
    RETURN;
  END IF;

  -- Si stock_quantity es NULL, no se controla stock
  IF stock_actual IS NULL THEN
    RETURN QUERY SELECT true, NULL::INT, NULL::INT, 'Stock no controlado'::TEXT;
    RETURN;
  END IF;

  -- Validar que hay stock suficiente
  IF stock_actual < cantidad_a_decrementar THEN
    RETURN QUERY SELECT 
      false, 
      stock_actual, 
      stock_actual, 
      format('Stock insuficiente: disponible %s, solicitado %s', stock_actual, cantidad_a_decrementar)::TEXT;
    RETURN;
  END IF;

  -- Decrementar stock de forma atómica
  UPDATE public.menu_items
  SET stock_quantity = stock_quantity - cantidad_a_decrementar
  WHERE id = producto_id AND stock_quantity >= cantidad_a_decrementar;

  -- Verificar que se actualizó (previene race conditions)
  IF NOT FOUND THEN
    -- Obtener stock actualizado
    SELECT stock_quantity INTO stock_actual
    FROM public.menu_items
    WHERE id = producto_id;
    
    RETURN QUERY SELECT 
      false, 
      stock_actual, 
      stock_actual, 
      format('Stock insuficiente (otro pedido puede haberlo consumido): disponible %s', stock_actual)::TEXT;
    RETURN;
  END IF;

  -- Retornar éxito con stock actualizado
  SELECT stock_quantity INTO stock_actual
  FROM public.menu_items
  WHERE id = producto_id;

  RETURN QUERY SELECT true, stock_actual + cantidad_a_decrementar, stock_actual, 'Stock decrementado correctamente'::TEXT;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 13. TRIGGERS
-- ============================================

-- 13.1. Trigger para actualizar stock_status
DROP TRIGGER IF EXISTS trigger_update_stock_status ON public.menu_items;

CREATE TRIGGER trigger_update_stock_status
  BEFORE INSERT OR UPDATE OF stock_quantity, stock_minimo ON public.menu_items
  FOR EACH ROW
  EXECUTE FUNCTION public.update_stock_status();

-- ============================================
-- 14. ROW LEVEL SECURITY (RLS)
-- ============================================

-- 14.1. Audit Logs
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their restaurant audit logs" ON public.audit_logs;
CREATE POLICY "Users can view their restaurant audit logs"
ON public.audit_logs
FOR SELECT
USING (
  restaurant_id IN (
    SELECT restaurant_id 
    FROM public.restaurant_users 
    WHERE user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
  OR auth.uid() IN (
    SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin'
  )
);

DROP POLICY IF EXISTS "Service can insert audit logs" ON public.audit_logs;
CREATE POLICY "Service can insert audit logs"
ON public.audit_logs
FOR INSERT
WITH CHECK (true);

-- 14.2. System Alerts
ALTER TABLE public.system_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service can insert system alerts" ON public.system_alerts;
CREATE POLICY "Service can insert system alerts"
ON public.system_alerts
FOR INSERT
WITH CHECK (true);

DROP POLICY IF EXISTS "Admins can view all alerts" ON public.system_alerts;
CREATE POLICY "Admins can view all alerts"
ON public.system_alerts
FOR SELECT
USING (
  auth.uid() IN (
    SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin'
  )
);

DROP POLICY IF EXISTS "Users can view their restaurant alerts" ON public.system_alerts;
CREATE POLICY "Users can view their restaurant alerts"
ON public.system_alerts
FOR SELECT
USING (
  restaurant_id IN (
    SELECT restaurant_id 
    FROM public.restaurant_users 
    WHERE user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
);

DROP POLICY IF EXISTS "Admins can update alerts" ON public.system_alerts;
CREATE POLICY "Admins can update alerts"
ON public.system_alerts
FOR UPDATE
USING (
  auth.uid() IN (
    SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin'
  )
);

-- 14.3. Users MFA
ALTER TABLE public.users_mfa ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own MFA" ON public.users_mfa;
CREATE POLICY "Users can view own MFA"
ON public.users_mfa
FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own MFA" ON public.users_mfa;
CREATE POLICY "Users can update own MFA"
ON public.users_mfa
FOR UPDATE
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own MFA" ON public.users_mfa;
CREATE POLICY "Users can insert own MFA"
ON public.users_mfa
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- ============================================
-- 15. COMENTARIOS
-- ============================================

COMMENT ON FUNCTION public.update_stock_status() IS 'Actualiza automáticamente stock_status y alerta_stock cuando cambia stock_quantity o stock_minimo.';
COMMENT ON FUNCTION public.decrement_stock(UUID, INT) IS 'Decrementa stock de un producto de forma segura y atómica. Previene condiciones de carrera. Retorna exito, stock_anterior, stock_nuevo y mensaje.';
COMMENT ON COLUMN public.menu_items.stock_minimo IS 'Nivel mínimo de stock. Cuando stock_quantity cae por debajo de este valor, se activa alerta_stock. Valor 0 significa que no se controla stock mínimo.';
COMMENT ON COLUMN public.menu_items.alerta_stock IS 'Indica si el producto está en nivel bajo de stock (stock_quantity < stock_minimo). Se actualiza automáticamente mediante triggers o lógica de aplicación.';
COMMENT ON COLUMN public.pedidos.total_original IS 'Total original del pedido sin propina';
COMMENT ON COLUMN public.pedidos.total_pagado IS 'Suma acumulada de todos los pagos realizados';
COMMENT ON COLUMN public.pedidos.saldos IS 'Array JSONB con historial de pagos: [{"persona": "nombre", "monto": 10000, "propina": 1000, "flow_id": "123", "fecha": "2024-01-01T12:00:00Z"}]';
COMMENT ON COLUMN public.pedidos.flow_order_id IS 'ID de la orden en Flow.cl para tracking de pagos';
COMMENT ON TABLE public.pagos_parciales IS 'Tabla auxiliar para rastrear pagos parciales antes de confirmación de Flow';
COMMENT ON COLUMN public.pagos_parciales.flow_order_id IS 'ID de la orden en Flow.cl';
COMMENT ON COLUMN public.pagos_parciales.estado IS 'Estado del pago: pending, confirmed, failed, cancelled';
COMMENT ON TABLE public.audit_logs IS 'Registro de eventos de auditoría del sistema MESA IA';
COMMENT ON TABLE public.system_alerts IS 'Sistema de alertas automáticas de MESA IA';
COMMENT ON TABLE public.intent_events IS 'Registra eventos de detección y ejecución de intenciones del Intent Engine';
COMMENT ON TABLE public.users_mfa IS 'Almacena información de autenticación de dos factores (MFA) para usuarios';

-- ============================================
-- FIN DEL SCRIPT
-- ============================================

