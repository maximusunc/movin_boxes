// Turns a recorded run into animation frames. Playback never re-runs the player's code: every
// frame is a pure function of (test, run log, verdict), so what you watch is what happened, and
// scrubbing to any tick gives the same picture.
//
// Phases: "search" replays each grid read in order (one tick per read), then "drive" moves the
// robot along the returned route (one tick per legal move, plus one for a crash), then "done".

import type { Verdict } from "../judge/types.ts";
import type { Cell, GridTest } from "../puzzle/types.ts";
import type { TestRun } from "../runner/protocol.ts";

export interface Frame {
  phase: "search" | "drive" | "done";
  tick: number;
  /** The cell read on this tick (search phase). */
  reading?: Cell;
  /** The player's source line on this tick, for highlighting in the editor. */
  line?: number;
  /** Reads of each cell so far, row-major: readsAt(r, c) = reads[r * cols + c]. */
  reads: Uint32Array;
  /** Total reads so far. */
  readCount: number;
  /** Where the robot is. */
  robot: Cell;
  /** Cells the robot has driven through, from the start to its current cell. */
  trail: Cell[];
  /** The cell the robot crashed into or jumped to, once it has tried to. */
  crash?: Cell;
}

export interface Timeline {
  readonly searchTicks: number;
  readonly driveTicks: number;
  /** Total ticks; frame(length - 1) is the final picture. */
  readonly length: number;
  /** True if the run recorded more reads than the log kept. */
  readonly truncated: boolean;
  frame(tick: number): Frame;
}

export function buildTimeline(test: GridTest, run: TestRun | undefined, verdict?: Verdict): Timeline {
  const cols = test.grid[0]?.length ?? 0, rows = test.grid.length;
  const events = run?.events ?? [];
  const searchTicks = events.length;

  // For each cell, the ticks at which it was read (ascending), so any frame's counts are a
  // binary search per cell rather than a replay from the start.
  const readTicks: number[][] = Array.from({ length: rows * cols }, () => []);
  events.forEach(([r, c], i) => readTicks[r * cols + c]?.push(i));

  const route = verdict?.route ?? [];
  const legal = route.length ? Math.min(verdict!.validMoves, route.length - 1) : 0;
  const crashAt = verdict?.badIndex !== undefined ? route[verdict.badIndex] : undefined;
  const driveTicks = legal + (crashAt ? 1 : 0);
  const length = searchTicks + driveTicks + 1;  // + the final "done" frame

  const countsUpTo = (lastTick: number): Uint32Array => {
    const out = new Uint32Array(rows * cols);
    if (lastTick < 0) return out;
    readTicks.forEach((ticks, k) => {
      let lo = 0, hi = ticks.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (ticks[mid]! <= lastTick) lo = mid + 1; else hi = mid; }
      out[k] = lo;
    });
    return out;
  };

  return {
    searchTicks, driveTicks, length, truncated: !!run?.eventsTruncated,
    frame(tick) {
      const t = Math.max(0, Math.min(length - 1, Math.floor(tick)));
      if (t < searchTicks) {
        const [r, c, line] = events[t]!;
        return { phase: "search", tick: t, reading: [r, c], line, reads: countsUpTo(t), readCount: t + 1, robot: test.start, trail: [test.start] };
      }
      const reads = countsUpTo(searchTicks - 1);
      const d = t - searchTicks;  // 0-based drive tick
      const done = t === length - 1;
      const moved = Math.min(done ? legal : d + 1, legal);
      const trail = route.length ? route.slice(0, moved + 1) : [test.start];
      const frame: Frame = {
        phase: done ? "done" : "drive", tick: t, reads, readCount: searchTicks,
        robot: trail[trail.length - 1]!, trail
      };
      if (crashAt && (done || d >= legal)) frame.crash = crashAt;
      return frame;
    }
  };
}
