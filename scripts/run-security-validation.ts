// scripts/run-security-validation.ts
// Script para ejecutar validación de seguridad P0-001 a P0-005 y generar reporte

import { execSync } from "child_process";
import { writeFileSync, mkdirSync, existsSync, readFileSync, readdirSync } from "fs";
import { join } from "path";

interface TestResult {
  control: string;
  status: "PASS" | "FAIL" | "WARN";
  evidence: string[];
  tests: Array<{
    name: string;
    status: string;
    evidence: string;
  }>;
  actions?: string[];
}

async function runSecurityValidation(): Promise<void> {
  console.log("🔒 Ejecutando validación de seguridad P0-001 a P0-005...\n");

  const results: TestResult[] = [];

  // Ejecutar tests de seguridad
  try {
    console.log("📋 Ejecutando tests de seguridad...");
    const testOutput = execSync("npm run test:security:unit", {
      encoding: "utf-8",
      stdio: "pipe",
    });

    console.log(testOutput);

    // Analizar resultados directamente desde los archivos
    results.push(...analyzeCodebase());
  } catch (error: any) {
    console.error("⚠️  Algunos tests fallaron, pero continuando análisis...");
    console.error(error.message);
    // Continuar para generar reporte
    results.push(...analyzeCodebase());
  }

  // Generar reporte
  const reportPath = join(process.cwd(), "docs/seguridad/VALIDACION_P0_001_A_P0_005.md");
  const reportDir = join(process.cwd(), "docs/seguridad");
  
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
}

function analyzeCodebase(): TestResult[] {
  const results: TestResult[] = [];

  // P0-001: assign-table
  const p0_001 = analyzeP0_001();
  results.push(p0_001);

  // P0-002: ADMIN_API_KEY
  const p0_002 = analyzeP0_002();
  results.push(p0_002);

  // P0-003: debug endpoints
  const p0_003 = analyzeP0_003();
  results.push(p0_003);

  // P0-004: build imports
  const p0_004 = analyzeP0_004();
  results.push(p0_004);

  // P0-005: RLS SQL
  const p0_005 = analyzeP0_005();
  results.push(p0_005);

  return results;
}

function analyzeP0_001(): TestResult {
  const routeFile = "app/api/assign-table/route.ts";
  const confirmFile = "app/api/assign-table/confirm/route.ts";
  const evidence: string[] = [];
  const tests: Array<{ name: string; status: string; evidence: string }> = [];
  let status: "PASS" | "FAIL" | "WARN" = "PASS";

  try {
    const routeContent = readFileSync(routeFile, "utf-8");
    const confirmContent = readFileSync(confirmFile, "utf-8");

    // Validar validateRestaurantAccess
    if (routeContent.includes("validateRestaurantAccess")) {
      evidence.push(`${routeFile}: usa validateRestaurantAccess`);
    } else {
      status = "FAIL";
      evidence.push(`❌ ${routeFile}: NO usa validateRestaurantAccess`);
    }

    // Validar validación de rol
    const hasRoleCheck = /\["owner",\s*"manager"\]|owner.*manager/.test(routeContent);
    const hasForbidden = routeContent.includes("forbiddenResponse");
    
    if (hasRoleCheck && hasForbidden) {
      evidence.push(`${routeFile}: valida rol owner/manager y retorna 403`);
      tests.push({
        name: "Validación de rol en assign-table",
        status: "PASS",
        evidence: `${routeFile}: líneas con validación de rol`,
      });
    } else {
      status = "FAIL";
      evidence.push(`❌ ${routeFile}: NO valida rol correctamente`);
    }

    // Validar confirm
    if (confirmContent.includes("validateRestaurantAccess")) {
      evidence.push(`${confirmFile}: usa validateRestaurantAccess`);
    } else {
      status = "FAIL";
    }

    const confirmHasRoleCheck = /\["owner",\s*"manager"\]/.test(confirmContent);
    if (confirmHasRoleCheck) {
      evidence.push(`${confirmFile}: valida rol owner/manager`);
    }

  } catch (error: any) {
    status = "FAIL";
    evidence.push(`❌ Error leyendo archivos: ${error.message}`);
  }

  return {
    control: "P0-001",
    status,
    evidence,
    tests,
    actions: [
      "Verificar que app/api/assign-table/route.ts usa validateRestaurantAccess",
      "Verificar que valida rol owner/manager y retorna 403 para staff",
      "Verificar que app/api/assign-table/confirm/route.ts también valida rol",
    ],
  };
}

