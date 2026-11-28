import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths so the build also loads from disk inside Electron.
  base: "./",
  build: { outDir: "dist", emptyOutDir: true }
});
