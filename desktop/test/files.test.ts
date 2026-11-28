import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CSP, isAllowedUrl, resolveRequest, SECURITY_HEADERS, WINDOW_BG } from "../src/files.ts";

const ROOTS = [["/__probe/", "/srv/probe"], ["/", "/srv/game"]] as const;

describe("resolveRequest", () => {
  it("serves the game's files with their types", () => {
    expect(resolveRequest("app://game/", ROOTS)).toEqual({ ok: true, file: "/srv/game/index.html", contentType: "text/html; charset=utf-8" });
    expect(resolveRequest("app://game/pyodide/pyodide.asm.wasm", ROOTS)).toMatchObject({ ok: true, contentType: "application/wasm" });
    expect(resolveRequest("app://game/__probe/x.js", ROOTS)).toMatchObject({ ok: true, file: "/srv/probe/x.js" });
  });

  it("refuses paths that climb out of the root", () => {
    // The URL parser resolves dot segments (even percent-encoded) before we see the path...
    expect(resolveRequest("app://game/%2e%2e/%2e%2e/etc/passwd.txt", ROOTS)).toMatchObject({ ok: true, file: "/srv/game/etc/passwd.txt" });
    // ...but encoded slashes survive it, and decoding them must not escape the root.
    expect(resolveRequest("app://game/a/%2e%2e%2f%2e%2e%2f%2e%2e%2fetc/x.txt", ROOTS)).toEqual({ ok: false, status: 403 });
  });

  it("refuses other hosts, schemes and unknown file types", () => {
    expect(resolveRequest("app://other/index.html", ROOTS)).toEqual({ ok: false, status: 403 });
    expect(resolveRequest("file:///srv/game/index.html", ROOTS)).toEqual({ ok: false, status: 403 });
    expect(resolveRequest("app://game/secret.key", ROOTS)).toEqual({ ok: false, status: 404 });
    expect(resolveRequest("app://game/%00.js", ROOTS)).toEqual({ ok: false, status: 404 });
  });
});

describe("headers", () => {
  it("isolate the page and lock down scripts and connections", () => {
    expect(SECURITY_HEADERS["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(SECURITY_HEADERS["Cross-Origin-Embedder-Policy"]).toBe("require-corp");
    expect(CSP).toContain("default-src 'none'");
    expect(CSP).toContain("connect-src 'self'");
    expect(CSP).not.toMatch(/'unsafe-eval'|\*/);  // 'wasm-unsafe-eval' is allowed, plain eval isn't
  });

  it("allow only the app's own URLs", () => {
    expect(isAllowedUrl("app://game/index.html", false)).toBe(true);
    expect(isAllowedUrl("app://gamex/index.html", false)).toBe(false);
    expect(isAllowedUrl("https://example.com/", false)).toBe(false);
    expect(isAllowedUrl("file:///etc/passwd", false)).toBe(false);
    expect(isAllowedUrl("devtools://devtools/x", false)).toBe(false);
    expect(isAllowedUrl("devtools://devtools/x", true)).toBe(true);
  });
});

describe("window background", () => {
  it("matches the design system's bg token in both themes", () => {
    const tokens = JSON.parse(readFileSync(new URL("../../design/tokens.json", import.meta.url), "utf8"));
    const bg = tokens.color.tokens.find((t: { name: string }) => t.name === "bg").value;
    expect(WINDOW_BG).toEqual({ night: bg.night, day: bg.day });
  });
});
