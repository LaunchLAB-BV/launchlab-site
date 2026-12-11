import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";

loadEnvFile(".env.test");

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    env: { DISABLE_RATE_LIMIT: "true", NODE_ENV: "test" },
  },
});
