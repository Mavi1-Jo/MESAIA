// tests/fase3/schema_smoke.test.ts
// C4: Validar que el schema SQL contiene las tablas mínimas requeridas

import { readFileSync, existsSync } from "fs";
import { scanForFilePattern } from "../_utils/repoScan";

describe("C4: Schema mínimo requerido", () => {
  const requiredTables = [
    "restaurants",
    "restaurant_users",
    "table_assignments_log",
    "assignments_config",
  ];

  // Tablas opcionales pero mencionadas en código
  const optionalTables = ["mesas", "tables"];

  test("Buscar archivo SQL de schema", async () => {
    const sqlFiles = await scanForFilePattern("supabase/**/*.sql");
    const schemaFile = sqlFiles.find((f) => 
      f.includes("schema") || f.includes("rebuild") || f.includes("migration")
    ) || "supabase/rebuild_full_schema.sql";

    expect(existsSync(schemaFile)).toBe(true);
    console.log(`✅ Schema SQL encontrado: ${schemaFile}`);
  });

  test("Validar que las tablas requeridas existen en schema", async () => {
    const schemaFile = "supabase/rebuild_full_schema.sql";
    if (!existsSync(schemaFile)) {
      // Buscar en migrations
      const sqlFiles = await scanForFilePattern("supabase/migrations/**/*.sql");
      if (sqlFiles.length === 0) {
        throw new Error("No se encontró archivo SQL de schema");
      }
      // Usar el primer archivo encontrado
      const content = readFileSync(sqlFiles[0], "utf-8");
      validateTablesInContent(content, requiredTables);
      return;
    }

    const content = readFileSync(schemaFile, "utf-8");
    validateTablesInContent(content, requiredTables);
  });

  function validateTablesInContent(content: string, tables: string[]) {
    const missing: string[] = [];

    for (const table of tables) {
      // Buscar CREATE TABLE con el nombre de la tabla
      const pattern = new RegExp(
        `CREATE TABLE (?:IF NOT EXISTS )?public\\.${table}|CREATE TABLE (?:IF NOT EXISTS )?${table}`,
        "i"
      );
      
      if (!pattern.test(content)) {
        missing.push(table);
      } else {
        console.log(`✅ Tabla encontrada: ${table}`);
      }
    }

    if (missing.length > 0) {
      throw new Error(
        `Tablas faltantes en schema: ${missing.join(", ")}`
      );
    }
  }

  test("Validar referencias a tablas en código", async () => {
    // Buscar referencias a las tablas en código
    const codeFiles = [
      "app/api/assign-table/route.ts",
      "lib/validateRestaurantAccess.ts",
    ];

    for (const file of codeFiles) {
      if (existsSync(file)) {
        const content = readFileSync(file, "utf-8");
        
        // Verificar que se mencionan las tablas
        const hasRestaurantUsers = content.includes("restaurant_users");
        const hasTableAssignments = content.includes("table_assignments_log");
        
        if (!hasRestaurantUsers && file.includes("validateRestaurantAccess")) {
          throw new Error(`${file} debe referenciar restaurant_users`);
        }
        
        if (!hasTableAssignments && file.includes("assign-table")) {
          throw new Error(`${file} debe referenciar table_assignments_log`);
        }
      }
    }

    console.log("✅ Referencias a tablas encontradas en código");
  });
});


