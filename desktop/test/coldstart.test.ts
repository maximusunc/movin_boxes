// Measures cold start in Electron: launch -> window DOM ready -> Python ready -> first judged run.
// Prints a table; fails only if startup is far outside expectations.
import { afterAll, beforeAll, expect, it } from "vitest";
import { ensureDisplay, launch, pythonReady, stopDisplay } from "./launch.ts";

beforeAll(() => ensureDisplay());
afterAll(() => stopDisplay());

const LAUNCHES = Number(process.env.COLDSTART_LAUNCHES ?? 3);

it(`cold start (${LAUNCHES} launches)`, async () => {
  const rows: number[][] = [];
  for (let i = 0; i < LAUNCHES; i++) {
    const l = await launch();
    await pythonReady(l.page);
    const ready = performance.now() - l.t0;
    await l.page.click("#bRun");
    await l.page.waitForFunction(() => !document.getElementById("result")!.hidden, null, { timeout: 60000 });
    const firstRun = performance.now() - l.t0;
    rows.push([l.domMs, ready, firstRun]);
    await l.app.close();
  }
  const med = (k: number) => rows.map(r => r[k]!).sort((a, b) => a - b)[Math.floor(rows.length / 2)]!;
  const fmt = (ms: number) => (ms / 1000).toFixed(2) + " s";
  process.stdout.write("\nCOLDSTART launch -> window DOM | Python ready | first run judged\n" +
    rows.map((r, i) => `COLDSTART #${i + 1}: ${r.map(fmt).join(" | ")}`).join("\n") +
    `\nCOLDSTART median: ${fmt(med(0))} | ${fmt(med(1))} | ${fmt(med(2))}\n`);
  expect(med(2)).toBeLessThan(30000);
});
