// scripts/scan-security.js
// Script para escanear el repositorio y generar reporte de seguridad

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

async function runSecurityScan() {
  console.log("🔍 Ejecutando escaneo de seguridad...\n");

  try {
    // Ejecutar tests de seguridad
    console.log("Ejecutando tests de seguridad...");
    const testOutput = execSync("npm run test:security:p0 -- --verbose", {
      encoding: "utf-8",
      stdio: "pipe",
    });

    console.log(testOutput);

    return {
      success: true,
      output: testOutput,
    };
  } catch (error) {
    return {
      success: false,
      output: error.stdout || error.message,
      error: error.stderr,
    };
  }
}

// Si se ejecuta directamente
if (require.main === module) {
  runSecurityScan()
    .then((result) => {
      if (result.success) {
        console.log("\n✅ Escaneo completado");
        process.exit(0);
      } else {
        console.error("\n❌ Escaneo falló");
        console.error(result.error);
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error("Error:", error);
      process.exit(1);
    });
}

module.exports = { runSecurityScan };

