import { kindOf } from "../kinds/index.ts";
import type { Puzzle, Test } from "../puzzle/types.ts";
import type { RunRequest } from "./protocol.ts";

export interface RequestOptions {
  /** Which tests to run: "visible" for a Run, "all" for a Submit. */
  tests: "visible" | "all";
  seed?: number;
}

/** Builds the run request for a puzzle. Returns the tests it chose, in order, alongside the request. */
export function buildRequest(puzzle: Puzzle, code: string, opts: RequestOptions): { request: RunRequest; tests: Test[] } {
  const tests = opts.tests === "visible" ? puzzle.tests.filter(t => t.visible) : puzzle.tests;
  const first = tests.findIndex(t => t.visible);
  return {
    tests,
    request: {
      code,
      entry: puzzle.entry,
      params: puzzle.params,
      tests: tests.map(t => ({ args: kindOf(t.input).args(t.input) })),
      trace: first >= 0 ? [first] : [],
      limits: { lines: puzzle.limits.lines },
      seed: opts.seed ?? 1
    }
  };
}
