-- ============================================
-- MESA IA - RLS + Realtime Configuration
-- Fase 3 Punto 19 + Mejoras
-- ============================================
-- Este script configura Row Level Security (RLS) y Realtime
-- para todas las tablas del sistema MESA IA
-- SQL IDEMPOTENTE (puede ejecutarse múltiples veces)
-- ============================================

-- ============================================
-- 1. FUNCIÓN HELPER: Verificar acceso a restaurante
-- ============================================

-- Función que verifica si el usuario autenticado pertenece al restaurante
CREATE OR REPLACE FUNCTION public.user_has_restaurant_access(
  target_restaurant_id UUID
) RETURNS BOOLEAN AS $$
DECLARE
  user_email TEXT;
BEGIN
  -- Service role siempre tiene acceso
  IF current_setting('request.jwt.claims', true)::json->>'role' = 'service_role' THEN
    RETURN true;
  END IF;

  -- Verificar si el usuario está autenticado
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  -- Obtener email del usuario autenticado
  SELECT email INTO user_email
  FROM auth.users
  WHERE id = auth.uid();

  IF user_email IS NULL THEN
    RETURN false;
  END IF;

  -- Verificar si el usuario pertenece al restaurante
  RETURN EXISTS (
    SELECT 1
    FROM public.restaurant_users
    WHERE restaurant_id = target_restaurant_id
      AND user_email = user_email
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Función helper para restaurant_id TEXT (conversión UUID -> TEXT)
CREATE OR REPLACE FUNCTION public.user_has_restaurant_access_text(
  target_restaurant_id TEXT
) RETURNS BOOLEAN AS $$
DECLARE
  user_email TEXT;
BEGIN
  -- Service role siempre tiene acceso
  IF current_setting('request.jwt.claims', true)::json->>'role' = 'service_role' THEN
    RETURN true;
  END IF;

  -- Verificar si el usuario está autenticado
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  -- Obtener email del usuario autenticado
  SELECT email INTO user_email
  FROM auth.users
  WHERE id = auth.uid();

  IF user_email IS NULL THEN
    RETURN false;
  END IF;

  -- Verificar si el usuario pertenece al restaurante (comparación TEXT con UUID::TEXT)
  RETURN EXISTS (
    SELECT 1
    FROM public.restaurant_users ru
    WHERE ru.restaurant_id::TEXT = target_restaurant_id
      AND ru.user_email = user_email
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Función helper para obtener rol del usuario en restaurante
CREATE OR REPLACE FUNCTION public.user_restaurant_role(
  target_restaurant_id UUID
) RETURNS TEXT AS $$
DECLARE
  user_email TEXT;
  user_role TEXT;
BEGIN
  -- Service role siempre es 'admin'
  IF current_setting('request.jwt.claims', true)::json->>'role' = 'service_role' THEN
    RETURN 'admin';
  END IF;

  -- Verificar si el usuario está autenticado
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  -- Obtener email del usuario autenticado
  SELECT email INTO user_email
  FROM auth.users
  WHERE id = auth.uid();

  IF user_email IS NULL THEN
    RETURN NULL;
  END IF;

  -- Obtener rol del usuario en el restaurante
  SELECT role INTO user_role
  FROM public.restaurant_users
  WHERE restaurant_id = target_restaurant_id
    AND user_email = user_email;

  RETURN user_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 2. HABILITAR RLS EN TODAS LAS TABLAS
-- ============================================

ALTER TABLE IF EXISTS public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.restaurant_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.mesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.pedido_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.pagos_parciales ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.mesero_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.assignments_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.table_assignments_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.system_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.intent_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.users_mfa ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.conciliacion_diaria ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 3. POLICIES: PLANS (tabla global, solo lectura)
-- ============================================

DROP POLICY IF EXISTS "Plans are viewable by authenticated users" ON public.plans;
CREATE POLICY "Plans are viewable by authenticated users"
  ON public.plans FOR SELECT
  USING (auth.role() = 'authenticated' OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role');

-- ============================================
-- 4. POLICIES: RESTAURANTS
-- ============================================

DROP POLICY IF EXISTS "Restaurants are viewable by users with access" ON public.restaurants;
CREATE POLICY "Restaurants are viewable by users with access"
  ON public.restaurants FOR SELECT
  USING (
    public.user_has_restaurant_access(id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Restaurants are insertable by service role" ON public.restaurants;
CREATE POLICY "Restaurants are insertable by service role"
  ON public.restaurants FOR INSERT
  WITH CHECK (current_setting('request.jwt.claims', true)::json->>'role' = 'service_role');

DROP POLICY IF EXISTS "Restaurants are updatable by owners and managers" ON public.restaurants;
CREATE POLICY "Restaurants are updatable by owners and managers"
  ON public.restaurants FOR UPDATE
  USING (
    public.user_restaurant_role(id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Restaurants are deletable by service role only" ON public.restaurants;
CREATE POLICY "Restaurants are deletable by service role only"
  ON public.restaurants FOR DELETE
  USING (current_setting('request.jwt.claims', true)::json->>'role' = 'service_role');

-- ============================================
-- 5. POLICIES: RESTAURANT_USERS
-- ============================================

DROP POLICY IF EXISTS "Restaurant users are viewable by users with access" ON public.restaurant_users;
CREATE POLICY "Restaurant users are viewable by users with access"
  ON public.restaurant_users FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Restaurant users are insertable by owners and service role" ON public.restaurant_users;
CREATE POLICY "Restaurant users are insertable by owners and service role"
  ON public.restaurant_users FOR INSERT
  WITH CHECK (
    public.user_restaurant_role(restaurant_id) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Restaurant users are updatable by owners and service role" ON public.restaurant_users;
CREATE POLICY "Restaurant users are updatable by owners and service role"
  ON public.restaurant_users FOR UPDATE
  USING (
    public.user_restaurant_role(restaurant_id) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Restaurant users are deletable by owners and service role" ON public.restaurant_users;
CREATE POLICY "Restaurant users are deletable by owners and service role"
  ON public.restaurant_users FOR DELETE
  USING (
    public.user_restaurant_role(restaurant_id) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 6. POLICIES: MESAS (restaurant_id TEXT)
-- ============================================

DROP POLICY IF EXISTS "Mesas are viewable by users with access" ON public.mesas;
CREATE POLICY "Mesas are viewable by users with access"
  ON public.mesas FOR SELECT
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Mesas are insertable by owners and managers" ON public.mesas;
CREATE POLICY "Mesas are insertable by owners and managers"
  ON public.mesas FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Mesas are updatable by owners and managers" ON public.mesas;
CREATE POLICY "Mesas are updatable by owners and managers"
  ON public.mesas FOR UPDATE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Mesas are deletable by owners and managers" ON public.mesas;
CREATE POLICY "Mesas are deletable by owners and managers"
  ON public.mesas FOR DELETE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 7. POLICIES: TABLES (restaurant_id UUID)
-- ============================================

DROP POLICY IF EXISTS "Tables are viewable by users with access" ON public.tables;
CREATE POLICY "Tables are viewable by users with access"
  ON public.tables FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Tables are insertable by owners and managers" ON public.tables;
CREATE POLICY "Tables are insertable by owners and managers"
  ON public.tables FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Tables are updatable by owners and managers" ON public.tables;
CREATE POLICY "Tables are updatable by owners and managers"
  ON public.tables FOR UPDATE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Tables are deletable by owners and managers" ON public.tables;
CREATE POLICY "Tables are deletable by owners and managers"
  ON public.tables FOR DELETE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 8. POLICIES: MENU_CATEGORIES
-- ============================================

DROP POLICY IF EXISTS "Menu categories are viewable by users with access" ON public.menu_categories;
CREATE POLICY "Menu categories are viewable by users with access"
  ON public.menu_categories FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Menu categories are insertable by owners and managers" ON public.menu_categories;
CREATE POLICY "Menu categories are insertable by owners and managers"
  ON public.menu_categories FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Menu categories are updatable by owners and managers" ON public.menu_categories;
CREATE POLICY "Menu categories are updatable by owners and managers"
  ON public.menu_categories FOR UPDATE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Menu categories are deletable by owners and managers" ON public.menu_categories;
CREATE POLICY "Menu categories are deletable by owners and managers"
  ON public.menu_categories FOR DELETE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 9. POLICIES: MENU_ITEMS
-- ============================================

DROP POLICY IF EXISTS "Menu items are viewable by users with access" ON public.menu_items;
CREATE POLICY "Menu items are viewable by users with access"
  ON public.menu_items FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Menu items are insertable by owners and managers" ON public.menu_items;
CREATE POLICY "Menu items are insertable by owners and managers"
  ON public.menu_items FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Menu items are updatable by owners and managers" ON public.menu_items;
CREATE POLICY "Menu items are updatable by owners and managers"
  ON public.menu_items FOR UPDATE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Menu items are deletable by owners and managers" ON public.menu_items;
CREATE POLICY "Menu items are deletable by owners and managers"
  ON public.menu_items FOR DELETE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 10. POLICIES: PRODUCTOS (restaurant_id TEXT)
-- ============================================

DROP POLICY IF EXISTS "Productos are viewable by users with access" ON public.productos;
CREATE POLICY "Productos are viewable by users with access"
  ON public.productos FOR SELECT
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Productos are insertable by owners and managers" ON public.productos;
CREATE POLICY "Productos are insertable by owners and managers"
  ON public.productos FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Productos are updatable by owners and managers" ON public.productos;
CREATE POLICY "Productos are updatable by owners and managers"
  ON public.productos FOR UPDATE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Productos are deletable by owners and managers" ON public.productos;
CREATE POLICY "Productos are deletable by owners and managers"
  ON public.productos FOR DELETE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 11. POLICIES: PEDIDOS (restaurant_id TEXT)
-- ============================================

DROP POLICY IF EXISTS "Pedidos are viewable by users with access" ON public.pedidos;
CREATE POLICY "Pedidos are viewable by users with access"
  ON public.pedidos FOR SELECT
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pedidos are insertable by users with access" ON public.pedidos;
CREATE POLICY "Pedidos are insertable by users with access"
  ON public.pedidos FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access_text(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pedidos are updatable by owners and managers" ON public.pedidos;
CREATE POLICY "Pedidos are updatable by owners and managers"
  ON public.pedidos FOR UPDATE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pedidos are deletable by owners and service role" ON public.pedidos;
CREATE POLICY "Pedidos are deletable by owners and service role"
  ON public.pedidos FOR DELETE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 12. POLICIES: PEDIDO_ITEMS (acceso a través de pedido)
-- ============================================

DROP POLICY IF EXISTS "Pedido items are viewable by users with access to pedido" ON public.pedido_items;
CREATE POLICY "Pedido items are viewable by users with access to pedido"
  ON public.pedido_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = pedido_items.pedido_id
        AND public.user_has_restaurant_access_text(p.restaurant_id)
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pedido items are insertable by users with access to pedido" ON public.pedido_items;
CREATE POLICY "Pedido items are insertable by users with access to pedido"
  ON public.pedido_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = pedido_items.pedido_id
        AND public.user_has_restaurant_access_text(p.restaurant_id)
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pedido items are updatable by owners and managers" ON public.pedido_items;
CREATE POLICY "Pedido items are updatable by owners and managers"
  ON public.pedido_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = pedido_items.pedido_id
        AND public.user_has_restaurant_access_text(p.restaurant_id)
        AND public.user_restaurant_role(p.restaurant_id::UUID) IN ('owner', 'manager')
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pedido items are deletable by owners and managers" ON public.pedido_items;
CREATE POLICY "Pedido items are deletable by owners and managers"
  ON public.pedido_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = pedido_items.pedido_id
        AND public.user_has_restaurant_access_text(p.restaurant_id)
        AND public.user_restaurant_role(p.restaurant_id::UUID) IN ('owner', 'manager')
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 13. POLICIES: ORDERS
-- ============================================

DROP POLICY IF EXISTS "Orders are viewable by users with access" ON public.orders;
CREATE POLICY "Orders are viewable by users with access"
  ON public.orders FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Orders are insertable by users with access" ON public.orders;
CREATE POLICY "Orders are insertable by users with access"
  ON public.orders FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Orders are updatable by owners and managers" ON public.orders;
CREATE POLICY "Orders are updatable by owners and managers"
  ON public.orders FOR UPDATE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Orders are deletable by owners and service role" ON public.orders;
CREATE POLICY "Orders are deletable by owners and service role"
  ON public.orders FOR DELETE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 14. POLICIES: ORDER_ITEMS (acceso a través de order)
-- ============================================

DROP POLICY IF EXISTS "Order items are viewable by users with access to order" ON public.order_items;
CREATE POLICY "Order items are viewable by users with access to order"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND public.user_has_restaurant_access(o.restaurant_id)
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Order items are insertable by users with access to order" ON public.order_items;
CREATE POLICY "Order items are insertable by users with access to order"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND public.user_has_restaurant_access(o.restaurant_id)
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Order items are updatable by owners and managers" ON public.order_items;
CREATE POLICY "Order items are updatable by owners and managers"
  ON public.order_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND public.user_has_restaurant_access(o.restaurant_id)
        AND public.user_restaurant_role(o.restaurant_id) IN ('owner', 'manager')
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Order items are deletable by owners and managers" ON public.order_items;
CREATE POLICY "Order items are deletable by owners and managers"
  ON public.order_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND public.user_has_restaurant_access(o.restaurant_id)
        AND public.user_restaurant_role(o.restaurant_id) IN ('owner', 'manager')
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 15. POLICIES: PAGOS (restaurant_id TEXT)
-- ============================================

DROP POLICY IF EXISTS "Pagos are viewable by users with access" ON public.pagos;
CREATE POLICY "Pagos are viewable by users with access"
  ON public.pagos FOR SELECT
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pagos are insertable by owners and managers" ON public.pagos;
CREATE POLICY "Pagos are insertable by owners and managers"
  ON public.pagos FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pagos are updatable by owners and managers" ON public.pagos;
CREATE POLICY "Pagos are updatable by owners and managers"
  ON public.pagos FOR UPDATE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pagos are deletable by owners and service role" ON public.pagos;
CREATE POLICY "Pagos are deletable by owners and service role"
  ON public.pagos FOR DELETE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 16. POLICIES: PAGOS_PARCIALES (acceso a través de pedido)
-- ============================================

DROP POLICY IF EXISTS "Pagos parciales are viewable by users with access to pedido" ON public.pagos_parciales;
CREATE POLICY "Pagos parciales are viewable by users with access to pedido"
  ON public.pagos_parciales FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = pagos_parciales.pedido_id
        AND public.user_has_restaurant_access_text(p.restaurant_id)
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pagos parciales are insertable by users with access to pedido" ON public.pagos_parciales;
CREATE POLICY "Pagos parciales are insertable by users with access to pedido"
  ON public.pagos_parciales FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = pagos_parciales.pedido_id
        AND public.user_has_restaurant_access_text(p.restaurant_id)
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pagos parciales are updatable by owners and managers" ON public.pagos_parciales;
CREATE POLICY "Pagos parciales are updatable by owners and managers"
  ON public.pagos_parciales FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = pagos_parciales.pedido_id
        AND public.user_has_restaurant_access_text(p.restaurant_id)
        AND public.user_restaurant_role(p.restaurant_id::UUID) IN ('owner', 'manager')
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Pagos parciales are deletable by owners and service role" ON public.pagos_parciales;
CREATE POLICY "Pagos parciales are deletable by owners and service role"
  ON public.pagos_parciales FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = pagos_parciales.pedido_id
        AND public.user_has_restaurant_access_text(p.restaurant_id)
        AND public.user_restaurant_role(p.restaurant_id::UUID) = 'owner'
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 17. POLICIES: CHAT_SESSIONS
-- ============================================

DROP POLICY IF EXISTS "Chat sessions are viewable by users with access" ON public.chat_sessions;
CREATE POLICY "Chat sessions are viewable by users with access"
  ON public.chat_sessions FOR SELECT
  USING (
    (restaurant_id IS NULL OR public.user_has_restaurant_access(restaurant_id))
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Chat sessions are insertable by anyone authenticated" ON public.chat_sessions;
CREATE POLICY "Chat sessions are insertable by anyone authenticated"
  ON public.chat_sessions FOR INSERT
  WITH CHECK (
    auth.role() = 'authenticated'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Chat sessions are updatable by users with access" ON public.chat_sessions;
CREATE POLICY "Chat sessions are updatable by users with access"
  ON public.chat_sessions FOR UPDATE
  USING (
    (restaurant_id IS NULL OR public.user_has_restaurant_access(restaurant_id))
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 18. POLICIES: CHAT_MESSAGES (acceso a través de session)
-- ============================================

DROP POLICY IF EXISTS "Chat messages are viewable by users with access to session" ON public.chat_messages;
CREATE POLICY "Chat messages are viewable by users with access to session"
  ON public.chat_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_sessions cs
      WHERE cs.id = chat_messages.session_id
        AND (cs.restaurant_id IS NULL OR public.user_has_restaurant_access(cs.restaurant_id))
    )
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Chat messages are insertable by anyone authenticated" ON public.chat_messages;
CREATE POLICY "Chat messages are insertable by anyone authenticated"
  ON public.chat_messages FOR INSERT
  WITH CHECK (
    auth.role() = 'authenticated'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 19. POLICIES: MESERO_STATE
-- ============================================

DROP POLICY IF EXISTS "Mesero state is viewable by users with access" ON public.mesero_state;
CREATE POLICY "Mesero state is viewable by users with access"
  ON public.mesero_state FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Mesero state is insertable by owners and managers" ON public.mesero_state;
CREATE POLICY "Mesero state is insertable by owners and managers"
  ON public.mesero_state FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Mesero state is updatable by owners and managers" ON public.mesero_state;
CREATE POLICY "Mesero state is updatable by owners and managers"
  ON public.mesero_state FOR UPDATE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Mesero state is deletable by owners and service role" ON public.mesero_state;
CREATE POLICY "Mesero state is deletable by owners and service role"
  ON public.mesero_state FOR DELETE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 20. POLICIES: ASSIGNMENTS_CONFIG
-- ============================================

DROP POLICY IF EXISTS "Assignments config is viewable by users with access" ON public.assignments_config;
CREATE POLICY "Assignments config is viewable by users with access"
  ON public.assignments_config FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Assignments config is insertable by owners and service role" ON public.assignments_config;
CREATE POLICY "Assignments config is insertable by owners and service role"
  ON public.assignments_config FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Assignments config is updatable by owners and service role" ON public.assignments_config;
CREATE POLICY "Assignments config is updatable by owners and service role"
  ON public.assignments_config FOR UPDATE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Assignments config is deletable by owners and service role" ON public.assignments_config;
CREATE POLICY "Assignments config is deletable by owners and service role"
  ON public.assignments_config FOR DELETE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) = 'owner'
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 21. POLICIES: TABLE_ASSIGNMENTS_LOG
-- ============================================

DROP POLICY IF EXISTS "Table assignments log is viewable by users with access" ON public.table_assignments_log;
CREATE POLICY "Table assignments log is viewable by users with access"
  ON public.table_assignments_log FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Table assignments log is insertable by owners and managers" ON public.table_assignments_log;
CREATE POLICY "Table assignments log is insertable by owners and managers"
  ON public.table_assignments_log FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 22. POLICIES: RESERVATIONS
-- ============================================

DROP POLICY IF EXISTS "Reservations are viewable by users with access" ON public.reservations;
CREATE POLICY "Reservations are viewable by users with access"
  ON public.reservations FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Reservations are insertable by users with access" ON public.reservations;
CREATE POLICY "Reservations are insertable by users with access"
  ON public.reservations FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Reservations are updatable by owners and managers" ON public.reservations;
CREATE POLICY "Reservations are updatable by owners and managers"
  ON public.reservations FOR UPDATE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Reservations are deletable by owners and managers" ON public.reservations;
CREATE POLICY "Reservations are deletable by owners and managers"
  ON public.reservations FOR DELETE
  USING (
    public.user_has_restaurant_access(restaurant_id)
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 23. POLICIES: AUDIT_LOGS
-- ============================================

DROP POLICY IF EXISTS "Audit logs are viewable by users with access" ON public.audit_logs;
CREATE POLICY "Audit logs are viewable by users with access"
  ON public.audit_logs FOR SELECT
  USING (
    (restaurant_id IS NULL OR public.user_has_restaurant_access(restaurant_id))
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Audit logs are insertable by service role" ON public.audit_logs;
CREATE POLICY "Audit logs are insertable by service role"
  ON public.audit_logs FOR INSERT
  WITH CHECK (current_setting('request.jwt.claims', true)::json->>'role' = 'service_role');

-- ============================================
-- 24. POLICIES: SYSTEM_ALERTS
-- ============================================

DROP POLICY IF EXISTS "System alerts are viewable by users with access" ON public.system_alerts;
CREATE POLICY "System alerts are viewable by users with access"
  ON public.system_alerts FOR SELECT
  USING (
    (restaurant_id IS NULL OR public.user_has_restaurant_access(restaurant_id))
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "System alerts are insertable by service role" ON public.system_alerts;
CREATE POLICY "System alerts are insertable by service role"
  ON public.system_alerts FOR INSERT
  WITH CHECK (current_setting('request.jwt.claims', true)::json->>'role' = 'service_role');

DROP POLICY IF EXISTS "System alerts are updatable by owners and managers" ON public.system_alerts;
CREATE POLICY "System alerts are updatable by owners and managers"
  ON public.system_alerts FOR UPDATE
  USING (
    (restaurant_id IS NULL OR public.user_has_restaurant_access(restaurant_id))
    AND public.user_restaurant_role(restaurant_id) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 25. POLICIES: INTENT_EVENTS
-- ============================================

DROP POLICY IF EXISTS "Intent events are viewable by users with access" ON public.intent_events;
CREATE POLICY "Intent events are viewable by users with access"
  ON public.intent_events FOR SELECT
  USING (
    public.user_has_restaurant_access(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Intent events are insertable by service role" ON public.intent_events;
CREATE POLICY "Intent events are insertable by service role"
  ON public.intent_events FOR INSERT
  WITH CHECK (current_setting('request.jwt.claims', true)::json->>'role' = 'service_role');

-- ============================================
-- 26. POLICIES: USERS_MFA
-- ============================================

DROP POLICY IF EXISTS "Users can view own MFA" ON public.users_mfa;
CREATE POLICY "Users can view own MFA"
  ON public.users_mfa FOR SELECT
  USING (
    auth.uid() = user_id
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Users can insert own MFA" ON public.users_mfa;
CREATE POLICY "Users can insert own MFA"
  ON public.users_mfa FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Users can update own MFA" ON public.users_mfa;
CREATE POLICY "Users can update own MFA"
  ON public.users_mfa FOR UPDATE
  USING (
    auth.uid() = user_id
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Users can delete own MFA" ON public.users_mfa;
CREATE POLICY "Users can delete own MFA"
  ON public.users_mfa FOR DELETE
  USING (
    auth.uid() = user_id
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 27. POLICIES: CONCILIACION_DIARIA (restaurant_id TEXT)
-- ============================================

DROP POLICY IF EXISTS "Conciliacion diaria is viewable by users with access" ON public.conciliacion_diaria;
CREATE POLICY "Conciliacion diaria is viewable by users with access"
  ON public.conciliacion_diaria FOR SELECT
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Conciliacion diaria is insertable by owners and managers" ON public.conciliacion_diaria;
CREATE POLICY "Conciliacion diaria is insertable by owners and managers"
  ON public.conciliacion_diaria FOR INSERT
  WITH CHECK (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Conciliacion diaria is updatable by owners and managers" ON public.conciliacion_diaria;
CREATE POLICY "Conciliacion diaria is updatable by owners and managers"
  ON public.conciliacion_diaria FOR UPDATE
  USING (
    public.user_has_restaurant_access_text(restaurant_id)
    AND public.user_restaurant_role(restaurant_id::UUID) IN ('owner', 'manager')
    OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
  );

-- ============================================
-- 28. REALTIME: Configurar publicación
-- ============================================

-- Asegurar que las tablas estén en la publicación de Realtime
-- Usando bloques DO $$ para manejar errores de duplicado (idempotente)

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.pedidos;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.pedido_items;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.pagos;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.pagos_parciales;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.mesero_state;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.table_assignments_log;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_sessions;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.system_alerts;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================
-- 29. CHECKS: Verificación de configuración
-- ============================================

-- Verificar tablas con RLS activo
DO $$
DECLARE
  rls_count INTEGER;
  expected_tables TEXT[] := ARRAY[
    'plans', 'restaurants', 'restaurant_users', 'mesas', 'tables',
    'menu_categories', 'menu_items', 'productos', 'pedidos', 'pedido_items',
    'orders', 'order_items', 'pagos', 'pagos_parciales', 'chat_sessions',
    'chat_messages', 'mesero_state', 'assignments_config', 'table_assignments_log',
    'reservations', 'audit_logs', 'system_alerts', 'intent_events', 'users_mfa',
    'conciliacion_diaria'
  ];
  table_name TEXT;
BEGIN
  RAISE NOTICE '=== VERIFICACIÓN DE RLS ===';
  
  FOREACH table_name IN ARRAY expected_tables
  LOOP
    SELECT COUNT(*) INTO rls_count
    FROM pg_tables t
    JOIN pg_class c ON c.relname = t.tablename
    WHERE t.schemaname = 'public'
      AND t.tablename = table_name
      AND c.relrowsecurity = true;
    
    IF rls_count > 0 THEN
      RAISE NOTICE '✅ RLS activo en: %', table_name;
    ELSE
      RAISE WARNING '⚠️  RLS NO activo en: %', table_name;
    END IF;
  END LOOP;
  
  RAISE NOTICE '=== FIN VERIFICACIÓN RLS ===';
END $$;

-- Verificar policies creadas
DO $$
DECLARE
  policy_count INTEGER;
BEGIN
  RAISE NOTICE '=== VERIFICACIÓN DE POLICIES ===';
  
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public';
  
  RAISE NOTICE 'Total de policies creadas: %', policy_count;
  
  RAISE NOTICE '=== FIN VERIFICACIÓN POLICIES ===';
END $$;

-- Verificar tablas en Realtime
DO $$
DECLARE
  realtime_tables TEXT[] := ARRAY[
    'pedidos', 'pedido_items', 'pagos', 'pagos_parciales',
    'mesero_state', 'table_assignments_log', 'chat_messages',
    'chat_sessions', 'system_alerts'
  ];
  table_name TEXT;
  is_in_realtime BOOLEAN;
BEGIN
  RAISE NOTICE '=== VERIFICACIÓN DE REALTIME ===';
  
  FOREACH table_name IN ARRAY realtime_tables
  LOOP
    SELECT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = table_name
    ) INTO is_in_realtime;
    
    IF is_in_realtime THEN
      RAISE NOTICE '✅ Realtime activo en: %', table_name;
    ELSE
      RAISE WARNING '⚠️  Realtime NO activo en: %', table_name;
    END IF;
  END LOOP;
  
  RAISE NOTICE '=== FIN VERIFICACIÓN REALTIME ===';
END $$;

-- ============================================
-- FIN DE LA MIGRACIÓN
-- ============================================