function analyzeP0_002(): TestResult {
  const adminAuthFile = "lib/adminAuth.ts";
  const rolesFile = "app/api/admin/roles/route.ts";
  const middlewareFile = "middleware.ts";
  const evidence: string[] = [];
  let status: "PASS" | "FAIL" | "WARN" = "PASS";

  try {
    // Verificar ADMIN_API_KEY (sin NEXT_PUBLIC)
    const adminAuthContent = readFileSync(adminAuthFile, "utf-8");
    if (adminAuthContent.includes("process.env.ADMIN_API_KEY")) {
      evidence.push(`${adminAuthFile}: usa process.env.ADMIN_API_KEY (correcto)`);
    } else {
      status = "FAIL";
      evidence.push(`❌ ${adminAuthFile}: NO usa ADMIN_API_KEY`);
    }

    if (adminAuthContent.includes("NEXT_PUBLIC_ADMIN_API_KEY")) {
      status = "FAIL";
      evidence.push(`❌ ${adminAuthFile}: usa NEXT_PUBLIC_ADMIN_API_KEY (incorrecto)`);
    }

    // Verificar header x-api-key
    if (adminAuthContent.includes("x-api-key")) {
      evidence.push(`${adminAuthFile}: usa header x-api-key`);
    } else {
      status = "FAIL";
    }

    // Verificar checkServiceAuth
    const rolesContent = readFileSync(rolesFile, "utf-8");
    if (rolesContent.includes("checkServiceAuth")) {
      evidence.push(`${rolesFile}: usa checkServiceAuth`);
    } else {
      status = "FAIL";
    }

  } catch (error: any) {
    status = "WARN";
    evidence.push(`⚠️  Error leyendo archivos: ${error.message}`);
  }

  return {
    control: "P0-002",
    status,
    evidence,
    tests: [],
    actions: [
      "Verificar que lib/adminAuth.ts usa process.env.ADMIN_API_KEY (sin NEXT_PUBLIC)",
      "Verificar que usa header x-api-key",
      "Verificar que app/api/admin/roles/route.ts llama a checkServiceAuth",
    ],
  };
}

function analyzeP0_003(): TestResult {
  const debugEnvFile = "app/api/debug/env/route.ts";
  const debugWhoamiFile = "app/api/_debug/whoami/route.ts";
  const evidence: string[] = [];
  let status: "PASS" | "FAIL" | "WARN" = "PASS";

  try {
    // Verificar si existe /api/debug/env
    if (existsSync(debugEnvFile)) {
      status = "FAIL";
      evidence.push(`❌ ${debugEnvFile}: existe y debe ser eliminado`);
    } else {
      evidence.push(`✅ ${debugEnvFile}: NO existe (correcto)`);
    }

    // Verificar si existe /api/_debug/whoami
    if (existsSync(debugWhoamiFile)) {
      status = "FAIL";
      evidence.push(`❌ ${debugWhoamiFile}: existe y debe ser eliminado`);
    } else {
      evidence.push(`✅ ${debugWhoamiFile}: NO existe (correcto)`);
    }

    // Verificar otros posibles endpoints debug
    const debugPatterns = [
      "app/api/debug",
      "app/api/_debug",
    ];

    for (const pattern of debugPatterns) {
      // Buscar directorios debug
      const debugDir = pattern;
      if (existsSync(debugDir)) {
        try {
          const files = readdirSync(debugDir, { recursive: true }) as string[];
          const routeFiles = files.filter((f: string) => f.includes("route.ts") || f.includes("route.js"));
          if (routeFiles.length > 0) {
            status = "FAIL";
            evidence.push(`❌ ${pattern}: contiene ${routeFiles.length} archivo(s) route que deben ser eliminados`);
          }
        } catch {
          // Ignorar errores de lectura
        }
      }
    }

  } catch (error: any) {
    status = "WARN";
    evidence.push(`⚠️  Error verificando endpoints: ${error.message}`);
  }

  return {
    control: "P0-003",
    status,
    evidence,
    tests: [],
    actions: [
      "Eliminar app/api/debug/env/route.ts si existe",
      "Eliminar app/api/_debug/whoami/route.ts si existe",
      "Eliminar cualquier otro endpoint debug en app/api/**/debug/** o app/api/**/_debug/**",
      "En producción, NO deben existir endpoints debug",
    ],
  };
}

