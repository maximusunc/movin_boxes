// Launches the real Electron app with Playwright for the tests.
import { spawn, type ChildProcess } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { _electron, type ElectronApplication, type Page } from "playwright";

const DESKTOP = join(import.meta.dirname, "..");
export const PROBE_DIR = join(import.meta.dirname, "probe");
const electronBin = createRequire(import.meta.url)("electron") as unknown as string;

let xvfb: ChildProcess | undefined;

/** Electron needs a display on Linux; start a virtual one if there isn't one. */
export function ensureDisplay(): void {
  if (process.platform !== "linux" || process.env.DISPLAY) return;
  const display = ":" + (90 + Math.floor(Math.random() * 9));
  xvfb = spawn("Xvfb", [display, "-screen", "0", "1600x1000x24", "-nolisten", "tcp"], { stdio: "ignore" });
  process.env.DISPLAY = display;
}
export function stopDisplay(): void {
  xvfb?.kill();
}

export interface Launched {
  app: ElectronApplication;
  page: Page;
  /** Milliseconds from launch to the window's DOM being ready. */
  domMs: number;
  t0: number;
}

export async function launch(env: Record<string, string> = {}): Promise<Launched> {
  const args: string[] = [];
  // Chromium refuses to run as root with its OS sandbox (containers, CI). Normal user accounts
  // keep it. Electron's renderer sandbox (no Node, limited preload) applies either way.
  if (process.getuid?.() === 0) args.push("--no-sandbox");
  const { NODE_OPTIONS: _drop, ELECTRON_RUN_AS_NODE: _drop2, ...base } = process.env;
  const t0 = performance.now();
  const app = await _electron.launch({
    executablePath: electronBin,
    args: [...args, DESKTOP],
    env: { ...base, MOVIN_STEAM_APP_ID: "480", ...env } as Record<string, string>
  });
  const page = await app.firstWindow();
  await page.waitForLoadState("domcontentloaded");
  return { app, page, domMs: performance.now() - t0, t0 };
}

/** Waits for Python, then closes the warehouse map, which opens by itself on a first launch. */
export async function pythonReady(page: Page): Promise<void> {
  await page.waitForFunction(() => document.getElementById("pyStatus")?.textContent === "Python ready", null, { timeout: 90000 });
  await page.evaluate(() => (document.getElementById("mapDialog") as HTMLDialogElement | null)?.close());
}
