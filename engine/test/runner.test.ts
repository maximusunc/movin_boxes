import { beforeAll, describe, expect, it } from "vitest";
import { buildRequest, type HarnessResult, type RouteInput, type RunRequest, type Runtime, type TestRun } from "../src/index.ts";
import { nodeRuntime } from "./support/node-runtime.ts";
import { puzzle, solution } from "./support/puzzles.ts";

let rt: Runtime;
beforeAll(async () => { rt = await nodeRuntime(); });

const P = puzzle("bfs-01");
const req = (code: string, tests: "visible" | "all" = "visible", lines = P.limits.lines): RunRequest => {
  const r = buildRequest(P, code, { tests }).request;
  r.limits.lines = lines;
  return r;
};
const tests = (res: HarnessResult): TestRun[] => {
  if (res.setupError) throw new Error("setup failed: " + JSON.stringify(res.setupError));
  return res.tests;
};
const first = (code: string, lines?: number): TestRun => tests(rt.run(req(code, "visible", lines)))[0]!;
const wrap = (body: string) => "def solve(grid, start, goal):\n" + body.split("\n").map(l => "    " + l).join("\n") + "\n";

function shortest(t: RouteInput): number {
  const R = t.grid.length, C = t.grid[0]!.length, d = new Map([[t.start.join(), 0]]), q = [t.start];
  while (q.length) {
    const [r, c] = q.shift()!;
    if (r === t.goal[0] && c === t.goal[1]) return d.get([r, c].join())!;
    for (const [nr, nc] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]] as const)
      if (nr >= 0 && nc >= 0 && nr < R && nc < C && t.grid[nr]![nc] === 0 && !d.has([nr, nc].join())) { d.set([nr, nc].join(), d.get([r, c].join())! + 1); q.push([nr, nc]); }
  }
  return -1;
}

describe("running solutions", () => {
  it("runs the reference solution on every test", () => {
    const out = tests(rt.run(req(solution("bfs-01", "reference"), "all")));
    expect(out).toHaveLength(P.tests.length);
    out.forEach((r, i) => {
      expect(r.ok, r.error?.message).toBe(true);
      const d = shortest(P.tests[i]!.input as RouteInput), path = r.ret as number[][];
      expect(path.length).toBe(d < 0 ? 0 : d + 1);
    });
  });

  it("records read events only for the traced test", () => {
    const out = tests(rt.run(req(solution("bfs-01", "reference"), "all")));
    expect(out[0]!.events!.length).toBe(out[0]!.metrics.reads);
    expect(out.slice(1).every(r => r.events === undefined)).toBe(true);
    const [arg, r, c, line] = out[0]!.events![0]!;
    expect(arg).toBe(0);
    expect((P.tests[0]!.input as RouteInput).grid[r]![c]).toBeDefined();
    expect(line).toBe(22);  // `if grid[nr][nc] == 0:` in reference.py
    expect(out[0]!.metrics.distinct).toBeLessThanOrEqual(out[0]!.metrics.reads);
    expect(out[0]!.metrics.lines).toBeGreaterThan(0);
  });

  it("charges the wasteful solution more reads", () => {
    const sum = (code: string) => tests(rt.run(req(code, "all"))).reduce((a, r) => a + r.metrics.reads, 0);
    expect(sum(solution("bfs-01", "slow"))).toBeGreaterThan(sum(solution("bfs-01", "reference")));
  });

  it("counts slices, iteration and `in` as reads", () => {
    expect(first(wrap("a = grid[0][0:3]\nb = list(grid[1])\nc = 1 in grid[2]\nreturn []")).metrics.reads).toBe(3 + 8 + 2);  // `in` stops at row 2's first shelf
    expect(first(wrap("return [len(grid), len(grid[0])]")).metrics.reads).toBe(0);
  });

  it("captures print output per test", () => {
    const r = first(wrap('print("hello", start)\nreturn []'));
    expect(r.stdout).toBe("hello (0, 0)\n");
  });

  it("tags return values that aren't JSON", () => {
    expect(first(wrap("return {(1, 2)}")).ret).toEqual({ __set: [[1, 2]] });
    expect(first(wrap("return 2 ** 80")).ret).toEqual({ __int: String(2n ** 80n) });
    expect(first(wrap("return float('inf')")).ret).toEqual({ __float: "inf" });
  });
});

