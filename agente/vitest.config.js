import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    clearMocks: true,
    testTimeout: 15000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.js"],
      exclude: ["src/**/errors.js"],
      thresholds: {
        lines: 80,
        functions: 80,
        statements: 80,
      },
    },
  },
});
