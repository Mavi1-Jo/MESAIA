// scripts/generate-security-report.js
// Genera reporte Markdown de validación P0-001 a P0-005

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const REPORT_PATH = path.join(__dirname, "../docs/seguridad/VALIDACION_P0_001_A_P0_005.md");

async function generateReport() {
  console.log("📝 Generando reporte de validación de seguridad...\n");

  const report = {
    timestamp: new Date().toISOString(),
    p0_001: { status: "PENDING", evidence: [], tests: [] },
    p0_002: { status: "PENDING", evidence: [], tests: [] },
    p0_003: { status: "PENDING", evidence: [], tests: [] },
    p0_004: { status: "PENDING", evidence: [], tests: [] },
    p0_005: { status: "PENDING", evidence: [], tests: [] },
  };

  // Ejecutar cada test y capturar resultados
  const testFiles = [
    "tests/security/p0_001_assign_table.test.ts",
    "tests/security/p0_002_admin_api_key.test.ts",
    "tests/security/p0_003_debug_endpoints.test.ts",
    "tests/security/p0_004_build_imports.test.ts",
    "tests/security/p0_005_rls_sql.test.ts",
  ];

  for (let i = 0; i < testFiles.length; i++) {
    const testFile = testFiles[i];
    const p0Key = `p0_00${i + 1}`;

    console.log(`Ejecutando ${testFile}...`);

    try {
      const output = execSync(`npx jest ${testFile} --no-coverage`, {
        encoding: "utf-8",
        stdio: "pipe",
      });

      const passed = output.includes("PASS") || output.includes("✓");
      report[p0Key].status = passed ? "PASS" : "FAIL";
      report[p0Key].tests.push({
        file: testFile,
        output: output.substring(0, 1000), // Primeros 1000 caracteres
      });
    } catch (error) {
      report[p0Key].status = "FAIL";
      report[p0Key].tests.push({
        file: testFile,
        error: error.message,
        output: error.stdout?.substring(0, 1000) || "",
      });
    }
  }

  // Generar Markdown
  const markdown = generateMarkdown(report);

  // Asegurar que el directorio existe
  const reportDir = path.dirname(REPORT_PATH);
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }

  fs.writeFileSync(REPORT_PATH, markdown, "utf-8");
  console.log(`\n✅ Reporte generado en: ${REPORT_PATH}`);
}

function generateMarkdown(report) {
  return `# Validación de Seguridad P0-001 a P0-005

**Fecha:** ${new Date(report.timestamp).toLocaleString("es-ES")}

## Resumen

| Control | Estado | Evidencia |
|---------|--------|-----------|
| P0-001: assign-table requiere owner/manager | ${report.p0_001.status} | Ver detalles abajo |
| P0-002: ADMIN_API_KEY protege /api/admin/* | ${report.p0_002.status} | Ver detalles abajo |
| P0-003: Endpoints debug no expuestos | ${report.p0_003.status} | Ver detalles abajo |
| P0-004: No imports de paquetes faltantes | ${report.p0_004.status} | Ver detalles abajo |
| P0-005: RLS y políticas SQL correctas | ${report.p0_005.status} | Ver detalles abajo |

---

## P0-001: assign-table requiere rol owner/manager

**Estado:** ${report.p0_001.status}

### Evidencia

${report.p0_001.evidence.length > 0
  ? report.p0_001.evidence.map((e) => `- \`${e.file}:${e.line}\` - ${e.match}`).join("\n")
  : "- Ejecutar tests para ver evidencia"}

### Resultados de Tests

${report.p0_001.tests.map((t) => `**${t.file}**\n\`\`\`\n${t.output || t.error || "Sin output"}\n\`\`\``).join("\n\n")}

### Acciones si FALLA

1. Verificar que \`app/api/assign-table/route.ts\` usa \`validateRestaurantAccess\`
2. Verificar que valida rol \`owner\` o \`manager\`
3. Verificar que \`app/api/assign-table/confirm/route.ts\` tiene la misma protección

---

## P0-002: ADMIN_API_KEY protege /api/admin/*

**Estado:** ${report.p0_002.status}

### Evidencia

${report.p0_002.evidence.length > 0
  ? report.p0_002.evidence.map((e) => `- \`${e.file}:${e.line}\` - ${e.match}`).join("\n")
  : "- Ejecutar tests para ver evidencia"}

