// End-to-end test of the vertical slice: the built game in headless Chromium, with Pyodide
// running in a Web Worker. Run `npm run build` first (npm run test:e2e does both).
//
// Uses the Chromium that matches the installed Playwright version; set CHROMIUM_PATH to use a
// different binary.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { preview, type PreviewServer } from "vite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const solution = (name: string) => readFileSync(join(ROOT, "../puzzles/bfs-01/solutions", name + ".py"), "utf8");

let server: PreviewServer, browser: Browser, context: BrowserContext, page: Page, url: string;
const errors: string[] = [];

beforeAll(async () => {
  server = await preview({ root: ROOT, preview: { port: 0 }, logLevel: "error" });
  url = server.resolvedUrls!.local[0]!;
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  // One context for the whole file, so localStorage survives "reloads" (new pages).
  context = await browser.newContext({ viewport: { width: 1360, height: 900 } });
});
afterAll(async () => {
  await browser?.close();
  server?.httpServer.close();
});

async function openGame(fresh = true): Promise<void> {
  if (page) await page.close();
  page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(url);
  if (fresh) {
    // A known save: the map already seen, on First route (bay 2).
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem("movin.seenMap", "true"); localStorage.setItem("movin.current", JSON.stringify("bfs-01")); });
    await page.reload();
  }
  await page.waitForFunction(() => document.getElementById("pyStatus")!.textContent === "Python ready", null, { timeout: 90000 });
}
beforeEach(() => { errors.length = 0; });

async function setCode(code: string): Promise<void> {
  await page.click(".cm-content");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);  // one input event, so no auto-indent
}
async function press(button: "#bRun" | "#bSubmit"): Promise<{ title: string; text: string; cls: string }> {
  await page.click(button);
  await page.waitForFunction(() => !document.getElementById("result")!.hidden && document.getElementById("bRun")!.textContent === "Run", null, { timeout: 60000 });
  return page.evaluate(() => ({
    title: document.getElementById("rTitle")!.textContent!, text: document.getElementById("rText")!.textContent!,
    cls: document.getElementById("result")!.className
  }));
}
const finished = () => page.waitForFunction(() => document.getElementById("phase")!.textContent === "Finished", null, { timeout: 60000 });

describe("BFS vertical slice", () => {
  beforeAll(() => openGame());

  it("loads Python in a cross-origin isolated worker", async () => {
    expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
    expect(await page.textContent("#puzzleTitle")).toBe("First route");
    expect(await page.isHidden("#puzzlePattern")).toBe(true);  // revealed only after a solve
  });

  it("judges the starter code", async () => {
    const r = await press("#bRun");
    expect(r).toMatchObject({ title: "No route returned", cls: "result failed" });
    expect(r.text).toBe("You returned [], but the goal is reachable in 13 moves.");
  });

  it("animates reads with the running line, then drives the robot", async () => {
    await page.selectOption("#speed", "15");
    await setCode(solution("reference"));
    const r = await press("#bRun");
    expect(r.cls).toBe("result passed");
    await page.waitForFunction(() => +document.getElementById("sReads")!.textContent! >= 3);
    expect(await page.textContent("#phase")).toMatch(/Replaying your reads/);
    expect(await page.locator(".cm-running-line").count()).toBe(1);
    await page.selectOption("#speed", "400");
    await finished();
    expect(await page.textContent("#sReads")).toBe("45");
    expect(await page.locator(".cm-running-line").count()).toBe(0);
    // Scrubbing back to the start shows no reads.
    await page.$eval("#scrub", el => { (el as HTMLInputElement).value = "0"; el.dispatchEvent(new Event("input")); });
    expect(await page.textContent("#sReads")).toBe("1");
  });

  it("scores a submission and names the pattern", async () => {
    const r = await press("#bSubmit");
    expect(r).toMatchObject({ title: "Solved", cls: "result solved" });
    // Solving the first chapter's second bay also opens chapter 2.
    expect(r.text).toBe("All 10 tests passed. Chapter 2, Aisles, is now open: see the map.");
    expect(await page.textContent("#score caption")).toBe("Overall: gold");
    expect(await page.textContent("#reveal strong")).toBe("You just used BFS.");
    expect(await page.textContent("#puzzlePattern")).toBe("BFS");
    expect(await page.locator("#tests li.pass").count()).toBe(10);
  });

  it("gives a worse medal to a wasteful solution", async () => {
    await setCode(solution("plain"));
    await press("#bSubmit");
    expect(await page.textContent("#score caption")).toBe("Overall: silver");
  });

  it("fails a route that isn't shortest, and says why", async () => {
    await setCode(solution("wrong-dfs"));
    const r = await press("#bSubmit");
    // Valid but not the best is a warning (amber, "!"), not a red cross.
    expect(r).toMatchObject({ title: "Valid, but not the shortest", cls: "result warn" });
    expect(await page.textContent("#rIcon")).toBe("!");
    expect(r.text).toMatch(/^Your route takes 15 moves\. The shortest takes 13, so yours is 2 longer\./);
    expect(await page.isVisible("#score caption")).toBe(false);
  });

  it("shows a crash where the route breaks a rule", async () => {
    await setCode(solution("wrong-diagonal"));
    const r = await press("#bRun");
    expect(r.title).toBe("Robot crashed");
    expect(r.text).toMatch(/diagonally/);
  });

  it("marks the line of a syntax error", async () => {
    await setCode("def solve(grid, start, goal)\n    return []\n");
    const r = await press("#bRun");
    expect(r).toMatchObject({ title: "Syntax error", cls: "result setup" });
    expect(r.text).toMatch(/^Line 1: /);
    expect(await page.locator(".cm-error-line").count()).toBe(1);
  });

  it("stops an infinite loop and keeps working", async () => {
    await setCode("def solve(grid, start, goal):\n    while True:\n        pass\n");
    const r = await press("#bRun");
    expect(r.title).toBe("Ran out of steps");
    await setCode(solution("reference"));
    expect((await press("#bRun")).cls).toBe("result passed");
  });

  it("recovers from code that hangs inside one C call", async () => {
    await setCode("def solve(grid, start, goal):\n    return sum(range(10 ** 11))\n");
    const r = await press("#bRun");
    expect(r.title).toBe("Ran out of time");
    await setCode(solution("reference"));
    expect((await press("#bRun")).cls).toBe("result passed");
  });

  it("keeps your code and the revealed pattern after a reload", async () => {
    await setCode("# my work\n" + solution("reference"));
    await page.waitForTimeout(400);  // the editor saves after 300 ms
    await openGame(false);
    expect(await page.textContent(".cm-content")).toMatch(/^# my work/);
    expect(await page.textContent("#puzzlePattern")).toBe("BFS");
  });

  it("raised no page errors", () => {
    expect(errors).toEqual([]);
  });
});
