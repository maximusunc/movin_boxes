// How the shell serves the built game over app://game/. Kept free of Electron imports so it
// can be unit-tested in plain Node.
//
// Every response carries:
// - Cross-origin isolation (COOP + COEP), which enables SharedArrayBuffer, which Pyodide's
//   interrupt buffer needs to stop runaway Python without killing the worker.
// - A strict Content Security Policy: only this app's own files, no eval, no network. This
//   applies to workers too, so player code reaching JavaScript through Pyodide's bridge still
//   can't load or contact anything else.

import { extname, isAbsolute, join, relative, resolve } from "node:path";

export const SCHEME = "app";
export const HOST = "game";
export const ORIGIN = `${SCHEME}://${HOST}`;

export const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",  // WebAssembly compile for Pyodide; no eval or new Function
  "worker-src 'self'",
  "connect-src 'self'",                    // fetch only the app's own files (Pyodide's stdlib)
  "style-src 'self' 'unsafe-inline'",      // CodeMirror injects <style> elements at runtime
  "img-src 'self' data:",
  "font-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'"
].join("; ");

export const SECURITY_HEADERS: Record<string, string> = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": CSP,
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store"
};

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8"
};

/** The Floor Tape `bg` token per theme (design/tokens.json; a test keeps them in step). */
export const WINDOW_BG = { night: "#15181a", day: "#e3e5e1" } as const;

export type Resolved =
  | { ok: true; file: string; contentType: string }
  | { ok: false; status: 403 | 404 };

/** Maps a request URL to a file under one of the roots. Each root is [url prefix, directory]. */
export function resolveRequest(url: string, roots: ReadonlyArray<readonly [prefix: string, dir: string]>): Resolved {
  let u: URL;
  try { u = new URL(url); } catch { return { ok: false, status: 404 }; }
  if (u.protocol !== SCHEME + ":" || u.host !== HOST) return { ok: false, status: 403 };
  let path: string;
  try { path = decodeURIComponent(u.pathname); } catch { return { ok: false, status: 404 }; }
  if (path.includes("\0")) return { ok: false, status: 404 };
  if (path === "/" || path === "") path = "/index.html";
  const root = roots.find(([prefix]) => path.startsWith(prefix));
  if (!root) return { ok: false, status: 404 };
  const [prefix, dir] = root;
  const base = resolve(dir), file = resolve(join(base, path.slice(prefix.length)));
  const rel = relative(base, file);
  if (rel.startsWith("..") || isAbsolute(rel)) return { ok: false, status: 403 };
  const contentType = TYPES[extname(file).toLowerCase()];
  if (!contentType) return { ok: false, status: 404 };
  return { ok: true, file, contentType };
}

/** True for URLs the renderer may load: only the app's own scheme, plus devtools in development. */
export function isAllowedUrl(url: string, dev: boolean): boolean {
  return url.startsWith(ORIGIN + "/") || (dev && url.startsWith("devtools://"));
}
