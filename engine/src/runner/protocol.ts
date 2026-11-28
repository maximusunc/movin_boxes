// Messages between the engine and the Python harness (harness.py). Everything is plain JSON,
// so the same request can run in a Web Worker, in Node, or later on a verification server.

import type { Cell } from "../puzzle/types.ts";

/** One argument passed to the player's function. grid and list are read-tracked. */
export type RunArg =
  | { kind: "grid"; rows: number[][] }
  | { kind: "list"; items: unknown[] }
  | { kind: "tree"; values: unknown[] }
  | { kind: "cell"; at: Cell }
  | { kind: "cells"; at: Cell[] }
  | { kind: "value"; value: unknown };

export interface RunTest {
  args: RunArg[];
}

export interface RunRequest {
  code: string;
  entry: string;
  params: string[];
  tests: RunTest[];
  /** Indices of tests whose reads are recorded as events for the animation. */
  trace: number[];
  limits: { lines: number };
  /** Seed for the random module, so runs are reproducible. */
  seed: number;
  /** Cap on recorded events per traced test. */
  maxEvents?: number;
}

/**
 * One read of a tracked input while the player's code was on `line`: argument `arg`, at
 * (row, col) for a grid or index `i` (and j = -1) for a list.
 */
export type ReadEvent = [arg: number, i: number, j: number, line: number];

export interface PlayerError {
  type: string;
  message: string;
  /** 1-based line in the player's code, when known. */
  line?: number;
  /** Player frames only, innermost last. */
  traceback: string;
}

export interface Metrics {
  /** Every read of a tracked input, including repeats. */
  reads: number;
  /** Distinct cells or items read. */
  distinct: number;
  /** Lines of player code executed. */
  lines: number;
}

export interface TestRun {
  ok: boolean;
  /** The return value as JSON. Non-JSON values are tagged: {__dict}, {__set}, {__repr}, {__int}, {__float}. */
  ret?: unknown;
  error?: PlayerError;
  /** Why the run was stopped early: out of lines, or interrupted by the time limit. */
  stopped?: "lines" | "time";
  metrics: Metrics;
  stdout: string;
  warnings?: string[];
  events?: ReadEvent[];
  eventsTruncated?: boolean;
}

/** What harness.run() returns: either a setup error (syntax, forbidden code, no entry function) or one result per test. */
export type HarnessResult = { setupError: PlayerError; tests?: undefined } | { tests: TestRun[]; setupError?: undefined };

/** What a runner returns to the game, including failures outside Python. */
export type RunResult =
  | ({ kind: "done" } & HarnessResult)
  | { kind: "timeout"; seconds: number }
  | { kind: "stopped" }
  | { kind: "crashed"; message: string };