### Resultados de Tests

${report.p0_002.tests.map((t) => `**${t.file}**\n\`\`\`\n${t.output || t.error || "Sin output"}\n\`\`\``).join("\n\n")}

### Acciones si FALLA

1. Verificar que \`lib/adminAuth.ts\` usa \`process.env.ADMIN_API_KEY\` (sin NEXT_PUBLIC)
2. Verificar que \`app/api/admin/roles/route.ts\` llama a \`checkServiceAuth\`
3. Verificar que el header es \`x-api-key\`

---

## P0-003: Endpoints debug no expuestos

**Estado:** ${report.p0_003.status}

### Evidencia

${report.p0_003.evidence.length > 0
  ? report.p0_003.evidence.map((e) => `- \`${e.file}\``).join("\n")
  : "- Ejecutar tests para ver evidencia"}

### Resultados de Tests

${report.p0_003.tests.map((t) => `**${t.file}**\n\`\`\`\n${t.output || t.error || "Sin output"}\n\`\`\``).join("\n\n")}

### Acciones si FALLA

1. Si existe \`app/api/debug/env/route.ts\`, marcarlo como TEMPORAL o borrarlo
2. Si existe \`app/api/_debug/whoami/route.ts\`, marcarlo como TEMPORAL o borrarlo
3. En producción, estos endpoints deben retornar 404

---

## P0-004: No imports de paquetes faltantes

**Estado:** ${report.p0_004.status}

### Evidencia

${report.p0_004.evidence.length > 0
  ? report.p0_004.evidence.map((e) => `- \`${e.file}:${e.line}\` - ${e.match}`).join("\n")
  : "- Ejecutar tests para ver evidencia"}

### Resultados de Tests

${report.p0_004.tests.map((t) => `**${t.file}**\n\`\`\`\n${t.output || t.error || "Sin output"}\n\`\`\``).join("\n\n")}

### Acciones si FALLA

1. Buscar imports de \`@supabase/auth-helpers-nextjs\` en código
2. Migrar a \`@supabase/ssr\` usando \`createSupabaseServerClient\`
3. Verificar que \`package.json\` tiene \`@supabase/ssr\` y \`@supabase/supabase-js\`

---

## P0-005: RLS y políticas SQL correctas

**Estado:** ${report.p0_005.status}

### Evidencia

${report.p0_005.evidence.length > 0
  ? report.p0_005.evidence.map((e) => `- \`${e.file}\``).join("\n")
  : "- Ejecutar tests para ver evidencia"}

### Resultados de Tests

${report.p0_005.tests.map((t) => `**${t.file}**\n\`\`\`\n${t.output || t.error || "Sin output"}\n\`\`\``).join("\n\n")}

### Acciones si FALLA

1. Verificar que \`supabase/migrations/*_rls*.sql\` existe
2. Verificar que NO usa \`ALTER PUBLICATION ... ADD TABLE IF NOT EXISTS\`
3. Verificar que usa \`DO $$ BEGIN ... EXCEPTION ... END $$;\` para idempotencia
4. Verificar que tiene funciones \`user_has_restaurant_access\` y \`user_restaurant_role\`
5. Verificar que tiene \`ENABLE ROW LEVEL SECURITY\` en todas las tablas
6. Verificar que tiene \`CREATE POLICY\` para cada tabla

---

## Comandos para Ejecutar Validación

\`\`\`bash
# Ejecutar todos los tests de seguridad P0
npm run test:security:p0

# Generar reporte
node scripts/generate-security-report.js

# Ver reporte
cat docs/seguridad/VALIDACION_P0_001_A_P0_005.md
\`\`\`

---

**Última actualización:** ${new Date().toISOString()}
`;
}

// Si se ejecuta directamente
if (require.main === module) {
  generateReport().catch((error) => {
    console.error("Error generando reporte:", error);
    process.exit(1);
  });
}

module.exports = { generateReport, generateMarkdown };

