// Turns a raw run result into what the game shows: a verdict per test, overall status, and a
// score for a solved submission. Pure function of (puzzle, tests, result).

import { JUDGES } from "./judge/index.ts";
import type { Verdict } from "./judge/types.ts";
import type { GridTest, Puzzle } from "./puzzle/types.ts";
import type { PlayerError, RunResult, TestRun } from "./runner/protocol.ts";
import { score, type Score, type Totals } from "./score/score.ts";

export type OutcomeStatus = "pass" | "fail" | "error" | "stopped";

export interface TestOutcome {
  test: GridTest;
  status: OutcomeStatus;
  title: string;
  text: string;
  run: TestRun;
  /** Present when the code returned normally and the judge looked at the result. */
  verdict?: Verdict;
}

export interface Evaluation {
  /**
   * "solved": a submission passed every test. "passed": a Run passed its visible tests.
   * "setup": the code didn't get as far as running tests. "aborted": timeout or crash.
   */
  status: "solved" | "passed" | "failed" | "setup" | "aborted";
  title: string;
  text: string;
  setupError?: PlayerError;
  outcomes: TestOutcome[];
  passed: number;
  total: number;
  totals?: Totals;
  /** Only when every test of a full submission passes. */
  score?: Score;
  /** The pattern reveal, only when solved. */
  reveal?: string;
}

const where = (e: PlayerError) => (e.line ? `Line ${e.line}: ` : "");

function outcome(puzzle: Puzzle, test: GridTest, run: TestRun): TestOutcome {
  if (run.stopped === "lines")
    return { test, run, status: "stopped", title: "Ran out of steps", text: `Your code ran ${puzzle.limits.lines.toLocaleString("en-US")} lines without finishing. Check for a loop that never ends, or a much slower approach than this needs.` };
  if (run.stopped === "time")
    return { test, run, status: "stopped", title: "Ran out of time", text: "Your code was stopped by the time limit. Check for a loop that never ends." };
  if (!run.ok || run.error) {
    const e = run.error ?? { type: "Error", message: "Something went wrong.", traceback: "" };
    return { test, run, status: "error", title: `Your code raised ${e.type}`, text: where(e) + e.message };
  }
  const verdict = JUDGES[puzzle.judge](test, run.ret);
  return { test, run, verdict, status: verdict.pass ? "pass" : "fail", title: verdict.title, text: verdict.text };
}

export function evaluate(puzzle: Puzzle, tests: GridTest[], result: RunResult, opts: { submit: boolean }): Evaluation {
  const empty = { outcomes: [], passed: 0, total: tests.length };
  if (result.kind === "timeout")
    return { ...empty, status: "aborted", title: "Ran out of time", text: `Your code was stopped after ${result.seconds} seconds. A single operation may be doing far too much work.` };
  if (result.kind === "stopped")
    return { ...empty, status: "aborted", title: "Stopped", text: "You stopped the run." };
  if (result.kind === "crashed")
    return { ...empty, status: "aborted", title: "Python stopped unexpectedly", text: "The interpreter stopped while running your code, possibly from running out of memory. Python has been restarted; try again." };
  if (result.setupError) {
    const e = result.setupError;
    const title = e.type === "SyntaxError" ? "Syntax error" : e.type === "LineLimit" ? "Ran out of steps" : `Your code raised ${e.type}`;
    return { ...empty, status: "setup", title, text: where(e) + e.message, setupError: e };
  }
  const outcomes = result.tests.map((run, i) => outcome(puzzle, tests[i]!, run));
  const passed = outcomes.filter(o => o.status === "pass").length;
  const totals: Totals = { reads: 0, distinct: 0, moves: 0, lines: 0 };
  for (const o of outcomes) {
    totals.reads += o.run.metrics.reads;
    totals.distinct += o.run.metrics.distinct;
    totals.lines += o.run.metrics.lines;
    totals.moves += o.verdict?.moves ?? 0;
  }
  const allPass = passed === outcomes.length && outcomes.length > 0;
  const firstBad = outcomes.find(o => o.status !== "pass");
  if (!allPass) {
    const many = outcomes.length > 1 ? ` (${passed} of ${outcomes.length} tests passed; first failure: ${firstBad!.test.name})` : "";
    return { status: "failed", title: firstBad!.title, text: firstBad!.text + many, outcomes, passed, total: outcomes.length, totals };
  }
  if (!opts.submit)
    return { status: "passed", title: outcomes[0]!.title, text: outcomes[0]!.text + " Submit to run the hidden tests.", outcomes, passed, total: outcomes.length, totals };
  return {
    status: "solved", title: "Solved", text: `All ${outcomes.length} tests passed.`,
    outcomes, passed, total: outcomes.length, totals, score: score(totals, puzzle.thresholds), reveal: puzzle.reveal
  };
}
