import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Test files share one database, so they must not run in parallel.
    fileParallelism: false,
    testTimeout: 20000,
  },
});
