/**
 * Lógica de asignación inteligente de mesas
 * 
 * Este módulo contiene el algoritmo de cálculo de score para asignar meseros a mesas.
 * El score considera múltiples factores como carga actual, tiempo de servicio,
 * zona preferida y límites de capacidad.
 */

export interface WaiterState {
  waiter_id: string;
  waiter_name?: string;
  current_tables: number;
  current_customers: number;
  avg_service_time_minutes?: number;
  zone?: string;
  is_overloaded?: boolean;
}

export interface AssignmentConfig {
  max_tables_per_waiter: number;
  max_customers_per_waiter: number;
  critical_load_threshold: number;
  warning_load_threshold: number;
}

export interface ScoreResult {
  score: number;
  reason: string | null;
  risk: 'low' | 'medium' | 'high';
  projectedLoadAfter: number;
}

/**
 * Calcula el score de asignación para un mesero específico
 * 
 * @param waiter - Estado actual del mesero
 * @param config - Configuración de asignación del restaurante
 * @param group_size - Tamaño del grupo de clientes a asignar
 * @param preferred_zone - Zona preferida (opcional)
 * @returns Resultado del cálculo de score con métricas y riesgo
 */
export function computeScore(
  waiter: WaiterState,
  config: AssignmentConfig,
  group_size: number,
  preferred_zone?: string
): ScoreResult {
  const base = 100;
  const maxTables = config.max_tables_per_waiter || 8;
  const maxCustomers = config.max_customers_per_waiter || 40;
  const expectedServiceTime = waiter.avg_service_time_minutes || 10;

  // Restricciones duras: si supera el máximo de clientes, score negativo
  if ((waiter.current_customers + group_size) > maxCustomers) {
    return {
      score: -999,
      reason: "supera_max_customers",
      risk: "high",
      projectedLoadAfter: (waiter.current_customers + group_size) / maxCustomers
    };
  }

  // Penalizaciones basadas en carga actual
  const penaltyTables = 30 * (waiter.current_tables / maxTables);
  const penaltyCustomers = 25 * (waiter.current_customers / maxCustomers);
  const penaltyTime = 20 * Math.min(1, expectedServiceTime / 20); // Cap a 20min
  const penaltyAlerts = waiter.is_overloaded ? 40 : 0;

  // Bonus por zona preferida
  const zoneBonus = preferred_zone && waiter.zone === preferred_zone ? 10 : 0;

  // Cálculo del score final
  let score = base - (penaltyTables + penaltyCustomers + penaltyTime + penaltyAlerts) + zoneBonus;

  // Normalizar score entre 0 y 100
  if (score < 0) score = 0;
  if (score > 100) score = 100;

  // Estimación de riesgo basada en carga proyectada
  const projectedLoadAfter = (waiter.current_customers + group_size) / maxCustomers;
  const risk: 'low' | 'medium' | 'high' = 
    projectedLoadAfter >= config.critical_load_threshold ? "high"
    : projectedLoadAfter >= config.warning_load_threshold ? "medium" 
    : "low";

  return {
    score,
    reason: null,
    risk,
    projectedLoadAfter
  };
}

