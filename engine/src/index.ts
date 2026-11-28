// Public API of the engine. The engine never touches the DOM, so the same code runs in the
// game UI, in a Web Worker, and headless in Node (tests, and later score verification).
// engine/tsconfig.json leaves out the DOM typings to enforce that.

export const ENGINE_VERSION = "0.2.0";

export { byOrder, loadPuzzle, PuzzleError } from "./puzzle/load.ts";
export type * from "./puzzle/types.ts";

export { KINDS, kindOf } from "./kinds/index.ts";
export type { ArgShape, KindSpec, Verdict } from "./kinds/types.ts";
export { cheapestCost, checkRoute, GridRoute, shortestMoves, tileCost, WeightedRoute } from "./kinds/route.ts";
export { GridDistances, nearestCharger } from "./kinds/distances.ts";
export { JobOrder, topoOrder } from "./kinds/order.ts";
export { bestValue, Cart } from "./kinds/cart.ts";
export { pyRepr } from "./kinds/util.ts";

export type * from "./runner/protocol.ts";
export { buildRequest } from "./runner/request.ts";
export { createRuntime, PYODIDE_OPTIONS } from "./runner/runtime.ts";
export type { PyodideLike, Runtime } from "./runner/runtime.ts";
export { Supervisor } from "./runner/supervisor.ts";
export type { Isolate, SupervisorOptions } from "./runner/supervisor.ts";

export { compareTotals, medalFor, RANKED, score } from "./score/score.ts";
export type { Medal, Score, ScoredMetric, Totals } from "./score/score.ts";
export { evaluate } from "./evaluate.ts";
export type { Evaluation, OutcomeStatus, TestOutcome } from "./evaluate.ts";

export { buildTimeline, readIndex } from "./sim/timeline.ts";
export type { Frame, Timeline } from "./sim/timeline.ts";

export { explain, finishInterview, MIN_WORDS, namedKeywords, recordRun, startInterview, TIME_LIMITS, timeLeft, wordCount } from "./interview/session.ts";
export type { InterviewReport, InterviewState, Signal } from "./interview/session.ts";

export { Answer, matches, plain } from "./kinds/answer.ts";

export { CampaignError, loadCampaign, needToOpenNext, progress } from "./campaign/campaign.ts";
export type { Campaign, Chapter, ChapterStatus, Progress, PuzzleStatus, RawCampaign, RawChapter } from "./campaign/campaign.ts";
