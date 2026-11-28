import { createReadStream, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { defineConfig, type Plugin } from "vite";

// Pyodide loads its interpreter and standard library at runtime from an indexURL. This plugin
// serves those files at /pyodide/ in dev and copies them into the build, so the game runs
// fully offline (as the Steam build must).
const PYODIDE_DIR = dirname(createRequire(import.meta.url).resolve("pyodide"));
const PYODIDE_FILES: Record<string, string> = {
  "pyodide.mjs": "text/javascript",  // the loader; the game bundles its own copy, but tools and tests can import this one
  "pyodide.asm.mjs": "text/javascript",
  "pyodide.asm.wasm": "application/wasm",
  "python_stdlib.zip": "application/zip",
  "pyodide-lock.json": "application/json"
};

function pyodideAssets(): Plugin {
  return {
    name: "pyodide-assets",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/pyodide\/([^?]+)/.exec(req.url ?? "");
        const type = m && PYODIDE_FILES[m[1]!];
        if (!type) return next();
        res.setHeader("Content-Type", type);
        createReadStream(join(PYODIDE_DIR, m![1]!)).pipe(res);
      });
    },
    generateBundle() {
      for (const f of Object.keys(PYODIDE_FILES))
        this.emitFile({ type: "asset", fileName: "pyodide/" + f, source: readFileSync(join(PYODIDE_DIR, f)) });
    }
  };
}

// Cross-origin isolation enables SharedArrayBuffer, which Pyodide's interrupt buffer needs to
// stop a runaway loop without killing the worker. The Electron shell will send the same headers.
const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp"
};

export default defineConfig({
  // Relative asset paths so the build also loads from disk inside Electron.
  base: "./",
  plugins: [pyodideAssets()],
  optimizeDeps: { exclude: ["pyodide"] },
  worker: { format: "es" },
  server: { headers: isolation },
  preview: { headers: isolation },
  build: { outDir: "dist", emptyOutDir: true, target: "es2022" }
});
