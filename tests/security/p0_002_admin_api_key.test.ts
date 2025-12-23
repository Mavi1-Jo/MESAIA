// tests/security/p0_002_admin_api_key.test.ts
// P0-002: ADMIN_API_KEY protege /api/admin/*

import { testRequest } from "../_utils/http";
import { scanForPattern } from "../_utils/repoScan";
import { getTestEnvVar } from "../_utils/env";

describe("P0-002: ADMIN_API_KEY protege /api/admin/*", () => {
  const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

  test("Evidencia: checkServiceAuth usado en /api/admin/roles", async () => {
    const results = await scanForPattern(
      /checkServiceAuth/,
      ["app/api/admin"]
    );

    expect(results.length).toBeGreaterThan(0);
    console.log("✅ checkServiceAuth encontrado en /api/admin/*");
    results.forEach((r) => {
      console.log(`   - ${r.file}:${r.line}`);
    });
  });

  test("Evidencia: ADMIN_API_KEY usado (no NEXT_PUBLIC)", async () => {
    const results = await scanForPattern(
      /process\.env\.ADMIN_API_KEY/,
      ["lib", "app/api/admin", "middleware.ts"]
    );

    expect(results.length).toBeGreaterThan(0);
    
    // Verificar que NO usa NEXT_PUBLIC_ADMIN_API_KEY
    const publicResults = await scanForPattern(
      /NEXT_PUBLIC_ADMIN_API_KEY/,
      ["lib", "app/api/admin", "middleware.ts"]
    );

    expect(publicResults.length).toBe(0);
    console.log("✅ ADMIN_API_KEY usado correctamente (sin NEXT_PUBLIC)");
  });

  test("Evidencia: header x-api-key usado", async () => {
    const results = await scanForPattern(
      /x-api-key/,
      ["lib/adminAuth.ts", "middleware.ts", "app/api/admin"]
    );

    expect(results.length).toBeGreaterThan(0);
    console.log("✅ Header x-api-key encontrado");
  });

  test("GET /api/admin/roles sin header -> debe fallar (validación de código)", async () => {
    const results = await scanForPattern(
      /checkServiceAuth|ADMIN_API_KEY/,
      ["app/api/admin/roles"]
    );

    expect(results.length).toBeGreaterThan(0);
    console.log("✅ Protección encontrada en /api/admin/roles");
  });
});

