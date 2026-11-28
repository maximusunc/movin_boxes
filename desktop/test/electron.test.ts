// End-to-end tests of the Electron shell. Needs `npm test` (builds the game and the shell first).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ensureDisplay, launch, PROBE_DIR, pythonReady, stopDisplay, type Launched } from "./launch.ts";

const solution = (name: string) => readFileSync(join(import.meta.dirname, "../../puzzles/bfs-01/solutions", name + ".py"), "utf8");

beforeAll(() => ensureDisplay());
afterAll(() => stopDisplay());

async function setCode(l: Launched, code: string): Promise<void> {
  await l.page.click(".cm-content");
  await l.page.keyboard.press("ControlOrMeta+a");
  await l.page.keyboard.press("Delete");
  await l.page.keyboard.insertText(code);
}
async function runAndWait(l: Launched): Promise<string> {
  await l.page.click("#bRun");
  await l.page.waitForFunction(() => !document.getElementById("result")!.hidden && document.getElementById("bRun")!.textContent === "Run", null, { timeout: 60000 });
  return (await l.page.textContent("#rTitle"))!;
}

describe("the game in Electron", () => {
  let l: Launched;
  beforeAll(async () => { l = await launch(); await pythonReady(l.page); });
  afterAll(async () => { await l?.app.close(); });

  it("is served from app://game/, not file://", async () => {
    expect(l.page.url()).toBe("app://game/index.html");
  });

  it("is cross-origin isolated, so SharedArrayBuffer exists", async () => {
    expect(await l.page.evaluate(() => [crossOriginIsolated, typeof SharedArrayBuffer])).toEqual([true, "function"]);
  });

  it("runs and judges player code", async () => {
    await setCode(l, solution("reference"));
    expect(await runAndWait(l)).toBe("Shortest route found");
  });

  it("stops runaway Python with the interrupt, without replacing the worker", async () => {
    // A regex blow-up: one long C call that does check for interrupts, well under the line budget.
    await setCode(l, "import re\n\ndef solve(grid, start, goal):\n    re.match(r'(a+)+$', 'a' * 40 + 'b')\n    return []\n");
    await l.page.click("#bRun");
    await l.page.waitForTimeout(500);
    const t = Date.now();
    await l.page.click("#bRun");  // the Run button is Stop while running
    await l.page.waitForFunction(() => document.getElementById("bRun")!.textContent === "Run", null, { timeout: 10000 });
    const stopMs = Date.now() - t;
    expect(await l.page.textContent("#rTitle")).toBe("Stopped");
    expect(stopMs).toBeLessThan(700);  // the 750 ms grace period didn't run out, so the interrupt did it
    // The same worker carries on.
    await setCode(l, solution("reference"));
    expect(await runAndWait(l)).toBe("Shortest route found");
  });

  it("uses the locked-down web preferences", async () => {
    // getLastWebPreferences() works but isn't in Electron's typings; the behavioural tests below
    // (no Node in the page, workers or Pyodide) are the real check.
    const prefs = await l.app.evaluate(({ BrowserWindow }) =>
      (BrowserWindow.getAllWindows()[0]!.webContents as unknown as { getLastWebPreferences(): Record<string, unknown> }).getLastWebPreferences());
    expect(prefs).toMatchObject({
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      nodeIntegrationInWorker: false, nodeIntegrationInSubFrames: false, webSecurity: true
    });
  });

  it("gives the page no Node, only the two desktop calls", async () => {
    expect(await l.page.evaluate(() => [typeof (globalThis as any).require, typeof (globalThis as any).process, typeof (globalThis as any).module])).toEqual(["undefined", "undefined", "undefined"]);
    expect(await l.page.evaluate(() => Object.keys((window as any).movinDesktop).sort())).toEqual(["openSteamOverlay", "steamStatus"]);
  });

  it("refuses to navigate away or open windows", async () => {
    await l.page.evaluate(() => { location.href = "https://example.com/"; });
    await l.page.waitForTimeout(500);
    expect(l.page.url()).toBe("app://game/index.html");
    expect(await l.page.evaluate(() => window.open("https://example.com/"))).toBeNull();
  });

  it("paints the theme's background before the game loads, and has the robot icon", async () => {
    const { bg, dark } = await l.app.evaluate(({ BrowserWindow, nativeTheme }) =>
      ({ bg: BrowserWindow.getAllWindows()[0]!.getBackgroundColor().toLowerCase(), dark: nativeTheme.shouldUseDarkColors }));
    expect(bg).toBe(dark ? "#15181a" : "#e3e5e1");
    const pageBg = await l.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(pageBg).toBe(dark ? "rgb(21, 24, 26)" : "rgb(227, 229, 225)");
    await l.page.screenshot({ path: join(import.meta.dirname, "../../.desktop-shot.png") }).catch(() => {});
  });

  it("made no network requests: everything loaded from app://", async () => {
    expect(await l.app.evaluate(() => (globalThis as any).__movinBlocked)).toEqual([]);
  });

  it("reports Steam's state, and keeps working without Steam", async () => {
    const status = await l.page.evaluate(() => (window as any).movinDesktop.steamStatus());
    if (status.connected) {
      expect(status.appId).toBe(480);
      expect(await l.page.isVisible("#bOverlay")).toBe(true);
    } else {
      expect(status.reason).toMatch(/Steam isn't running/);
      expect(await l.page.textContent("#steamText")).toBe("Steam: not running");
      expect(await l.page.evaluate(() => (window as any).movinDesktop.openSteamOverlay())).toBe(false);
    }
  });
});

describe("Pyodide's JavaScript bridge can't reach Node, files or the network", () => {
  // The probe loads Pyodide WITHOUT the game's Python guard rails, under the same origin,
  // headers and CSP, and tries every way out. It shows what player code could reach even if
  // it got past the guard rails.
  let l: Launched;
  let r: { page: Record<string, string>; worker: { js: Record<string, string>; python: Record<string, unknown> } };
  beforeAll(async () => {
    l = await launch({ MOVIN_PROBE_DIR: PROBE_DIR, MOVIN_START_PATH: "__probe/index.html" });
    await l.page.waitForFunction(() => document.getElementById("out")!.textContent !== "pending", null, { timeout: 90000 });
    r = JSON.parse((await l.page.textContent("#out"))!);
  });
  afterAll(async () => { await l?.app.close(); });

  it("page: no Node globals, no eval, no outside fetches or windows", () => {
    expect(r.page).toMatchObject({ "typeof require": "undefined", "typeof process": "undefined", "typeof module": "undefined", "typeof Buffer": "undefined", crossOriginIsolated: "true" });
    for (const k of ["eval", "new Function", "fetch https", "fetch file", "blob worker"]) expect(r.page[k], k).toMatch(/^blocked/);
    expect(r.page["window.open"]).toBe("REACHED: null");
    expect(r.page["fetch own file"]).toBe("REACHED: 200");  // fetch works; the blocks are real
  });

  it("worker: no Node globals or module loading", () => {
    expect(r.worker.js).toMatchObject({ "typeof require": "undefined", "typeof process": "undefined" });
    for (const k of ["importScripts", "import node:fs", "import file", "import https"]) expect(r.worker.js[k], k).toMatch(/^blocked/);
  });

  it("Python via the js bridge: no Node, Electron or page objects", () => {
    for (const n of ["require", "process", "module", "Buffer", "electron", "ipcRenderer", "movinDesktop", "window", "document"])
      expect(r.worker.python["js." + n], n).toMatch(/^blocked: AttributeError/);
    expect(r.worker.python["js.eval"]).toMatch(/^blocked/);
    expect(r.worker.python["js.Function"]).toMatch(/^blocked/);
  });

  it("Python: only Pyodide's in-memory file system, no host files or environment", () => {
    expect(r.worker.python["open /etc/passwd"]).toMatch(/^blocked: FileNotFoundError/);
    expect(r.worker.python["open /proc/self/environ"]).toMatch(/^blocked/);
    expect(r.worker.python["host env var"]).toMatch(/^blocked: KeyError/);
  });

  it("Python: fetch reaches only the app's own files", () => {
    for (const url of ["file:///etc/passwd", "https://example.com/", "http://127.0.0.1:9/"])
      expect(r.worker.python["fetch " + url], url).toMatch(/^blocked/);
    expect(r.worker.python["fetch app://game/%2e%2e/%2e%2e/etc/passwd"]).toMatch(/^REACHED: status 40[34]$/);
    expect(r.worker.python["fetch own file"]).toBe("REACHED: status 200");
  });

  it("the shell cancels outside requests even when the CSP isn't in the way", async () => {
    // The CSP stopped the probe's requests inside the renderer. Check the shell's own network
    // filter separately, with a request from the main process through the same session.
    const outcome = await l.app.evaluate(async ({ session }) => {
      try { const res = await session.defaultSession.fetch("https://example.com/"); return "REACHED: " + res.status; }
      catch (e) { return "blocked: " + (e as Error).message; }
    });
    expect(outcome).toMatch(/^blocked/);
    const blocked: string[] = await l.app.evaluate(() => (globalThis as any).__movinBlocked);
    expect(blocked).toContain("https://example.com/");
  });
});
