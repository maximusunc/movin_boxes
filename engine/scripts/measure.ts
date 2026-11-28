// Runs every solution file of a puzzle through the real pipeline (Pyodide -> judge -> scorer)
// and prints its totals, to set thresholds and check the solutions behave.
//   node engine/scripts/measure.ts <puzzle-id> [<puzzle-id> ...]
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadPyodide } from "pyodide";
import { buildRequest } from "../src/runner/request.ts";
import { createRuntime, PYODIDE_OPTIONS, type PyodideLike } from "../src/runner/runtime.ts";
import { evaluate } from "../src/evaluate.ts";
import { loadPuzzle } from "../src/puzzle/load.ts";

const PUZZLES = new URL("../../puzzles/", import.meta.url).pathname;
const py = await loadPyodide({ ...PYODIDE_OPTIONS });
const rt = createRuntime(py as unknown as PyodideLike, readFileSync(new URL("../src/runner/harness.py", import.meta.url), "utf8"));

for (const id of process.argv.slice(2)) {
  const P = loadPuzzle(JSON.parse(readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8")));
  console.log(`\n${id} (${P.tests.length} tests, thresholds ${JSON.stringify(P.thresholds ?? {})})`);
  for (const f of readdirSync(join(PUZZLES, id, "solutions")).filter(f => f.endsWith(".py")).sort()) {
    const { request, tests } = buildRequest(P, readFileSync(join(PUZZLES, id, "solutions", f), "utf8"), { tests: "all" });
    const e = evaluate(P, tests, { kind: "done", ...rt.run(request) }, { submit: true });
    const bad = e.outcomes.find(o => o.status !== "pass");
    console.log(`  ${f.padEnd(26)} ${e.status.padEnd(7)} ${e.passed}/${e.total}  reads=${e.totals?.reads ?? "-"}  lines=${e.totals?.lines ?? "-"}  medal=${e.score?.overall ?? "-"}` +
      (bad ? `  | first problem: ${bad.test.name}: ${bad.title}: ${bad.text.slice(0, 110)}` : ""));
  }
}