function analyzeP0_004(): TestResult {
  const evidence: string[] = [];
  let status: "PASS" | "FAIL" | "WARN" = "PASS";

  try {
    // Verificar package.json
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    
    const hasAuthHelpers = 
      (packageJson.dependencies && packageJson.dependencies["@supabase/auth-helpers-nextjs"]) ||
      (packageJson.devDependencies && packageJson.devDependencies["@supabase/auth-helpers-nextjs"]);

    if (hasAuthHelpers) {
      status = "FAIL";
      evidence.push(`❌ package.json: @supabase/auth-helpers-nextjs está instalado (debe removerse)`);
    } else {
      evidence.push(`✅ package.json: @supabase/auth-helpers-nextjs NO está instalado`);
    }

    const hasSSR = 
      (packageJson.dependencies && packageJson.dependencies["@supabase/ssr"]) ||
      (packageJson.devDependencies && packageJson.devDependencies["@supabase/ssr"]);

    if (hasSSR) {
      evidence.push(`✅ package.json: @supabase/ssr está instalado`);
    } else {
      status = "FAIL";
      evidence.push(`❌ package.json: @supabase/ssr NO está instalado`);
    }

    // Buscar imports en código (simplificado - solo archivos principales)
    const filesToCheck = [
      "app/api/assign-table/route.ts",
      "lib/validateRestaurantAccess.ts",
      "lib/supabase/server.ts",
    ];

    for (const file of filesToCheck) {
      if (existsSync(file)) {
        const content = readFileSync(file, "utf-8");
        if (content.includes("@supabase/auth-helpers-nextjs")) {
          status = "FAIL";
          evidence.push(`❌ ${file}: importa @supabase/auth-helpers-nextjs`);
        }
      }
    }

  } catch (error: any) {
    status = "WARN";
    evidence.push(`⚠️  Error verificando imports: ${error.message}`);
  }

  return {
    control: "P0-004",
    status,
    evidence,
    tests: [],
    actions: [
      "Remover @supabase/auth-helpers-nextjs de package.json si existe",
      "Instalar @supabase/ssr si no está instalado",
      "Migrar todos los imports de @supabase/auth-helpers-nextjs a @supabase/ssr",
    ],
  };
}

