import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["../tests/unit/backend/**/*.test.js", "../tests/integration/**/*.test.js"],
  },
});
