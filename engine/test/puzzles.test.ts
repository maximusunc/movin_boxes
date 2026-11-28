// Puzzle CI: every puzzle's solution files, run through the real pipeline
// (Pyodide runtime -> judge -> scorer). reference.py must earn gold; other solutions must pass
// below gold; wrong-*.py must fail a test with a wrong answer; too-slow-*.py must run out of
// steps on at least one test.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildRequest, evaluate, type Runtime } from "../src/index.ts";
import { nodeRuntime } from "./support/node-runtime.ts";
import { PUZZLES, puzzle, solution } from "./support/puzzles.ts";

let rt: Runtime;
beforeAll(async () => { rt = await nodeRuntime(); });

const ids = readdirSync(PUZZLES, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== "tools").map(d => d.name);

describe.each(ids)("puzzle %s", id => {
  const P = puzzle(id);
  const files = readdirSync(join(PUZZLES, id, "solutions")).filter(f => f.endsWith(".py")).map(f => f.slice(0, -3));
  const failing = (f: string) => f.startsWith("wrong-") || f.startsWith("too-slow-");
  const submit = (name: string) => {
    const { request, tests } = buildRequest(P, solution(id, name), { tests: "all" });
    return evaluate(P, tests, { kind: "done", ...rt.run(request) }, { submit: true });
  };

  it("has a reference solution", () => expect(files).toContain("reference"));

  it("reference.py solves it with gold", () => {
    const e = submit("reference");
    expect(e.status, e.text).toBe("solved");
    expect(e.score?.overall).toBe("gold");
    expect(e.reveal).toBe(P.reveal);
  });

  it.each(files.filter(f => f !== "reference" && !failing(f)))("%s.py passes, below gold", name => {
    const e = submit(name);
    expect(e.status, e.text).toBe("solved");
    expect(e.score?.overall).not.toBe("gold");
  });

  it.each(files.filter(f => f.startsWith("wrong-")))("%s.py fails", name => {
    const e = submit(name);
    expect(e.status).toBe("failed");
    expect(e.score).toBeUndefined();
    expect(e.outcomes.some(o => o.status === "fail"), "fails on a wrong answer, not an error").toBe(true);
  });

  it.each(files.filter(f => f.startsWith("too-slow-")))("%s.py runs out of steps", name => {
    const e = submit(name);
    expect(e.status).toBe("failed");
    expect(e.outcomes.some(o => o.status === "stopped")).toBe(true);
  });
});
