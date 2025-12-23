// /scripts/verify-api.js
// Script de verificación automática de endpoints principales
// Ejecutar con: npm run verify:api

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const ADMIN_API_KEY = process.env.ADMIN_API_KEY;

let passed = 0;
let failed = 0;
const errors = [];

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`✅ ${name}`);
  } catch (error) {
    failed++;
    errors.push({ name, error: error.message });
    console.error(`❌ ${name}: ${error.message}`);
  }
}

async function main() {
  console.log("🧪 Verificando endpoints de API...\n");
  console.log(`Base URL: ${BASE_URL}\n`);

  // Test 1: GET /api/admin/roles con x-api-key -> 200
  await test("GET /api/admin/roles con x-api-key -> 200", async () => {
    if (!ADMIN_API_KEY) {
      throw new Error("ADMIN_API_KEY no está configurada en el entorno");
    }
    const response = await fetch(`${BASE_URL}/api/admin/roles`, {
      headers: {
        "x-api-key": ADMIN_API_KEY,
      },
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Expected 200, got ${response.status}: ${text}`);
    }
    const data = await response.json();
    if (!data.ok) {
      throw new Error(`Expected ok: true, got ${JSON.stringify(data)}`);
    }
  });

  // Test 2: GET /api/admin/roles sin x-api-key -> 401/500
  await test("GET /api/admin/roles sin x-api-key -> 401/500", async () => {
    const response = await fetch(`${BASE_URL}/api/admin/roles`);
    if (response.ok) {
      throw new Error(`Expected 401/500, got ${response.status}`);
    }
    if (response.status !== 401 && response.status !== 500) {
      throw new Error(`Expected 401/500, got ${response.status}`);
    }
  });

  // Test 3: POST /api/assign-table sin sesión -> 401
  await test("POST /api/assign-table sin sesión -> 401", async () => {
    const response = await fetch(`${BASE_URL}/api/assign-table`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        restaurant_id: "test-id",
        table_number: "1",
      }),
    });
    if (response.ok) {
      throw new Error(`Expected 401, got ${response.status}`);
    }
    if (response.status !== 401) {
      const text = await response.text();
      throw new Error(`Expected 401, got ${response.status}: ${text}`);
    }
    const data = await response.json();
    if (!data.error && !data.message) {
      throw new Error("Expected error or message in response");
    }
  });

  // Resumen
  console.log("\n" + "=".repeat(50));
  console.log(`✅ Pasados: ${passed}`);
  console.log(`❌ Fallidos: ${failed}`);
  console.log("=".repeat(50) + "\n");

  if (failed > 0) {
    console.error("Errores detallados:");
    errors.forEach(({ name, error }) => {
      console.error(`  - ${name}: ${error}`);
    });
    process.exit(1);
  } else {
    console.log("🎉 Todos los tests pasaron!");
    process.exit(0);
  }
}

main().catch((error) => {
  console.error("Error fatal:", error);
  process.exit(1);
});

