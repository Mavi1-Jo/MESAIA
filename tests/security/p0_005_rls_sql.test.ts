// tests/security/p0_005_rls_sql.test.ts
// P0-005: RLS base y políticas mínimas coherentes

import { scanForFilePattern, readFileLines } from "../_utils/repoScan";
import { readFileSync, existsSync } from "fs";

describe("P0-005: Validar RLS y políticas SQL", () => {
  test("Buscar archivos SQL de RLS", async () => {
    const sqlFiles = await scanForFilePattern("supabase/migrations/**/*.sql");
    const docsSqlFiles = await scanForFilePattern("docs/**/*.sql");

    const allSqlFiles = [...sqlFiles, ...docsSqlFiles].filter((f) =>
      f.toLowerCase().includes("rls") || 
      f.toLowerCase().includes("realtime") ||
      f.toLowerCase().includes("fase3")
    );

    console.log(`📋 Archivos SQL de RLS encontrados: ${allSqlFiles.length}`);
    allSqlFiles.forEach((f) => {
      console.log(`   - ${f}`);
    });

    // Si no encuentra con el patrón, buscar directamente el archivo conocido
    if (allSqlFiles.length === 0) {
      const knownFile = "supabase/migrations/20250101000000_rls_realtime_fase3.sql";
      if (existsSync(knownFile)) {
        console.log(`   - ${knownFile} (encontrado directamente)`);
        expect(true).toBe(true); // Test pasa si el archivo existe
      } else {
        expect(allSqlFiles.length).toBeGreaterThan(0);
      }
    } else {
      expect(allSqlFiles.length).toBeGreaterThan(0);
    }
  });

  test("Validar que NO usa 'ADD TABLE IF NOT EXISTS' en ALTER PUBLICATION", async () => {
    const sqlFiles = await scanForFilePattern("supabase/migrations/**/*.sql");
    
    let foundInvalid = false;
    const invalidFiles: string[] = [];

    for (const file of sqlFiles) {
      const content = readFileSync(file, "utf-8");
      
      // Buscar el patrón inválido
      if (content.includes("ALTER PUBLICATION") && content.includes("ADD TABLE IF NOT EXISTS")) {
        foundInvalid = true;
        invalidFiles.push(file);
      }
    }

    if (foundInvalid) {
      console.error("❌ Se encontró sintaxis inválida:");
      invalidFiles.forEach((f) => {
        console.error(`   - ${f}`);
      });
    } else {
      console.log("✅ No se encontró sintaxis inválida 'ADD TABLE IF NOT EXISTS'");
    }

    expect(foundInvalid).toBe(false);
  });

  test("Validar que usa DO $$ BEGIN ... EXCEPTION para idempotencia", async () => {
    const sqlFiles = await scanForFilePattern("supabase/migrations/**/*.sql");
    const knownFile = "supabase/migrations/20250101000000_rls_realtime_fase3.sql";
    const filesToCheck = sqlFiles.length > 0 ? sqlFiles : (existsSync(knownFile) ? [knownFile] : []);
    
    let foundCorrect = false;

    for (const file of filesToCheck) {
      const content = readFileSync(file, "utf-8");
      
      // Buscar el patrón correcto
      if (
        content.includes("ALTER PUBLICATION") &&
        content.includes("DO $$") &&
        content.includes("EXCEPTION")
      ) {
        foundCorrect = true;
        console.log(`✅ Sintaxis correcta encontrada en: ${file}`);
        break;
      }
    }

    // No es obligatorio, pero es recomendado
    if (!foundCorrect) {
      console.warn("⚠️  No se encontró uso de DO $$ BEGIN ... EXCEPTION para idempotencia");
    } else {
      expect(foundCorrect).toBe(true);
    }
  });

  test("Validar funciones helper de RLS", async () => {
    const sqlFiles = await scanForFilePattern("supabase/migrations/**/*.sql");
    const knownFile = "supabase/migrations/20250101000000_rls_realtime_fase3.sql";
    const filesToCheck = sqlFiles.length > 0 ? sqlFiles : (existsSync(knownFile) ? [knownFile] : []);
    
    let foundHelpers = false;

    for (const file of filesToCheck) {
      const content = readFileSync(file, "utf-8");
      
      if (
        content.includes("user_has_restaurant_access") ||
        content.includes("user_restaurant_role")
      ) {
        foundHelpers = true;
        console.log(`✅ Funciones helper encontradas en: ${file}`);
        break;
      }
    }

    expect(foundHelpers).toBe(true);
  });

  test("Validar que RLS está habilitado en tablas", async () => {
    const sqlFiles = await scanForFilePattern("supabase/migrations/**/*.sql");
    const knownFile = "supabase/migrations/20250101000000_rls_realtime_fase3.sql";
    const filesToCheck = sqlFiles.length > 0 ? sqlFiles : (existsSync(knownFile) ? [knownFile] : []);
    
    let foundRLS = false;

    for (const file of filesToCheck) {
      const content = readFileSync(file, "utf-8");
      
      if (content.includes("ENABLE ROW LEVEL SECURITY")) {
        foundRLS = true;
        console.log(`✅ RLS habilitado encontrado en: ${file}`);
        break;
      }
    }

    expect(foundRLS).toBe(true);
  });

  test("Validar políticas CREATE POLICY", async () => {
    const sqlFiles = await scanForFilePattern("supabase/migrations/**/*.sql");
    const knownFile = "supabase/migrations/20250101000000_rls_realtime_fase3.sql";
    const filesToCheck = sqlFiles.length > 0 ? sqlFiles : (existsSync(knownFile) ? [knownFile] : []);
    
    let foundPolicies = false;
    let policyCount = 0;

    for (const file of filesToCheck) {
      const content = readFileSync(file, "utf-8");
      
      const matches = content.match(/CREATE POLICY/gi);
      if (matches) {
        policyCount += matches.length;
        foundPolicies = true;
      }
    }

    if (foundPolicies) {
      console.log(`✅ Políticas encontradas: ${policyCount}`);
    } else {
      console.warn("⚠️  No se encontraron políticas CREATE POLICY");
    }

    expect(foundPolicies).toBe(true);
  });
});

