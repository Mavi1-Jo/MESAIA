-- ============================================
-- MESA IA - Fase 3 · Paso 3: Stock Inteligente
-- Agregar campos de stock mínimo y alertas
-- ============================================

-- NOTA: La tabla menu_items ya tiene los campos:
--   - stock_quantity (INT) - Cantidad de porciones disponibles
--   - stock_status (TEXT) - Estado: 'available', 'low', 'soldout'
--
-- Este script agrega campos adicionales para gestión avanzada de stock

-- ============================================
-- 1. Agregar campo stock_minimo
-- ============================================
-- stock_minimo: Nivel mínimo de stock antes de generar alertas
-- Si stock_quantity < stock_minimo → se activa alerta_stock
-- Valor por defecto: 0 (sin alerta por defecto)
ALTER TABLE public.menu_items
ADD COLUMN IF NOT EXISTS stock_minimo INT DEFAULT 0;

COMMENT ON COLUMN public.menu_items.stock_minimo IS 
  'Nivel mínimo de stock. Cuando stock_quantity cae por debajo de este valor, se activa alerta_stock. Valor 0 significa que no se controla stock mínimo.';

-- ============================================
-- 2. Agregar campo alerta_stock
-- ============================================
-- alerta_stock: Flag booleano que indica si el producto está en nivel bajo de stock
-- Se actualiza automáticamente cuando stock_quantity < stock_minimo
-- Útil para queries rápidas y notificaciones
ALTER TABLE public.menu_items
ADD COLUMN IF NOT EXISTS alerta_stock BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.menu_items.alerta_stock IS 
  'Indica si el producto está en nivel bajo de stock (stock_quantity < stock_minimo). Se actualiza automáticamente mediante triggers o lógica de aplicación.';

-- ============================================
-- 3. Índice para búsquedas rápidas de productos con alerta
-- ============================================
CREATE INDEX IF NOT EXISTS idx_menu_items_alerta_stock
  ON public.menu_items (restaurant_id, alerta_stock)
  WHERE alerta_stock = true;

COMMENT ON INDEX idx_menu_items_alerta_stock IS 
  'Índice para consultas rápidas de productos con stock bajo por restaurante. Útil para paneles de administración y alertas.';

-- ============================================
-- 4. Índice para búsquedas de productos agotados
-- ============================================
CREATE INDEX IF NOT EXISTS idx_menu_items_stock_status
  ON public.menu_items (restaurant_id, stock_status)
  WHERE stock_status = 'soldout';

COMMENT ON INDEX idx_menu_items_stock_status IS 
  'Índice para consultas rápidas de productos agotados por restaurante.';

-- ============================================
-- 5. Función helper para actualizar stock_status automáticamente
-- ============================================
-- Esta función actualiza stock_status y alerta_stock basándose en stock_quantity
-- Se puede llamar después de cada actualización de stock_quantity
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

-- ============================================
-- 6. Trigger para actualizar stock_status automáticamente
-- ============================================
-- Este trigger se ejecuta antes de INSERT o UPDATE en menu_items
-- Mantiene stock_status y alerta_stock sincronizados con stock_quantity
DROP TRIGGER IF EXISTS trigger_update_stock_status ON public.menu_items;

CREATE TRIGGER trigger_update_stock_status
  BEFORE INSERT OR UPDATE OF stock_quantity, stock_minimo ON public.menu_items
  FOR EACH ROW
  EXECUTE FUNCTION public.update_stock_status();

COMMENT ON TRIGGER trigger_update_stock_status ON public.menu_items IS 
  'Actualiza automáticamente stock_status y alerta_stock cuando cambia stock_quantity o stock_minimo.';

-- ============================================
-- 7. Actualizar datos existentes
-- ============================================
-- Si ya hay productos en la base de datos, actualizar sus estados
UPDATE public.menu_items
SET 
  stock_status = CASE
    WHEN stock_quantity IS NULL OR stock_quantity <= 0 THEN 'soldout'
    WHEN stock_minimo > 0 AND stock_quantity < stock_minimo THEN 'low'
    ELSE 'available'
  END,
  alerta_stock = CASE
    WHEN stock_minimo > 0 AND stock_quantity < stock_minimo THEN true
    ELSE false
  END,
  is_available = CASE
    WHEN stock_quantity IS NULL OR stock_quantity <= 0 THEN false
    ELSE is_available
  END;

-- ============================================
-- 8. Función RPC para decrementar stock de forma segura
-- ============================================
-- Esta función permite decrementar stock de forma atómica,
-- previniendo condiciones de carrera (race conditions)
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

COMMENT ON FUNCTION public.decrement_stock IS 
  'Decrementa stock de un producto de forma segura y atómica. Previene condiciones de carrera. Retorna exito, stock_anterior, stock_nuevo y mensaje.';

-- ============================================
-- NOTAS IMPORTANTES
-- ============================================
-- 
-- 1. stock_quantity puede ser NULL: significa que no se controla stock para ese producto
-- 2. stock_minimo = 0: significa que no hay alerta de stock mínimo
-- 3. El trigger mantiene stock_status y alerta_stock sincronizados automáticamente
-- 4. Para decrementar stock de forma segura, usar la función RPC:
--    SELECT * FROM decrement_stock(producto_id, cantidad);
-- 5. Alternativamente, usar UPDATE con WHERE:
--    UPDATE menu_items 
--    SET stock_quantity = stock_quantity - cantidad
--    WHERE id = X AND stock_quantity >= cantidad
-- 6. Verificar rowCount > 0 para asegurar que el decremento fue exitoso















