import type { GridTest, Puzzle } from "../puzzle/types.ts";
import type { RunRequest, RunTest } from "./protocol.ts";

export interface RequestOptions {
  /** Which tests to run: "visible" for a Run, "all" for a Submit. */
  tests: "visible" | "all";
  seed?: number;
}

export function gridArgs(t: GridTest): RunTest {
  return { args: [{ kind: "grid", rows: t.grid }, { kind: "cell", at: t.start }, { kind: "cell", at: t.goal }] };
}

/** Builds the run request for a puzzle. Returns the tests it chose, in order, alongside the request. */
export function buildRequest(puzzle: Puzzle, code: string, opts: RequestOptions): { request: RunRequest; tests: GridTest[] } {
  const tests = opts.tests === "visible" ? puzzle.tests.filter(t => t.visible) : puzzle.tests;
  const first = tests.findIndex(t => t.visible);
  return {
    tests,
    request: {
      code,
      entry: puzzle.entry,
      params: puzzle.params,
      tests: tests.map(gridArgs),
      trace: first >= 0 ? [first] : [],
      limits: { lines: puzzle.limits.lines },
      seed: opts.seed ?? 1
    }
  };
}