describe("tracked lists", () => {
  const listReq = (body: string): TestRun => {
    const r: RunRequest = {
      code: "def solve(n, deps):\n" + body.split("\n").map(l => "    " + l).join("\n") + "\n",
      entry: "solve", params: ["n", "deps"], trace: [0], limits: { lines: 10000 }, seed: 1,
      tests: [{ args: [{ kind: "value", value: 3 }, { kind: "list", items: [[0, 1], [1, 2]] }] }]
    };
    return tests(rt.run(r))[0]!;
  };

  it("counts each item read with its argument index", () => {
    const r = listReq("a = deps[0]\nfor x in deps:\n    pass\nreturn [len(deps), a]");
    expect(r.ret).toEqual([2, [0, 1]]);
    expect(r.metrics.reads).toBe(3);
    expect(r.metrics.distinct).toBe(2);
    expect(r.events).toEqual([[1, 0, -1, 2], [1, 0, -1, 3], [1, 1, -1, 3]]);
  });

  it("hands out tuples and stays read-only", () => {
    expect(listReq("return type(deps[0]).__name__ if False else str(deps[1])").ret).toBe("(1, 2)");
    expect(listReq("deps[0] = (5, 5)\nreturn []").error?.message).toMatch(/read-only/);
    expect(listReq("deps.append(1)\nreturn []").error?.type).toBe("AttributeError");
  });

  it("supports negative indices and slices like a list", () => {
    expect(listReq("return [deps[-1], deps[0:1]]").ret).toEqual([[1, 2], [[0, 1]]]);
    expect(listReq("return deps[5]").error?.message).toMatch(/out of range/);
  });
});

describe("stopping runaway code", () => {
  it("stops an infinite loop at the line budget", () => {
    const r = first(wrap("while True:\n    pass"), 5000);
    expect(r.ok).toBe(false);
    expect(r.stopped).toBe("lines");
    expect(r.metrics.lines).toBe(5001);
  });

  it("can't be dodged with a bare except", () => {
    const r = first(wrap("while True:\n    try:\n        x = 1\n    except:\n        pass"), 5000);
    expect(r.stopped).toBe("lines");
  });

  it("stops code that catches the stop and returns anyway", () => {
    const r = first(wrap("try:\n    while True:\n        pass\nexcept BaseException:\n    return [start]"), 5000);
    expect(r.stopped).toBe("lines");
  });

  it("stops a loop at the top level before solve() runs", () => {
    const res = rt.run(req("while True:\n    pass\n", "visible", 5000));
    expect(res.setupError?.type).toBe("LineLimit");
  });

  it("explains runaway recursion", () => {
    const r = first("def solve(grid, start, goal):\n    return solve(grid, start, goal)\n");
    expect(r.error?.type).toBe("RecursionError");
    expect(r.error?.message).toMatch(/base case/);
  });
});

describe("errors", () => {
  it("reports syntax errors with a line", () => {
    const e = rt.run(req("def solve(grid, start, goal)\n    return []\n")).setupError!;
    expect(e.type).toBe("SyntaxError");
    expect(e.line).toBe(1);
  });

  it("reports runtime errors with the player's line and frames only", () => {
    const r = first("def helper(x):\n    return x[99]\n\ndef solve(grid, start, goal):\n    return helper([])\n");
    expect(r.error).toMatchObject({ type: "IndexError", line: 2 });
    expect(r.error!.traceback).toBe("Line 5, in solve\nLine 2, in helper");
  });

  it("explains reading off the floor", () => {
    expect(first(wrap("return grid[0][99]")).error?.message).toMatch(/column 99 is off the warehouse floor/);
  });

  it("warns about negative indices wrapping around", () => {
    const r = first(wrap("grid[0][-1]\nreturn []"));
    expect(r.ok).toBe(true);
    expect(r.warnings?.[0]).toMatch(/negative column index/);
  });

  it("asks for the entry function", () => {
    expect(rt.run(req("def walk(grid):\n    pass\n")).setupError?.message).toBe("Define a function named solve(grid, start, goal).");
  });
});

