import { afterAll, describe, expect, it } from "vitest";
import { buildRequest, Supervisor, type HarnessResult, type Isolate } from "../src/index.ts";
import { nodeIsolate } from "./support/node-isolate.ts";
import { puzzle, solution } from "./support/puzzles.ts";

const P = puzzle("bfs-01");
const request = (code: string, lines = P.limits.lines) => {
  const r = buildRequest(P, code, { tests: "visible" }).request;
  r.limits.lines = lines;
  return r;
};
const OK: HarnessResult = { tests: [] };

/** A scripted isolate for testing the supervisor's control flow without Pyodide. */
function fake(behavior: "ok" | "hang" | "crash" | "interruptible", log: string[], name: string): Isolate {
  let wake: (() => void) | undefined;
  return {
    ready: Promise.resolve(),
    run() {
      log.push("run " + name);
      if (behavior === "ok") return Promise.resolve(OK);
      if (behavior === "crash") return Promise.reject(new Error("worker died"));
      return new Promise(res => { wake = () => res(OK); });
    },
    interrupt() { log.push("interrupt " + name); if (behavior === "interruptible") wake?.(); },
    terminate() { log.push("terminate " + name); }
  };
}

describe("Supervisor control flow", () => {
  const make = (behaviors: Array<Parameters<typeof fake>[0]>) => {
    const log: string[] = [];
    let n = 0;
    const sup = new Supervisor(() => { const i = n++; return fake(behaviors[i] ?? "ok", log, "#" + i); }, { graceMs: 20 });
    return { sup, log };
  };

  it("returns the harness result", async () => {
    const { sup } = make(["ok"]);
    expect(await sup.run(request(""), 1)).toEqual({ kind: "done", tests: [] });
  });

  it("interrupts, then terminates and switches to the warm spare", async () => {
    const { sup, log } = make(["hang", "ok", "ok"]);
    expect(await sup.run(request(""), 0.05)).toEqual({ kind: "timeout", seconds: 0.05 });
    expect(log).toEqual(["run #0", "interrupt #0", "terminate #0"]);
    expect(await sup.run(request(""), 1)).toEqual({ kind: "done", tests: [] });
    expect(log.at(-1)).toBe("run #1");
  });

  it("keeps the isolate when an interrupt works", async () => {
    const { sup, log } = make(["interruptible"]);
    expect((await sup.run(request(""), 0.05)).kind).toBe("timeout");
    expect(log).not.toContain("terminate #0");
  });

  it("recovers from a crash", async () => {
    const { sup, log } = make(["crash", "ok", "ok"]);
    expect(await sup.run(request(""), 1)).toEqual({ kind: "crashed", message: "worker died" });
    expect(log).toContain("terminate #0");
    expect((await sup.run(request(""), 1)).kind).toBe("done");
  });

  it("stops on request, interrupting first", async () => {
    const { sup, log } = make(["interruptible"]);
    const run = sup.run(request(""), 10);
    await new Promise(r => setTimeout(r, 10));
    sup.stop();
    expect(await run).toEqual({ kind: "stopped" });
    expect(log).toEqual(["run #0", "interrupt #0"]);
  });

  it("replaces the isolate when a stop request is ignored", async () => {
    const { sup, log } = make(["hang", "ok", "ok"]);
    const run = sup.run(request(""), 10);
    await new Promise(r => setTimeout(r, 10));
    sup.stop();
    expect(await run).toEqual({ kind: "stopped" });
    expect(log).toContain("terminate #0");
    expect((await sup.run(request(""), 1)).kind).toBe("done");
  });

  it("ignores stop when nothing is running", () => {
    const { sup } = make(["ok"]);
    expect(() => sup.stop()).not.toThrow();
  });

  it("creates the spare only after the first isolate is ready", async () => {
    let made = 0, ready!: () => void;
    const sup = new Supervisor(() => {
      made++;
      return { ready: made === 1 ? new Promise<void>(r => { ready = r; }) : Promise.resolve(), run: () => Promise.resolve(OK), terminate() {} };
    });
    await new Promise(r => setTimeout(r, 10));
    expect(made).toBe(1);
    ready();
    await sup.ready;
    await new Promise(r => setTimeout(r, 0));
    expect(made).toBe(2);
  });

  it("refuses overlapping runs", async () => {
    const { sup } = make(["interruptible"]);
    const a = sup.run(request(""), 0.05);
    await expect(sup.run(request(""), 1)).rejects.toThrow(/already in progress/);
    await a;
  });
});

describe("Supervisor with real Pyodide workers", () => {
  const terminated: number[] = [];
  let made = 0;
  const sup = new Supervisor(() => {
    const iso = nodeIsolate(), n = made++, end = iso.terminate.bind(iso);
    iso.terminate = () => { terminated.push(n); end(); };
    return iso;
  }, { graceMs: 500 });
  afterAll(() => sup.dispose());

  it("runs a solution in a worker", async () => {
    const r = await sup.run(request(solution("bfs-01", "reference")), 10);
    expect(r.kind).toBe("done");
    if (r.kind === "done") expect(r.tests![0]!.ok).toBe(true);
  });

  it("interrupts a Python loop the line budget allows, without losing the worker", async () => {
    await sup.ready;
    const t = Date.now();
    const r = await sup.run(request("def solve(grid, start, goal):\n    while True:\n        pass\n", 10 ** 12), 1);
    expect(r.kind).toBe("timeout");
    expect(Date.now() - t).toBeLessThan(1400);  // stopped by the interrupt, before the grace period ran out
    expect(terminated).toEqual([]);
  });

  it("terminates a C-level operation the interrupt can't reach, then carries on", async () => {
    // One C call that runs for minutes and never checks for interrupts.
    const r = await sup.run(request("def solve(grid, start, goal):\n    return sum(range(10 ** 11))\n"), 1);
    expect(r.kind).toBe("timeout");
    expect(terminated).toEqual([0]);
    const t = Date.now();
    const next = await sup.run(request(solution("bfs-01", "reference")), 10);
    expect(next.kind).toBe("done");
    expect(Date.now() - t).toBeLessThan(1500);  // the spare was already warm
  });
});
