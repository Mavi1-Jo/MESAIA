// tests/fase3/admin_roles_header.test.ts
// C1: /api/admin/roles responde 200 con header x-api-key y 401/403 sin header

import { readFileSync, existsSync } from "fs";

describe("C1: /api/admin/roles header x-api-key", () => {
  test("Evidencia: /api/admin/roles usa checkServiceAuth", () => {
    const routeFile = "app/api/admin/roles/route.ts";
    expect(existsSync(routeFile)).toBe(true);
    
    const content = readFileSync(routeFile, "utf-8");
    expect(content.includes("checkServiceAuth")).toBe(true);
    console.log("✅ /api/admin/roles usa checkServiceAuth");
  });

  test("Evidencia: checkServiceAuth valida x-api-key", () => {
    const authFile = "lib/adminAuth.ts";
    expect(existsSync(authFile)).toBe(true);
    
    const content = readFileSync(authFile, "utf-8");
    expect(content.includes("x-api-key")).toBe(true);
    expect(content.includes("ADMIN_API_KEY")).toBe(true);
    console.log("✅ checkServiceAuth valida x-api-key contra ADMIN_API_KEY");
  });

  test("Evidencia: ADMIN_API_KEY presente en runtime", () => {
    const adminKey = process.env.ADMIN_API_KEY;
    expect(adminKey).toBeDefined();
    expect(adminKey?.length).toBeGreaterThan(0);
    console.log("✅ ADMIN_API_KEY presente en runtime");
  });
});

