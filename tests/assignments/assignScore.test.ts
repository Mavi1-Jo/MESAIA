/**
 * Pruebas unitarias para lib/assignLogic.ts
 * 
 * Verifica el correcto funcionamiento del algoritmo de cálculo de score
 * para asignación inteligente de mesas a meseros.
 */
import { computeScore, type WaiterState, type AssignmentConfig } from '@/lib/assignLogic';

describe('assignLogic - computeScore', () => {
  const defaultConfig: AssignmentConfig = {
    max_tables_per_waiter: 8,
    max_customers_per_waiter: 40,
    critical_load_threshold: 0.85,
    warning_load_threshold: 0.7,
  };

  describe('Restricciones duras', () => {
    it('debe retornar score negativo cuando supera el máximo de clientes', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 3,
        current_customers: 35,
        avg_service_time_minutes: 10,
      };

      const result = computeScore(waiter, defaultConfig, 10); // 35 + 10 = 45 > 40

      expect(result.score).toBe(-999);
      expect(result.reason).toBe('supera_max_customers');
      expect(result.risk).toBe('high');
    });

    it('debe permitir asignación cuando está dentro del límite', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 3,
        current_customers: 30,
        avg_service_time_minutes: 10,
      };

      const result = computeScore(waiter, defaultConfig, 5); // 30 + 5 = 35 <= 40

      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.reason).toBeNull();
    });
  });

  describe('Cálculo de score base', () => {
    it('debe calcular score alto para mesero con poca carga', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        waiter_name: 'Juan',
        current_tables: 1,
        current_customers: 5,
        avg_service_time_minutes: 8,
        is_overloaded: false,
      };

      const result = computeScore(waiter, defaultConfig, 4);

      expect(result.score).toBeGreaterThan(70);
      expect(result.risk).toBe('low');
    });

    it('debe calcular score bajo para mesero con mucha carga', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 7,
        current_customers: 35,
        avg_service_time_minutes: 18,
        is_overloaded: false,
      };

      const result = computeScore(waiter, defaultConfig, 3);

      expect(result.score).toBeLessThan(50);
      expect(result.risk).toBe('high');
    });

    it('debe penalizar meseros sobrecargados', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 3,
        current_customers: 15,
        avg_service_time_minutes: 10,
        is_overloaded: true,
      };

      const result = computeScore(waiter, defaultConfig, 2);

      // El score debe ser menor debido a la penalización por sobrecarga
      expect(result.score).toBeLessThan(60);
    });
  });

  describe('Bonus por zona preferida', () => {
    it('debe dar bonus cuando la zona coincide', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 3,
        current_customers: 15,
        avg_service_time_minutes: 10,
        zone: 'terraza',
      };

      const resultWithZone = computeScore(waiter, defaultConfig, 2, 'terraza');
      const resultWithoutZone = computeScore(waiter, defaultConfig, 2);

      expect(resultWithZone.score).toBeGreaterThan(resultWithoutZone.score);
      expect(resultWithZone.score - resultWithoutZone.score).toBeGreaterThanOrEqual(10);
    });

    it('no debe dar bonus cuando la zona no coincide', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 3,
        current_customers: 15,
        avg_service_time_minutes: 10,
        zone: 'interior',
      };

      const result = computeScore(waiter, defaultConfig, 2, 'terraza');

      // No debe haber diferencia significativa
      expect(result.score).toBeLessThan(100);
    });
  });

  describe('Normalización de score', () => {
    it('debe mantener score entre 0 y 100', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 0,
        current_customers: 0,
        avg_service_time_minutes: 5,
      };

      const result = computeScore(waiter, defaultConfig, 1);

      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    });
  });

  describe('Estimación de riesgo', () => {
    it('debe marcar riesgo alto cuando carga proyectada >= critical_load_threshold', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 5,
        current_customers: 30,
        avg_service_time_minutes: 10,
      };

      const result = computeScore(waiter, defaultConfig, 5); // 30 + 5 = 35, 35/40 = 0.875 >= 0.85

      expect(result.risk).toBe('high');
      expect(result.projectedLoadAfter).toBeGreaterThanOrEqual(0.85);
    });

    it('debe marcar riesgo medio cuando carga proyectada >= warning_load_threshold', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 4,
        current_customers: 25,
        avg_service_time_minutes: 10,
      };

      const result = computeScore(waiter, defaultConfig, 4); // 25 + 4 = 29, 29/40 = 0.725 >= 0.7

      expect(result.risk).toBe('medium');
      expect(result.projectedLoadAfter).toBeGreaterThanOrEqual(0.7);
      expect(result.projectedLoadAfter).toBeLessThan(0.85);
    });

    it('debe marcar riesgo bajo cuando carga proyectada < warning_load_threshold', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 2,
        current_customers: 10,
        avg_service_time_minutes: 10,
      };

      const result = computeScore(waiter, defaultConfig, 5); // 10 + 5 = 15, 15/40 = 0.375 < 0.7

      expect(result.risk).toBe('low');
      expect(result.projectedLoadAfter).toBeLessThan(0.7);
    });
  });

  describe('Valores por defecto', () => {
    it('debe usar valores por defecto cuando faltan campos opcionales', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 0,
        current_customers: 0,
        // avg_service_time_minutes no está definido
      };

      const result = computeScore(waiter, defaultConfig, 1);

      // Debe calcular sin errores usando valores por defecto
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    });

    it('debe manejar configuración personalizada', () => {
      const customConfig: AssignmentConfig = {
        max_tables_per_waiter: 10,
        max_customers_per_waiter: 50,
        critical_load_threshold: 0.90,
        warning_load_threshold: 0.75,
      };

      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 5,
        current_customers: 30,
        avg_service_time_minutes: 12,
      };

      const result = computeScore(waiter, customConfig, 5);

      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.projectedLoadAfter).toBe((30 + 5) / 50); // 0.7
      expect(result.risk).toBe('low'); // 0.7 < 0.75
    });
  });

  describe('Casos extremos', () => {
    it('debe manejar mesero sin mesas ni clientes', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 0,
        current_customers: 0,
        avg_service_time_minutes: 10,
      };

      const result = computeScore(waiter, defaultConfig, 1);

      expect(result.score).toBeGreaterThan(80); // Debe tener score muy alto
      expect(result.risk).toBe('low');
    });

    it('debe manejar tiempo de servicio muy alto', () => {
      const waiter: WaiterState = {
        waiter_id: 'waiter-1',
        current_tables: 3,
        current_customers: 15,
        avg_service_time_minutes: 30, // Muy alto
      };

      const result = computeScore(waiter, defaultConfig, 2);

      // Debe penalizar pero no romper
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    });
  });
});

