// Public API of the engine. The engine never touches the DOM, so the same code runs in the
// game UI, in a Web Worker, and headless in Node (tests, and later score verification).
// engine/tsconfig.json leaves out the DOM typings to enforce that.

export const ENGINE_VERSION = "0.1.0";

export { loadPuzzle, parseMap, PuzzleError } from "./puzzle/load.ts";
export type * from "./puzzle/types.ts";

export type * from "./runner/protocol.ts";
export { buildRequest, gridArgs } from "./runner/request.ts";
export { createRuntime, PYODIDE_OPTIONS } from "./runner/runtime.ts";
export type { PyodideLike, Runtime } from "./runner/runtime.ts";
export { Supervisor } from "./runner/supervisor.ts";
export type { Isolate, SupervisorOptions } from "./runner/supervisor.ts";

export { JUDGES } from "./judge/index.ts";
export { judgeShortestPath, pyRepr, shortestMoves } from "./judge/shortest-path.ts";
export type * from "./judge/types.ts";

export { compareTotals, medalFor, RANKED, score } from "./score/score.ts";
export type { Medal, Score, ScoredMetric, Totals } from "./score/score.ts";
export { evaluate } from "./evaluate.ts";
export type { Evaluation, OutcomeStatus, TestOutcome } from "./evaluate.ts";

export { buildTimeline } from "./sim/timeline.ts";
export type { Frame, Timeline } from "./sim/timeline.ts";
