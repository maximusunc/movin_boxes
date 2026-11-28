// End-to-end: every puzzle solves in the browser, and interview mode works start to finish.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { preview, type PreviewServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const solution = (id: string, name: string) => readFileSync(join(ROOT, "../puzzles", id, "solutions", name + ".py"), "utf8");
const IDS = ["bfs-01", "bfs-02", "dijkstra-01", "topo-01", "dp-01"];

let server: PreviewServer, browser: Browser, context: BrowserContext, page: Page;
const errors: string[] = [];

beforeAll(async () => {
  server = await preview({ root: ROOT, preview: { port: 0 }, logLevel: "error" });
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  context = await browser.newContext({ viewport: { width: 1360, height: 900 } });
});
afterAll(async () => {
  await browser?.close();
  server?.httpServer.close();
});

async function open(opts: { clock?: boolean } = {}): Promise<void> {
  if (page) await page.close();
  page = await context.newPage();
  if (opts.clock) await page.clock.install();
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(server.resolvedUrls!.local[0]!);
  await page.waitForFunction(() => document.getElementById("pyStatus")!.textContent === "Python ready", null, { timeout: 90000 });
}
async function setCode(code: string): Promise<void> {
  await page.click(".cm-content");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
}
async function press(button: "#bRun" | "#bSubmit"): Promise<{ title: string; text: string }> {
  await page.click(button);
  await page.waitForFunction(() => !document.getElementById("result")!.hidden && document.getElementById("bRun")!.textContent === "Run", null, { timeout: 60000 });
  return page.evaluate(() => ({ title: document.getElementById("rTitle")!.textContent!, text: document.getElementById("rText")!.textContent! }));
}
const pick = (i: number) => page.click(`#puzzles button:nth-child(${i + 1})`);

describe("every puzzle", () => {
  beforeAll(async () => { await open(); await page.evaluate(() => localStorage.clear()); await open(); });

  it("lists the puzzles in order, patterns hidden until solved", async () => {
    expect(await page.locator("#puzzles .mb-tab__bay").allTextContents()).toEqual(["BAY 01", "BAY 02", "BAY 03", "BAY 04", "BAY 05"]);
    expect(await page.locator("#puzzles .mb-tab__name").allTextContents()).toEqual(["First route", "Nearest charger", "Wet floors", "Job dependencies", "Packing a cart"]);
    expect(await page.locator("#puzzles .mb-tab__sub").allTextContents()).toEqual(Array(5).fill("Unsolved"));
  });

  it.each(IDS.map((id, i) => [id, i] as const))("%s: the reference solution earns gold, and the bar shows the pattern", async (id, i) => {
    await pick(i);
    await page.selectOption("#speed", "400");
    await setCode(solution(id, "reference"));
    const r = await press("#bSubmit");
    expect(r.title).toBe("Solved");
    expect(await page.textContent("#score caption")).toBe("Overall: gold");
    expect(await page.textContent("#reveal strong")).toMatch(/^You just used /);
    await page.waitForFunction(() => document.getElementById("phase")!.textContent === "Finished", null, { timeout: 60000 });
    expect(await page.locator(`#puzzles button:nth-child(${i + 1}) .medal`).textContent()).toBe("gold");
  });

  it("keeps each puzzle's code separately", async () => {
    await pick(0);
    expect(await page.textContent(".cm-content")).toMatch(/def solve\(grid, start, goal\)/);
    await pick(3);
    expect(await page.textContent(".cm-content")).toMatch(/def solve\(n, deps\)/);
  });

  it("explains a wrong answer on a non-grid puzzle", async () => {
    await pick(4);
    await setCode(solution("dp-01", "wrong-greedy"));
    expect((await press("#bSubmit")).title).toBe("Fits, but not the most valuable");
  });

  it("raised no page errors", () => expect(errors).toEqual([]));
});

