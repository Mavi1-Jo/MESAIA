// tests/security/p0_004_build_imports.test.ts
// P0-004: No deben existir imports de paquetes no instalados

import { scanForImport } from "../_utils/repoScan";
import { readFileSync, existsSync } from "fs";

describe("P0-004: Verificar imports de @supabase/auth-helpers-nextjs", () => {
  test("Buscar imports de @supabase/auth-helpers-nextjs", async () => {
    const results = await scanForImport("@supabase/auth-helpers-nextjs");

    // Filtrar solo archivos de código (no docs)
    const codeFiles = results.filter(
      (r) =>
        !r.file.includes("docs/") &&
        !r.file.includes("node_modules/") &&
        (r.file.endsWith(".ts") || r.file.endsWith(".tsx") || r.file.endsWith(".js") || r.file.endsWith(".jsx"))
    );

    console.log(`📋 Imports encontrados: ${codeFiles.length}`);
    codeFiles.forEach((r) => {
      console.log(`   - ${r.file}:${r.line} - ${r.match}`);
    });

    // Verificar que no hay imports en código activo
    expect(codeFiles.length).toBe(0);
  });

  test("Verificar que @supabase/ssr está instalado", () => {
    const packageJsonPath = "package.json";
    expect(existsSync(packageJsonPath)).toBe(true);

    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
    const hasSSR = 
      (packageJson.dependencies && packageJson.dependencies["@supabase/ssr"]) ||
      (packageJson.devDependencies && packageJson.devDependencies["@supabase/ssr"]);

    expect(hasSSR).toBeTruthy();
    console.log("✅ @supabase/ssr está instalado");
  });

  test("Verificar que @supabase/supabase-js está instalado", () => {
    const packageJsonPath = "package.json";
    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
    const hasSupabaseJS = 
      (packageJson.dependencies && packageJson.dependencies["@supabase/supabase-js"]) ||
      (packageJson.devDependencies && packageJson.devDependencies["@supabase/supabase-js"]);

    expect(hasSupabaseJS).toBeTruthy();
    console.log("✅ @supabase/supabase-js está instalado");
  });

  test("Verificar que @supabase/auth-helpers-nextjs NO está instalado", () => {
    const packageJsonPath = "package.json";
    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
    const hasAuthHelpers = 
      (packageJson.dependencies && packageJson.dependencies["@supabase/auth-helpers-nextjs"]) ||
      (packageJson.devDependencies && packageJson.devDependencies["@supabase/auth-helpers-nextjs"]);

    expect(hasAuthHelpers).toBeFalsy();
    console.log("✅ @supabase/auth-helpers-nextjs NO está instalado (correcto)");
  });
});

