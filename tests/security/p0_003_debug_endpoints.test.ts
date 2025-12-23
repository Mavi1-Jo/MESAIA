// tests/security/p0_003_debug_endpoints.test.ts
// P0-003: No debe existir endpoint debug expuesto en producción
// REGLA: Cualquier endpoint debug debe ser eliminado. NO se permiten excepciones.

import { scanForFilePattern } from "../_utils/repoScan";
import { existsSync } from "fs";

describe("P0-003: Endpoints debug no expuestos en producción", () => {
  test("NO debe existir ningún endpoint debug en app/api/**", async () => {
    // Buscar todos los patrones posibles de endpoints debug
    const patterns = [
      "app/api/**/debug/**/route.*",
      "app/api/**/_debug/**/route.*",
      "app/api/debug/**/route.*",
      "app/api/_debug/**/route.*",
    ];

    const allDebugRoutes: string[] = [];
    
    for (const pattern of patterns) {
      const routes = await scanForFilePattern(pattern);
      allDebugRoutes.push(...routes);
    }

    // Eliminar duplicados
    const uniqueRoutes = [...new Set(allDebugRoutes)];

    console.log(`📋 Endpoints debug encontrados: ${uniqueRoutes.length}`);
    uniqueRoutes.forEach((route) => {
      console.error(`   ❌ ${route}`);
    });

    // FALLAR si encuentra cualquier endpoint debug
    if (uniqueRoutes.length > 0) {
      throw new Error(
        `Se encontraron ${uniqueRoutes.length} endpoint(s) debug que deben ser eliminados: ${uniqueRoutes.join(", ")}`
      );
    }

    expect(uniqueRoutes.length).toBe(0);
    console.log("✅ No se encontraron endpoints debug (correcto)");
  });

  test("Verificar que /api/debug/env NO existe", async () => {
    const debugEnv = await scanForFilePattern("app/api/debug/env/route.*");
    const directPath = "app/api/debug/env/route.ts";
    const directPathExists = existsSync(directPath);

    if (debugEnv.length > 0 || directPathExists) {
      throw new Error(
        `❌ /api/debug/env aún existe. Debe ser eliminado: ${debugEnv.join(", ") || directPath}`
      );
    }

    expect(debugEnv.length).toBe(0);
    expect(directPathExists).toBe(false);
    console.log("✅ /api/debug/env NO existe (correcto)");
  });

  test("Verificar que /api/_debug/whoami NO existe", async () => {
    const whoami = await scanForFilePattern("app/api/_debug/whoami/route.*");
    const directPath = "app/api/_debug/whoami/route.ts";
    const directPathExists = existsSync(directPath);

    if (whoami.length > 0 || directPathExists) {
      throw new Error(
        `❌ /api/_debug/whoami aún existe. Debe ser eliminado: ${whoami.join(", ") || directPath}`
      );
    }

    expect(whoami.length).toBe(0);
    expect(directPathExists).toBe(false);
    console.log("✅ /api/_debug/whoami NO existe (correcto)");
  });
});

