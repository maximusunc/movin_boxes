// End-to-end: the campaign, every puzzle solving in the browser, settings, and interview mode.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { preview, type PreviewServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const solution = (id: string, name: string) => readFileSync(join(ROOT, "../puzzles", id, "solutions", name + ".py"), "utf8");
const CAMPAIGN = JSON.parse(readFileSync(join(ROOT, "../puzzles/campaign.json"), "utf8")) as { chapters: Array<{ title: string; puzzles: string[] }> };
const IDS = CAMPAIGN.chapters.flatMap(c => c.puzzles);

let server: PreviewServer, browser: Browser, context: BrowserContext, page: Page;
const errors: string[] = [];

beforeAll(async () => {
  server = await preview({ root: ROOT, preview: { port: 0 }, logLevel: "error" });
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  context = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});
afterAll(async () => {
  await browser?.close();
  server?.httpServer.close();
});

/** Opens the game. `save` is written to localStorage first (keys without the "movin." prefix). */
async function open(opts: { clock?: boolean; save?: Record<string, unknown> } = {}): Promise<void> {
  if (page) await page.close();
  page = await context.newPage();
  if (opts.clock) await page.clock.install();
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(server.resolvedUrls!.local[0]!);
  if (opts.save) {
    await page.evaluate(save => { localStorage.clear(); for (const [k, v] of Object.entries(save)) localStorage.setItem("movin." + k, JSON.stringify(v)); }, opts.save);
    await page.reload();
  }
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
/** Opens a puzzle from the map. */
async function pick(id: string): Promise<void> {
  await page.click("#bMap");
  await page.click(`#mapChapters [data-puzzle="${id}"]`);
  await page.waitForFunction(() => !(document.getElementById("mapDialog") as HTMLDialogElement).open);
}

describe("the campaign", () => {
  beforeAll(() => open({ save: {} }));

  it("shows the map on first launch, with only the first chapter open", async () => {
    expect(await page.evaluate(() => (document.getElementById("mapDialog") as HTMLDialogElement).open)).toBe(true);
    expect(await page.locator(".map-chapter h3").allTextContents()).toEqual(CAMPAIGN.chapters.map(c => c.title));
    expect(await page.locator(".map-chapter.locked").count()).toBe(CAMPAIGN.chapters.length - 1);
    expect(await page.textContent(".map-chapter:nth-child(2) .map-state")).toBe("Locked: solve 1 more in Receiving to open");
    await page.click("#bCloseMap");
  });

  it("starts on the opening puzzle, with the chapter's bays in the bar", async () => {
    expect(await page.textContent("#chapterName")).toBe("Chapter 1 · Receiving");
    expect(await page.locator("#puzzles .mb-tab__bay").allTextContents()).toEqual(["BAY 01", "BAY 02"]);
    expect(await page.getAttribute('#puzzles [data-puzzle="intro-01"]', "aria-current")).toBe("true");
  });

  it("opens the next chapter after solving half of this one", async () => {
    await page.selectOption("#speed", "400");
    await setCode(solution("intro-01", "reference"));
    const r = await press("#bSubmit");
    expect(r.title).toBe("Solved");
    expect(r.text).toMatch(/Chapter 2, Aisles, is now open: see the map\./);
    await page.click("#bMap");
    expect(await page.locator(".map-chapter.locked").count()).toBe(CAMPAIGN.chapters.length - 2);
    expect(await page.textContent('#mapChapters [data-puzzle="intro-01"] .mb-tab__sub')).toMatch(/gold/);
    await page.click("#bCloseMap");
  });

  it("copies a progress report and resets progress from settings", async () => {
    await page.click("#bSettings");
    await page.click("#bReport");
    expect(await page.textContent("#reportText")).toMatch(new RegExp(`Solved 1 of ${IDS.length} bays\\.[\\s\\S]*BAY 01 Hello, robot: gold \\(reads \\d+, lines \\d+\\)`));
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Movin Boxes playtest report/);
    await page.click("#bResetProgress");
    await page.click("#bResetProgress");
    expect(await page.evaluate(() => (document.getElementById("settingsDialog") as HTMLDialogElement).open)).toBe(false);
    await page.click("#bMap");
    expect(await page.locator(".map-chapter.locked").count()).toBe(CAMPAIGN.chapters.length - 1);
    await page.click("#bCloseMap");
  });

  it("switches theme and remembers it", async () => {
    await page.click("#bSettings");
    await page.check('input[name="theme"][value="day"]');
    expect(await page.getAttribute("html", "data-theme")).toBe("day");
    await page.check('input[name="theme"][value="system"]');
    expect(await page.getAttribute("html", "data-theme")).toBeNull();
    await page.click("#bCloseSettings");
  });
});

describe("every puzzle", () => {
  beforeAll(() => open({ save: { seenMap: true, openAll: true } }));

  it.each(IDS)("%s: the reference solution earns gold, and the bar shows the pattern", async id => {
    await pick(id);
    await page.selectOption("#speed", "400");
    await setCode(solution(id, "reference"));
    const r = await press("#bSubmit");
    expect(r.title, r.text).toBe("Solved");
    expect(await page.textContent("#score caption")).toBe("Overall: gold");
    expect(await page.textContent("#reveal strong")).toMatch(/^You just used /);
    await page.waitForFunction(() => document.getElementById("phase")!.textContent === "Finished", null, { timeout: 60000 });
    expect(await page.locator(`#puzzles [data-puzzle="${id}"] .medal`).textContent()).toBe("gold");
  });

  it("keeps each puzzle's code separately", async () => {
    await pick("bfs-01");
    expect(await page.textContent(".cm-content")).toMatch(/def solve\(grid, start, goal\)/);
    await pick("topo-01");
    expect(await page.textContent(".cm-content")).toMatch(/def solve\(n, deps\)/);
  });

  it("explains a wrong answer on an answer puzzle", async () => {
    await pick("merge-01");
    await setCode(solution("merge-01", "wrong-touching"));
    expect((await press("#bSubmit")).title).toBe("Wrong answer");
  });

  it("raised no page errors", () => expect(errors).toEqual([]));
});

describe("interview mode", () => {
  beforeAll(async () => { await open({ clock: true, save: { seenMap: true, current: "bfs-01" } }); });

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
    expect(await page.isDisabled("#bMap")).toBe(true);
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
    expect(await page.textContent(".cm-content")).toMatch(/def solve\(grid, start, goal\)/);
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
