import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import security from "eslint-plugin-security";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Reglas de seguridad avanzadas
  {
    plugins: {
      security,
    },
    rules: {
      // Reglas de seguridad de eslint-plugin-security
      "security/detect-object-injection": "error",
      "security/detect-non-literal-regexp": "warn",
      "security/detect-non-literal-fs-filename": "error",
      "security/detect-eval-with-expression": "error",
      "security/detect-pseudoRandomBytes": "warn",
      "security/detect-possible-timing-attacks": "warn",
      "security/detect-unsafe-regex": "error",
      "security/detect-buffer-noassert": "error",
      "security/detect-child-process": "warn",
      "security/detect-disable-mustache-escape": "error",
      "security/detect-new-buffer": "warn",
      "security/detect-no-csrf-before-method-override": "error",
      
      // Prohibir eval() y Function()
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      
      // Prohibir innerHTML y dangerouslySetInnerHTML sin sanitización
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.property.name='innerHTML']",
          message: "No usar innerHTML directamente. Usar sanitización.",
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "No usar dangerouslySetInnerHTML sin sanitización.",
        },
      ],
      
      // Validación estricta de tipos TypeScript
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unsafe-assignment": "warn",
      "@typescript-eslint/no-unsafe-member-access": "warn",
      "@typescript-eslint/no-unsafe-call": "warn",
      "@typescript-eslint/no-unsafe-return": "warn",
      
      // Prohibir console.log en producción (solo console.error permitido)
      "no-console": ["warn", { allow: ["error", "warn"] }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Archivos de coverage y tests
    "coverage/**",
    "**/*.test.ts",
    "**/*.test.tsx",
    "**/*.test.js",
    "**/*.test.jsx",
  ]),
]);

export default eslintConfig;
