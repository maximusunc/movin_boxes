import { describe, expect, it } from "vitest";
import { buildTimeline, judgeShortestPath, parseMap, type GridTest, type ReadEvent, type TestRun } from "../src/index.ts";

const m = parseMap(["S.", "#G"]);
const T: GridTest = { name: "t", visible: true, grid: m.grid, start: m.start!, goal: m.goal! };
const run = (events: ReadEvent[]): TestRun => ({ ok: true, metrics: { reads: events.length, distinct: 0, lines: 0 }, stdout: "", events });
const EV: ReadEvent[] = [[0, 1, 5], [1, 0, 5], [1, 1, 7], [0, 1, 5]];

describe("buildTimeline", () => {
  it("replays reads, then drives the route, then holds the final frame", () => {
    const tl = buildTimeline(T, run(EV), judgeShortestPath(T, [[0, 0], [0, 1], [1, 1]]));
    expect([tl.searchTicks, tl.driveTicks, tl.length]).toEqual([4, 2, 7]);
    expect(tl.frame(0)).toMatchObject({ phase: "search", reading: [0, 1], line: 5, readCount: 1, robot: [0, 0] });
    expect([...tl.frame(3).reads]).toEqual([0, 2, 1, 1]);
    expect(tl.frame(4)).toMatchObject({ phase: "drive", robot: [0, 1], trail: [[0, 0], [0, 1]] });
    expect(tl.frame(5)).toMatchObject({ phase: "drive", robot: [1, 1] });
    expect(tl.frame(6)).toMatchObject({ phase: "done", robot: [1, 1], readCount: 4 });
    expect(tl.frame(6).crash).toBeUndefined();
  });

  it("counts reads only up to the frame shown", () => {
    const tl = buildTimeline(T, run(EV));
    expect([...tl.frame(0).reads]).toEqual([0, 1, 0, 0]);
    expect([...tl.frame(2).reads]).toEqual([0, 1, 1, 1]);
    expect([...tl.frame(1).reads]).toEqual([0, 1, 1, 0]);  // scrubbing backwards
  });

  it("drives up to a crash and shows where", () => {
    const tl = buildTimeline(T, run(EV), judgeShortestPath(T, [[0, 0], [1, 0], [1, 1]]));
    expect(tl.driveTicks).toBe(1);
    expect(tl.frame(4)).toMatchObject({ phase: "drive", robot: [0, 0], crash: [1, 0] });
    expect(tl.frame(5)).toMatchObject({ phase: "done", robot: [0, 0], crash: [1, 0] });
  });

  it("is deterministic for any tick, in any order", () => {
    const tl = buildTimeline(T, run(EV), judgeShortestPath(T, [[0, 0], [0, 1], [1, 1]]));
    const forward = Array.from({ length: tl.length }, (_, i) => JSON.stringify({ ...tl.frame(i), reads: [...tl.frame(i).reads] }));
    const backward = Array.from({ length: tl.length }, (_, i) => tl.length - 1 - i).map(i => JSON.stringify({ ...tl.frame(i), reads: [...tl.frame(i).reads] })).reverse();
    expect(backward).toEqual(forward);
  });

  it("clamps ticks and handles a run with no reads or route", () => {
    const tl = buildTimeline(T, undefined);
    expect(tl.length).toBe(1);
    expect(tl.frame(-5)).toMatchObject({ phase: "done", robot: [0, 0], readCount: 0 });
    expect(tl.frame(99).tick).toBe(0);
  });
});
