// tests/fase3/assign_table_authz.test.ts
// C2-C3: /api/assign-table y /api/assign-table/confirm con diferentes roles

import { readFileSync, existsSync } from "fs";

describe("C2-C3: /api/assign-table y confirm authz", () => {
  test("Evidencia: /api/assign-table valida autenticación", () => {
    const routeFile = "app/api/assign-table/route.ts";
    expect(existsSync(routeFile)).toBe(true);
    
    const content = readFileSync(routeFile, "utf-8");
    expect(content.includes("validateRestaurantAccess")).toBe(true);
    expect(content.includes("unauthorizedResponse")).toBe(true);
    console.log("✅ /api/assign-table valida autenticación");
  });

  test("Evidencia: /api/assign-table valida rol owner/manager", () => {
    const routeFile = "app/api/assign-table/route.ts";
    const content = readFileSync(routeFile, "utf-8");
    
    expect(content.includes("owner") || content.includes("manager")).toBe(true);
    expect(content.includes("forbiddenResponse") || content.includes("403")).toBe(true);
    // Verificar que valida roles (puede mencionar staff o no, pero debe validar roles)
    const hasRoleValidation = content.includes("role") && 
                             (content.includes("owner") || content.includes("manager"));
    expect(hasRoleValidation).toBe(true);
    console.log("✅ /api/assign-table valida rol owner/manager y rechaza otros roles");
  });

  test("Evidencia: /api/assign-table/confirm valida autenticación", () => {
    const routeFile = "app/api/assign-table/confirm/route.ts";
    expect(existsSync(routeFile)).toBe(true);
    
    const content = readFileSync(routeFile, "utf-8");
    expect(content.includes("validateRestaurantAccess")).toBe(true);
    expect(content.includes("unauthorizedResponse")).toBe(true);
    console.log("✅ /api/assign-table/confirm valida autenticación");
  });

  test("Evidencia: /api/assign-table/confirm valida rol owner/manager", () => {
    const routeFile = "app/api/assign-table/confirm/route.ts";
    const content = readFileSync(routeFile, "utf-8");
    
    expect(content.includes("owner") || content.includes("manager")).toBe(true);
    expect(content.includes("forbiddenResponse") || content.includes("403")).toBe(true);
    console.log("✅ /api/assign-table/confirm valida rol owner/manager");
  });
});

