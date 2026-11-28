import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Loading Pyodide takes a couple of seconds per interpreter.
    testTimeout: 60000,
    hookTimeout: 60000
  }
});
