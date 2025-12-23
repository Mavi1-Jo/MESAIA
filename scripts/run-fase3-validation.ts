// scripts/run-fase3-validation.ts
// Script principal para validar Fase 3 Punto 19 + mejoras

import { execSync, spawn } from "child_process";
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "fs";
import { join } from "path";

interface ValidationResult {
  section: string;
  status: "PASS" | "FAIL" | "WARN";
  evidence: string[];
  details?: any;
}

async function runFase3Validation(): Promise<void> {
  console.log("🔒 Validando Fase 3 Punto 19 + Mejoras...\n");

  const results: ValidationResult[] = [];
  let serverProcess: any = null;
  const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

  try {
    // A) Infra y env
    console.log("📋 A) Validando infraestructura y entorno...");
    results.push(...validateInfra());

    // B) Seguridad P0-001..P0-005
    console.log("\n📋 B) Validando seguridad P0-001..P0-005...");
    results.push(...await validateSecurity());

    // C) Funcionalidad core
    console.log("\n📋 C) Validando funcionalidad core...");
    
    // Activar test harness para tests
    process.env.TEST_MODE = "1";

    results.push(...await validateCoreFunctionality());

    // D) Mejoras
    console.log("\n📋 D) Validando mejoras...");
    results.push(...validateMejoras());

  } catch (error: any) {
    console.error("❌ Error durante validación:", error.message);
    results.push({
      section: "ERROR",
      status: "FAIL",
      evidence: [error.message],
    });
  } finally {
    // Limpiar
    if (serverProcess) {
      console.log("\n   Deteniendo servidor...");
      killProcess(serverProcess);
    }
    delete process.env.TEST_MODE;
    delete process.env.TEST_USER_EMAIL;
    delete process.env.TEST_RESTAURANT_ROLE;
  }

  // Generar reporte
  const reportPath = join(process.cwd(), "docs/FASE3_VALIDACION_FINAL.md");
  const reportDir = join(process.cwd(), "docs");
  
  if (!existsSync(reportDir)) {
    mkdirSync(reportDir, { recursive: true });
  }

  const report = generateReport(results);
  writeFileSync(reportPath, report, "utf-8");

  console.log(`\n✅ Reporte generado: ${reportPath}`);

  // Resumen
  const passCount = results.filter((r) => r.status === "PASS").length;
  const failCount = results.filter((r) => r.status === "FAIL").length;
  const warnCount = results.filter((r) => r.status === "WARN").length;

  console.log(`\n📊 Resumen:`);
  console.log(`   ✅ PASS: ${passCount}`);
  console.log(`   ❌ FAIL: ${failCount}`);
  console.log(`   ⚠️  WARN: ${warnCount}`);

  const allPass = failCount === 0;
  console.log(`\n${allPass ? "✅" : "❌"} FASE 3 PUNTO 19 + MEJORAS: ${allPass ? "OK" : "NO OK"}`);

  if (!allPass) {
    process.exit(1);
  }
}

function validateInfra(): ValidationResult[] {
  const results: ValidationResult[] = [];

  // A1) .env.local y ADMIN_API_KEY
  const envLocal = existsSync(".env.local");
  let adminKey = process.env.ADMIN_API_KEY;
  
  // Si no está en process.env, intentar leer de .env.local
  if (!adminKey && envLocal) {
    try {
      const envContent = readFileSync(".env.local", "utf-8");
      const match = envContent.match(/ADMIN_API_KEY=(.+)/);
      if (match) {
        adminKey = match[1].trim();
      }
    } catch {
      // Ignorar errores
    }
  }

  results.push({
    section: "A1",
    status: envLocal && adminKey ? "PASS" : "FAIL",
    evidence: [
      envLocal ? "✅ .env.local existe" : "❌ .env.local NO existe",
      adminKey ? "✅ ADMIN_API_KEY presente" : "❌ ADMIN_API_KEY NO presente (verificar .env.local)",
    ],
  });

  // A2) Proxy/Middleware protegido (Next.js 16 usa proxy.ts)
  const proxyFile = "proxy.ts";
  if (existsSync(proxyFile)) {
    const content = readFileSync(proxyFile, "utf-8");
    const hasXApiKey = content.includes("x-api-key");
    const hasAdminProtection = content.includes("/api/admin");

    results.push({
      section: "A2",
      status: hasXApiKey && hasAdminProtection ? "PASS" : "FAIL",
      evidence: [
        hasXApiKey ? "✅ Proxy valida x-api-key" : "❌ Proxy NO valida x-api-key",
        hasAdminProtection ? "✅ Proxy protege /api/admin" : "❌ Proxy NO protege /api/admin",
      ],
    });
  } else {
    results.push({
      section: "A2",
      status: "WARN",
      evidence: ["⚠️  proxy.ts no existe"],
    });
  }

  return results;
}