describe("interview mode", () => {
  beforeAll(async () => { await open({ clock: true }); await pick(0); });

  async function start(minutes: 15 | 30 | 45): Promise<void> {
    await page.click("#bInterview");
    await page.check(`input[name="ivMinutes"][value="${minutes}"]`);
    await page.click("#bStartIv");
    await page.waitForSelector("#ivBar:not([hidden])");
  }

  it("locks the editor until you explain your approach", async () => {
    await start(30);
    expect(await page.textContent("#ivClock")).toBe("30:00 left");
    expect(await page.isVisible("#explain")).toBe(true);
    expect(await page.isDisabled("#bRun")).toBe(true);
    expect(await page.isDisabled("#bSubmit")).toBe(true);
    expect(await page.getAttribute(".cm-content", "contenteditable")).toBe("false");
    expect(await page.isDisabled("#puzzles button:nth-child(2)")).toBe(true);
    await page.fill("#explainText", "Use BFS.");
    expect(await page.isDisabled("#bExplain")).toBe(true);
    await page.fill("#explainText", "I will run a breadth first search with a queue from the start and remember each cell's parent to rebuild the route.");
    await page.click("#bExplain");
    expect(await page.isHidden("#explain")).toBe(true);
    expect(await page.getAttribute(".cm-content", "contenteditable")).toBe("true");
    expect(await page.textContent(".cm-content")).toMatch(/# Your BFS here/);  // starts from the starter code
  });

  it("shows only pass or fail on Run: no animation, no score", async () => {
    await setCode(solution("bfs-01", "reference"));
    const r = await press("#bRun");
    expect(r.title).toBe("Shortest route found");
    expect(r.text).toMatch(/Run shows only whether the example passes/);
    expect(await page.isHidden("#score")).toBe(true);
    expect(await page.isDisabled("#bPlay")).toBe(true);
    expect(await page.textContent("#phase")).toBe("Animation hidden until you submit");
  });

  it("reports on submit, then reveals the animation and score", async () => {
    await page.clock.fastForward("05:00");
    const r = await press("#bSubmit");
    expect(r.title).toBe("Solved");
    expect(await page.textContent("#ivReport .signal-text")).toBe("Strong hire");
    const notes = await page.locator("#ivReport li").allTextContents();
    expect(notes).toContain("Named the approach in the explanation (breadth, queue).");
    expect(notes.at(-1)).toMatch(/^Finished in 5(\.\d)? of 30 minutes\.$/);
    expect(await page.textContent("#ivReport")).toMatch(/1 run before submitting/);
    expect(await page.isVisible("#score")).toBe(true);
    expect(await page.isHidden("#ivBar")).toBe(true);
    expect(await page.isEnabled("#bPlay")).toBe(true);
  });

  it("goes back to the practice code afterwards", async () => {
    await page.click("#bBackToPractice");
    expect(await page.textContent(".cm-content")).toMatch(/prev = \{start: None\}/);  // the reference from the first suite
  });

  it("submits automatically when time runs out", async () => {
    await start(15);
    await page.fill("#explainText", "Plan: a breadth first search over the floor with a queue, keeping parents so I can rebuild the route at the end.");
    await page.click("#bExplain");
    await page.clock.fastForward("15:01");
    await page.waitForFunction(() => !document.getElementById("ivReport")!.hidden, null, { timeout: 60000 });
    const notes = await page.locator("#ivReport li").allTextContents();
    expect(notes.at(-1)).toBe("Ran out of time (15 minutes); the code was submitted as it was.");
    // The starter code returns [], which happens to pass "Goal walled off": 1 of 10.
    expect(await page.textContent("#ivReport .signal-text")).toBe("Lean no hire");
  });

  it("survives a reload mid-interview, and can be left without a report", async () => {
    await start(45);
    await open({ clock: true });
    expect(await page.isVisible("#ivBar")).toBe(true);
    await page.click("#bLeaveIv");
    await page.click("#bLeaveIv");
    expect(await page.isHidden("#ivBar")).toBe(true);
    expect(await page.isEnabled("#bInterview")).toBe(true);
  });

  it("raised no page errors", () => expect(errors).toEqual([]));
});
