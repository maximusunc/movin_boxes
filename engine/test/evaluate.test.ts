import { beforeAll, describe, expect, it } from "vitest";
import { buildRequest, evaluate, type Runtime } from "../src/index.ts";
import { nodeRuntime } from "./support/node-runtime.ts";
import { puzzle, solution } from "./support/puzzles.ts";

let rt: Runtime;
beforeAll(async () => { rt = await nodeRuntime(); });
const P = puzzle("bfs-01");
const go = (code: string, submit: boolean) => {
  const { request, tests } = buildRequest(P, code, { tests: submit ? "all" : "visible" });
  request.limits.lines = 20000;
  return evaluate(P, tests, { kind: "done", ...rt.run(request) }, { submit });
};

describe("evaluate", () => {
  it("passes a Run on the visible test without scoring it", () => {
    const e = go(solution("bfs-01", "reference"), false);
    expect(e).toMatchObject({ status: "passed", passed: 1, total: 1 });
    expect(e.score).toBeUndefined();
    expect(e.text).toMatch(/Submit to run the hidden tests/);
  });

  it("scores a solved submission", () => {
    const e = go(solution("bfs-01", "plain"), true);
    expect(e.status).toBe("solved");
    expect(e.score).toMatchObject({ totals: { reads: 700, distinct: 567, moves: 152 }, medals: { reads: "silver" }, overall: "silver" });
  });

  it("names the first failing test", () => {
    const e = go(solution("bfs-01", "wrong-dfs"), true);
    expect(e.status).toBe("failed");
    expect(e.title).toBe("Valid, but not the shortest");
    expect(e.text).toMatch(/\(8 of 10 tests passed; first failure: .+\)/);
  });

  it("reports errors with their line", () => {
    const e = go("def solve(grid, start, goal):\n    return grid[start]\n", false);
    expect(e.outcomes[0]).toMatchObject({ status: "error", title: "Your code raised TypeError" });
    expect(e.text).toMatch(/^Line 2: row indices must be integers, not tuple/);
  });

  it("reports runaway loops", () => {
    const e = go("def solve(grid, start, goal):\n    while True:\n        pass\n", false);
    expect(e.outcomes[0]).toMatchObject({ status: "stopped", title: "Ran out of steps" });
  });

  it("reports setup errors", () => {
    expect(go("def solve(\n", false)).toMatchObject({ status: "setup", title: "Syntax error" });
    expect(go("import os\n", false)).toMatchObject({ status: "setup", title: "Your code raised ImportError" });
  });

  it("reports timeouts and crashes", () => {
    expect(evaluate(P, P.tests, { kind: "timeout", seconds: 5 }, { submit: true }).status).toBe("aborted");
    expect(evaluate(P, P.tests, { kind: "crashed", message: "x" }, { submit: true }).title).toBe("Python stopped unexpectedly");
    expect(evaluate(P, P.tests, { kind: "stopped" }, { submit: false })).toMatchObject({ status: "aborted", title: "Stopped" });
  });
});
