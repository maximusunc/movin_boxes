// Scoring. Correctness comes first: only a submission that passes every test gets a score.
// Then, lower is better, in this order: grid reads, robot moves, lines of Python executed.
// Each metric with thresholds in the puzzle file earns gold, silver or bronze (bronze = passed).

import type { Thresholds } from "../puzzle/types.ts";

export type Medal = "gold" | "silver" | "bronze";
export type ScoredMetric = keyof Thresholds;

export interface Totals {
  /** Every grid read, summed over all tests. */
  reads: number;
  /** Distinct cells read, summed over all tests. Shown, not ranked. */
  distinct: number;
  /** Robot moves in the returned routes, summed over all tests. */
  moves: number;
  /** Lines of Python executed, summed over all tests. */
  lines: number;
}

export interface Score {
  totals: Totals;
  medals: Partial<Record<ScoredMetric, Medal>>;
  /** The lowest medal across the metrics that have thresholds. */
  overall: Medal;
}

export const RANKED: readonly ScoredMetric[] = ["reads", "moves", "lines"];
const ORDER: Medal[] = ["gold", "silver", "bronze"];

export function medalFor(value: number, t: { gold: number; silver: number } | undefined): Medal | undefined {
  if (!t) return undefined;
  return value <= t.gold ? "gold" : value <= t.silver ? "silver" : "bronze";
}

export function score(totals: Totals, thresholds: Thresholds = {}): Score {
  const medals: Score["medals"] = {};
  for (const k of RANKED) {
    const m = medalFor(totals[k], thresholds[k]);
    if (m) medals[k] = m;
  }
  const ranks = Object.values(medals).map(m => ORDER.indexOf(m));
  const overall = ranks.length ? ORDER[Math.max(...ranks)]! : "bronze";
  return { totals, medals, overall };
}

/** Sort comparator for solved submissions: fewer reads, then fewer moves, then fewer lines. */
export function compareTotals(a: Totals, b: Totals): number {
  for (const k of RANKED) if (a[k] !== b[k]) return a[k] - b[k];
  return 0;
}