describe("sandbox guard rails", () => {
  it("allows the usual interview modules", () => {
    const code = "import heapq, math, itertools, functools, bisect\nfrom collections import deque, Counter, defaultdict\nfrom dataclasses import dataclass\n\n@dataclass\nclass P:\n    r: int\n\n" + wrap("return [P(1).r, math.inf > 0]");
    expect(first(code).ret).toEqual([1, true]);
  });

  it("blocks other imports", () => {
    for (const m of ["os", "sys", "js", "pyodide", "subprocess", "time"]) {
      const e = rt.run(req("import " + m + "\n" + wrap("return []"))).setupError!;
      expect(e.type, m).toBe("ImportError");
      expect(e.line).toBe(1);
    }
    expect(first(wrap("import os\nreturn []")).error?.type).toBe("ImportError");
  });

  it("removes file, eval and introspection builtins", () => {
    for (const fn of ["open('x')", "eval('1')", "exec('1')", "compile('1', 'x', 'exec')", "globals()", "vars(grid)", "input()"])
      expect(first(wrap(fn + "\nreturn []")).error?.type, fn).toBe("NameError");
  });

  it("blocks underscore attributes that could read the grid without counting", () => {
    expect(rt.run(req(wrap("return grid._rows"))).setupError).toMatchObject({ type: "Forbidden", line: 2 });
    expect(rt.run(req(wrap("return ().__class__.__base__.__subclasses__()"))).setupError?.type).toBe("Forbidden");
    expect(first(wrap("return getattr(grid, '_rows')")).error?.type).toBe("AttributeError");
  });

  it("allows private attributes on your own classes", () => {
    const ok = "class Q:\n    def __init__(self):\n        self._items = [7]\n    def top(self):\n        return self._items[0]\n\n" + wrap("return Q().top()");
    expect(first(ok).ret).toBe(7);
  });

  it("keeps the floor read-only", () => {
    expect(first(wrap("grid[0][0] = 1\nreturn []")).error?.message).toMatch(/read-only/);
  });
});

describe("reproducibility", () => {
  const code = "import random\n" + wrap("s = {'aisle', 'dock', 'rack', 'belt', 'bay'}\nprint(list(s), random.random())\nreturn sorted(s)");

  it("gives identical results for identical requests", () => {
    const a = JSON.stringify(rt.run(req(solution("bfs-01", "reference"), "all")));
    const b = JSON.stringify(rt.run(req(solution("bfs-01", "reference"), "all")));
    expect(a).toBe(b);
    expect(JSON.stringify(rt.run(req(code)))).toBe(JSON.stringify(rt.run(req(code))));
  });

  it("gives identical results in a fresh interpreter", async () => {
    const other = await nodeRuntime();
    expect(JSON.stringify(other.run(req(code)))).toBe(JSON.stringify(rt.run(req(code))));
    expect(JSON.stringify(other.run(req(solution("bfs-01", "reference"), "all")))).toBe(JSON.stringify(rt.run(req(solution("bfs-01", "reference"), "all"))));
  });

  it("doesn't let one run's monkeypatching leak into the next", () => {
    expect(first("import collections\ncollections.deque = None\n" + wrap("return []")).ok).toBe(true);
    expect(first(solution("bfs-01", "reference")).ok).toBe(true);
  });
});