function analyzeP0_005(): TestResult {
  const migrationFile = "supabase/migrations/20250101000000_rls_realtime_fase3.sql";
  const evidence: string[] = [];
  let status: "PASS" | "FAIL" | "WARN" = "PASS";

  try {
    if (!existsSync(migrationFile)) {
      status = "FAIL";
      evidence.push(`❌ ${migrationFile}: NO existe`);
      return {
        control: "P0-005",
        status,
        evidence,
        tests: [],
        actions: ["Crear migración SQL con RLS y Realtime"],
      };
    }

    const content = readFileSync(migrationFile, "utf-8");

    // Validar que NO usa "ADD TABLE IF NOT EXISTS"
    if (content.includes("ALTER PUBLICATION") && content.includes("ADD TABLE IF NOT EXISTS")) {
      status = "FAIL";
      evidence.push(`❌ ${migrationFile}: usa sintaxis inválida "ADD TABLE IF NOT EXISTS"`);
    } else {
      evidence.push(`✅ ${migrationFile}: NO usa sintaxis inválida`);
    }

    // Validar que usa DO $$ BEGIN ... EXCEPTION
    if (content.includes("DO $$") && content.includes("EXCEPTION") && content.includes("ALTER PUBLICATION")) {
      evidence.push(`✅ ${migrationFile}: usa DO $$ BEGIN ... EXCEPTION para idempotencia`);
    } else {
      evidence.push(`⚠️  ${migrationFile}: podría mejorar idempotencia con DO $$`);
    }

    // Validar funciones helper
    if (content.includes("user_has_restaurant_access")) {
      evidence.push(`✅ ${migrationFile}: contiene función user_has_restaurant_access`);
    } else {
      status = "FAIL";
      evidence.push(`❌ ${migrationFile}: NO contiene función user_has_restaurant_access`);
    }

    // Validar RLS habilitado
    if (content.includes("ENABLE ROW LEVEL SECURITY")) {
      evidence.push(`✅ ${migrationFile}: habilita RLS`);
    } else {
      status = "FAIL";
      evidence.push(`❌ ${migrationFile}: NO habilita RLS`);
    }

    // Validar políticas
    const policyMatches = content.match(/CREATE POLICY/gi);
    if (policyMatches && policyMatches.length > 0) {
      evidence.push(`✅ ${migrationFile}: contiene ${policyMatches.length} políticas`);
    } else {
      status = "FAIL";
      evidence.push(`❌ ${migrationFile}: NO contiene políticas`);
    }

  } catch (error: any) {
    status = "FAIL";
    evidence.push(`❌ Error leyendo migración: ${error.message}`);
  }

  return {
    control: "P0-005",
    status,
    evidence,
    tests: [],
    actions: [
      "Verificar que supabase/migrations/20250101000000_rls_realtime_fase3.sql existe",
      "Verificar que NO usa 'ADD TABLE IF NOT EXISTS' en ALTER PUBLICATION",
      "Verificar que usa DO $$ BEGIN ... EXCEPTION para idempotencia",
      "Verificar que contiene funciones helper y políticas RLS",
    ],
  };
}

function generateReport(results: TestResult[]): string {
  const timestamp = new Date().toISOString();
  
  let report = `# Validación de Seguridad P0-001 a P0-005\n\n`;
  report += `**Fecha:** ${timestamp}\n`;
  report += `**Ejecutado por:** Script automático de validación\n\n`;
  report += `---\n\n`;

  // Tabla de resumen
  report += `## 📊 Resumen de Controles\n\n`;
  report += `| Control | Estado | Evidencia |\n`;
  report += `|---------|--------|------------|\n`;

  for (const result of results) {
    const statusEmoji = result.status === "PASS" ? "✅" : result.status === "FAIL" ? "❌" : "⚠️";
    report += `| ${result.control} | ${statusEmoji} ${result.status} | ${result.evidence.length} items |\n`;
  }

  report += `\n---\n\n`;

  // Detalle por control
  for (const result of results) {
    report += `## ${result.control}\n\n`;
    report += `**Estado:** ${result.status === "PASS" ? "✅ PASS" : result.status === "FAIL" ? "❌ FAIL" : "⚠️ WARN"}\n\n`;

    if (result.evidence.length > 0) {
      report += `### Evidencia:\n\n`;
      result.evidence.forEach((ev) => {
        report += `- ${ev}\n`;
      });
      report += `\n`;
    }

    if (result.tests.length > 0) {
      report += `### Tests:\n\n`;
      result.tests.forEach((test) => {
        const testStatus = test.status === "PASS" ? "✅" : "❌";
        report += `- **${test.name}**: ${testStatus} ${test.status}\n`;
        report += `  - ${test.evidence}\n`;
      });
      report += `\n`;
    }

    if (result.actions && result.actions.length > 0) {
      report += `### Acciones si falla:\n\n`;
      result.actions.forEach((action) => {
        report += `- ${action}\n`;
      });
      report += `\n`;
    }

    report += `---\n\n`;
  }

  // Sección de acciones generales
  report += `## 🔧 Acciones Generales\n\n`;
  report += `Si algún control falla:\n\n`;
  report += `1. Revisar la evidencia específica del control\n`;
  report += `2. Ejecutar el test individual: \`npm test -- tests/security/p0_XXX_*.test.ts\`\n`;
  report += `3. Corregir el problema según las acciones indicadas\n`;
  report += `4. Re-ejecutar la validación: \`npm run validate:security\`\n\n`;

  return report;
}

// Ejecutar si se llama directamente
if (require.main === module) {
  runSecurityValidation().catch(console.error);
}

export { runSecurityValidation };
