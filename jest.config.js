/** @type {import("jest").Config} **/
module.exports = {
  testEnvironment: "node",
  preset: "ts-jest/presets/default",
  transform: {
    "^.+\\.ts$": ["ts-jest", {
      tsconfig: {
        allowJs: true,
        esModuleInterop: true,
      },
    }],
    "^.+\\.js$": ["ts-jest", {
      tsconfig: {
        allowJs: true,
        esModuleInterop: true,
      },
    }],
  },
  setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
  testMatch: [
    "**/tests/**/*.test.ts",
    "**/tests/**/*.test.js",
    "**/tests/**/*.spec.ts",
    "**/tests/**/*.spec.js",
  ],
  transformIgnorePatterns: [
    "node_modules/(?!(@supabase)/)",
  ],
  collectCoverageFrom: [
    "app/api/**/*.{js,ts}",
    "lib/**/*.{js,ts}",
    "!**/*.d.ts",
    "!**/node_modules/**",
    "!**/.next/**",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
};