async function validateSecurity(): Promise<ValidationResult[]> {
  const results: ValidationResult[] = [];

  try {
    // Leer reporte de seguridad existente
    const reportPath = join(process.cwd(), "docs/seguridad/VALIDACION_P0_001_A_P0_005.md");
    if (existsSync(reportPath)) {
      const reportContent = readFileSync(reportPath, "utf-8");
      
      // Parsear estado de cada P0 del reporte
      const p0Patterns = [
        { name: "P0-001", pattern: /## P0-001[\s\S]*?\*\*Estado:\*\* (✅ PASS|❌ FAIL|⚠️ WARN)/ },
        { name: "P0-002", pattern: /## P0-002[\s\S]*?\*\*Estado:\*\* (✅ PASS|❌ FAIL|⚠️ WARN)/ },
        { name: "P0-003", pattern: /## P0-003[\s\S]*?\*\*Estado:\*\* (✅ PASS|❌ FAIL|⚠️ WARN)/ },
        { name: "P0-004", pattern: /## P0-004[\s\S]*?\*\*Estado:\*\* (✅ PASS|❌ FAIL|⚠️ WARN)/ },
        { name: "P0-005", pattern: /## P0-005[\s\S]*?\*\*Estado:\*\* (✅ PASS|❌ FAIL|⚠️ WARN)/ },
      ];

      for (const p0 of p0Patterns) {
        const match = reportContent.match(p0.pattern);
        if (match) {
          const status = match[1].includes("PASS") ? "PASS" : match[1].includes("FAIL") ? "FAIL" : "WARN";
          results.push({
            section: p0.name,
            status,
            evidence: [match[1]],
          });
        } else {
          // Si no se encuentra en el reporte, ejecutar validación
          results.push({
            section: p0.name,
            status: "WARN",
            evidence: ["⚠️  No se encontró en reporte, ejecutar: npm run validate:security"],
          });
        }
      }
    } else {
      // Si no existe reporte, ejecutar validación
      const output = execSync("npm run validate:security", {
        encoding: "utf-8",
        stdio: "pipe",
      });
      
      // Parsear del output
      const p0Results = [
        { name: "P0-001", pass: output.includes("P0-001") && output.includes("PASS") },
        { name: "P0-002", pass: output.includes("P0-002") && output.includes("PASS") },
        { name: "P0-003", pass: output.includes("P0-003") && output.includes("PASS") },
        { name: "P0-004", pass: output.includes("P0-004") && output.includes("PASS") },
        { name: "P0-005", pass: output.includes("P0-005") && output.includes("PASS") },
      ];

      for (const p0 of p0Results) {
        results.push({
          section: p0.name,
          status: p0.pass ? "PASS" : "FAIL",
          evidence: [p0.pass ? `✅ ${p0.name} PASS` : `❌ ${p0.name} FAIL`],
        });
      }
    }

  } catch (error: any) {
    results.push({
      section: "Security",
      status: "FAIL",
      evidence: [`Error ejecutando validación de seguridad: ${error.message}`],
    });
  }

  return results;
}

async function validateCoreFunctionality(): Promise<ValidationResult[]> {
  const results: ValidationResult[] = [];

  try {
    // Ejecutar tests funcionales
    const testOutput = execSync(
      `npm test -- tests/fase3 --passWithNoTests`,
      {
        encoding: "utf-8",
        stdio: "pipe",
        env: {
          ...process.env,
          TEST_MODE: "1",
        },
      }
    );

    // Parsear resultados
    const hasFailures = testOutput.includes("FAIL") || testOutput.includes("failed");
    const passCount = (testOutput.match(/PASS|✓/g) || []).length;
    const failCount = (testOutput.match(/FAIL|✕/g) || []).length;
    
    results.push({
      section: "C1-C4",
      status: hasFailures ? "FAIL" : "PASS",
      evidence: [
        hasFailures 
          ? `❌ Algunos tests funcionales fallaron (${failCount} failed, ${passCount} passed)`
          : `✅ Todos los tests funcionales pasaron (${passCount} passed)`,
      ],
      details: testOutput.split("\n").slice(-20).join("\n"), // Últimas 20 líneas
    });

  } catch (error: any) {
    results.push({
      section: "C1-C4",
      status: "FAIL",
      evidence: [`Error ejecutando tests funcionales: ${error.message}`],
    });
  }

  return results;
}

function validateMejoras(): ValidationResult[] {
  const results: ValidationResult[] = [];

  // D1) Header estándar x-api-key
  const adminAuthFile = "lib/adminAuth.ts";
  if (existsSync(adminAuthFile)) {
    const content = readFileSync(adminAuthFile, "utf-8");
    const hasXApiKey = content.includes("x-api-key");
    
    // Buscar x-admin-key pero solo en código activo (no en comentarios)
    // Eliminar comentarios de línea y bloque antes de buscar
    const codeWithoutComments = content
      .replace(/\/\/.*$/gm, "") // Comentarios de línea
      .replace(/\/\*[\s\S]*?\*\//g, ""); // Comentarios de bloque
    
    const hasXAdminKey = /x-admin-key/.test(codeWithoutComments);

    results.push({
      section: "D1",
      status: hasXApiKey && !hasXAdminKey ? "PASS" : "FAIL",
      evidence: [
        hasXApiKey ? "✅ Usa header x-api-key" : "❌ NO usa header x-api-key",
        hasXAdminKey ? "❌ Usa header x-admin-key en código (inconsistente)" : "✅ NO usa x-admin-key en código (consistente)",
      ],
    });
  }

  // D2) runtime nodejs (opcional, solo verificar si existe)
  const assignTableFile = "app/api/assign-table/route.ts";
  if (existsSync(assignTableFile)) {
    const content = readFileSync(assignTableFile, "utf-8");
    const hasRuntime = content.includes("runtime");
    
    results.push({
      section: "D2",
      status: "PASS", // No es crítico
      evidence: [
        hasRuntime ? "✅ runtime especificado" : "⚠️  runtime no especificado (opcional)",
      ],
    });
  }

  return results;
}

async function startTestServer(): Promise<any> {
  return new Promise((resolve, reject) => {
    const server = spawn("npm", ["run", "dev"], {
      stdio: "pipe",
      shell: true,
      env: {
        ...process.env,
        PORT: "3000",
        TEST_MODE: "1",
      },
    });

    let resolved = false;

    server.stdout?.on("data", (data) => {
      const output = data.toString();
      if ((output.includes("Ready") || output.includes("started") || output.includes("Local:")) && !resolved) {
        resolved = true;
        resolve(server);
      }
    });

    server.stderr?.on("data", (data) => {
      const output = data.toString();
      if (output.includes("Error") && !output.includes("EADDRINUSE") && !resolved) {
        // No rechazar inmediatamente, puede ser un warning
      }
    });

    // Timeout de 60 segundos
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        // Intentar resolver de todas formas, el servidor puede estar listo
        resolve(server);
      }
    }, 60000);
  });
}

async function waitForServer(baseUrl: string, maxAttempts = 30): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const response = await fetch(`${baseUrl}/api/admin/health`, {
        method: "GET",
        headers: {
          "x-api-key": process.env.ADMIN_API_KEY || "",
        },
      });
      if (response.status === 200 || response.status === 401) {
        return; // Servidor responde
      }
    } catch {
      // Continuar intentando
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Timeout esperando servidor");
}

function killProcess(process: any): void {
  try {
    if (process.platform === "win32") {
      execSync(`taskkill /PID ${process.pid} /F /T`, { stdio: "ignore" });
    } else {
      process.kill("SIGTERM");
    }
  } catch {
    // Ignorar errores al matar proceso
  }
}

function generateReport(results: ValidationResult[]): string {
  const timestamp = new Date().toISOString();
  
  let report = `# Validación Fase 3 Punto 19 + Mejoras\n\n`;
  report += `**Fecha:** ${timestamp}\n`;
  report += `**Ejecutado por:** Script automático de validación\n\n`;
  report += `---\n\n`;

  // Resumen
  const passCount = results.filter((r) => r.status === "PASS").length;
  const failCount = results.filter((r) => r.status === "FAIL").length;
  const warnCount = results.filter((r) => r.status === "WARN").length;
  const allPass = failCount === 0;

  report += `## 📊 Resumen\n\n`;
  report += `| Estado | Cantidad |\n`;
  report += `|--------|----------|\n`;
  report += `| ✅ PASS | ${passCount} |\n`;
  report += `| ❌ FAIL | ${failCount} |\n`;
  report += `| ⚠️  WARN | ${warnCount} |\n\n`;
  report += `**Conclusión:** ${allPass ? "✅ FASE 3 PUNTO 19 + MEJORAS: OK" : "❌ FASE 3 PUNTO 19 + MEJORAS: NO OK"}\n\n`;
  report += `---\n\n`;

  // Detalle por sección
  for (const result of results) {
    report += `## ${result.section}\n\n`;
    report += `**Estado:** ${result.status === "PASS" ? "✅ PASS" : result.status === "FAIL" ? "❌ FAIL" : "⚠️ WARN"}\n\n`;

    if (result.evidence.length > 0) {
      report += `### Evidencia:\n\n`;
      result.evidence.forEach((ev) => {
        report += `- ${ev}\n`;
      });
      report += `\n`;
    }

    if (result.details) {
      report += `### Detalles:\n\n`;
      report += `\`\`\`\n${result.details}\n\`\`\`\n\n`;
    }

    report += `---\n\n`;
  }

  // Acciones si NO OK
  if (!allPass) {
    report += `## 🔧 Acciones Requeridas\n\n`;
    const failed = results.filter((r) => r.status === "FAIL");
    failed.forEach((result) => {
      report += `### ${result.section}\n\n`;
      report += `- Revisar evidencia y corregir problemas\n`;
      report += `- Re-ejecutar: \`npm run validate:fase3\`\n\n`;
    });
  }

  return report;
}

// Ejecutar si se llama directamente
if (require.main === module) {
  runFase3Validation().catch((error) => {
    console.error("Error fatal:", error);
    process.exit(1);
  });
}

export { runFase3Validation };

