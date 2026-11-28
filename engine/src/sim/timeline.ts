// Turns a recorded run into animation frames. Playback never re-runs the player's code: every
// frame is a pure function of (test, run log, verdict), so what you watch is what happened, and
// scrubbing to any tick gives the same picture.
//
// Phases: "search" replays each read of a tracked input in order (one tick per read). For route
// puzzles, "drive" then moves the robot along the returned route (one tick per legal move, plus
// one for a crash). "done" is the final picture; views draw the answer (distances, order, cart)
// on it from the verdict.

import { kindOf } from "../kinds/index.ts";
import type { ArgShape, Verdict } from "../kinds/types.ts";
import type { Cell, Test } from "../puzzle/types.ts";
import type { TestRun } from "../runner/protocol.ts";

export interface Frame {
  phase: "search" | "drive" | "done";
  tick: number;
  /** What was read on this tick: argument index, then (row, col) for a grid or (index, -1) for a list. */
  reading?: { arg: number; i: number; j: number };
  /** The player's source line on this tick, for highlighting in the editor. */
  line?: number;
  /** Reads so far for each tracked argument (null if untracked). Grids are row-major. */
  reads: Array<Uint32Array | null>;
  /** Total reads so far. */
  readCount: number;
  /** Route puzzles: where the robot is, the cells driven through, and a crash. */
  robot?: Cell;
  trail?: Cell[];
  crash?: Cell;
}

export interface Timeline {
  readonly searchTicks: number;
  readonly driveTicks: number;
  /** Total ticks; frame(length - 1) is the final picture. */
  readonly length: number;
  /** True if the run recorded more reads than the log kept. */
  readonly truncated: boolean;
  readonly shapes: readonly ArgShape[];
  frame(tick: number): Frame;
}

const size = (s: ArgShape) => (s ? (s.kind === "grid" ? s.rows * s.cols : s.length) : 0);
/** Index into a Frame.reads array for (i, j). */
export const readIndex = (s: ArgShape, i: number, j: number) => (s && s.kind === "grid" ? i * s.cols + j : i);

export function buildTimeline(test: Test, run: TestRun | undefined, verdict?: Verdict): Timeline {
  const shapes = kindOf(test.input).shapes(test.input);
  const events = run?.events ?? [];
  const searchTicks = events.length;
  const start = "start" in test.input ? test.input.start : undefined;

  // For each tracked slot, the ticks at which it was read (ascending), so any frame's counts are
  // a binary search per slot rather than a replay from the start.
  const readTicks = shapes.map(s => (s ? Array.from({ length: size(s) }, () => [] as number[]) : null));
  events.forEach(([arg, i, j], t) => readTicks[arg]?.[readIndex(shapes[arg]!, i, j)]?.push(t));

  const route = start ? verdict?.route ?? [] : [];
  const legal = route.length ? Math.min(verdict!.validMoves ?? 0, route.length - 1) : 0;
  const crashAt = start && verdict?.badIndex !== undefined ? route[verdict.badIndex] : undefined;
  const driveTicks = legal + (crashAt ? 1 : 0);
  const length = searchTicks + driveTicks + 1;  // + the final "done" frame

  const countsUpTo = (lastTick: number) => readTicks.map(slots => {
    if (!slots) return null;
    const out = new Uint32Array(slots.length);
    if (lastTick >= 0) slots.forEach((ticks, k) => {
      let lo = 0, hi = ticks.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (ticks[mid]! <= lastTick) lo = mid + 1; else hi = mid; }
      out[k] = lo;
    });
    return out;
  });

  return {
    searchTicks, driveTicks, length, shapes, truncated: !!run?.eventsTruncated,
    frame(tick) {
      const t = Math.max(0, Math.min(length - 1, Math.floor(tick)));
      if (t < searchTicks) {
        const [arg, i, j, line] = events[t]!;
        const f: Frame = { phase: "search", tick: t, reading: { arg, i, j }, line, reads: countsUpTo(t), readCount: t + 1 };
        if (start) { f.robot = start; f.trail = [start]; }
        return f;
      }
      const done = t === length - 1, d = t - searchTicks;
      const f: Frame = { phase: done ? "done" : "drive", tick: t, reads: countsUpTo(searchTicks - 1), readCount: searchTicks };
      if (start) {
        const moved = Math.min(done ? legal : d + 1, legal);
        f.trail = route.length ? route.slice(0, moved + 1) : [start];
        f.robot = f.trail[f.trail.length - 1]!;
        if (crashAt && (done || d >= legal)) f.crash = crashAt;
      }
      return f;
    }
  };
}
