import { describe, expect, it } from "vitest";
import { buildTimeline, GridRoute, JobOrder, type OrderInput, type ReadEvent, type RouteInput, type TestRun } from "../src/index.ts";
import { make } from "./support/make.ts";

const T = make<RouteInput>("grid_route", { map: ["S.", "#G"] });
const run = (events: ReadEvent[]): TestRun => ({ ok: true, metrics: { reads: events.length, distinct: 0, lines: 0 }, stdout: "", events });
const EV: ReadEvent[] = [[0, 0, 1, 5], [0, 1, 0, 5], [0, 1, 1, 7], [0, 0, 1, 5]];
const judge = (ret: unknown) => GridRoute.judge(T.input, ret);
const grid = (f: { reads: Array<Uint32Array | null> }) => [...f.reads[0]!];

describe("buildTimeline", () => {
  it("replays reads, then drives the route, then holds the final frame", () => {
    const tl = buildTimeline(T, run(EV), judge([[0, 0], [0, 1], [1, 1]]));
    expect([tl.searchTicks, tl.driveTicks, tl.length]).toEqual([4, 2, 7]);
    expect(tl.frame(0)).toMatchObject({ phase: "search", reading: { arg: 0, i: 0, j: 1 }, line: 5, readCount: 1, robot: [0, 0] });
    expect(grid(tl.frame(3))).toEqual([0, 2, 1, 1]);
    expect(tl.frame(3).reads.slice(1)).toEqual([null, null]);  // start and goal aren't tracked
    expect(tl.frame(4)).toMatchObject({ phase: "drive", robot: [0, 1], trail: [[0, 0], [0, 1]] });
    expect(tl.frame(5)).toMatchObject({ phase: "drive", robot: [1, 1] });
    expect(tl.frame(6)).toMatchObject({ phase: "done", robot: [1, 1], readCount: 4 });
    expect(tl.frame(6).crash).toBeUndefined();
  });

  it("counts reads only up to the frame shown", () => {
    const tl = buildTimeline(T, run(EV));
    expect(grid(tl.frame(0))).toEqual([0, 1, 0, 0]);
    expect(grid(tl.frame(2))).toEqual([0, 1, 1, 1]);
    expect(grid(tl.frame(1))).toEqual([0, 1, 1, 0]);  // scrubbing backwards
  });

  it("drives up to a crash and shows where", () => {
    const tl = buildTimeline(T, run(EV), judge([[0, 0], [1, 0], [1, 1]]));
    expect(tl.driveTicks).toBe(1);
    expect(tl.frame(4)).toMatchObject({ phase: "drive", robot: [0, 0], crash: [1, 0] });
    expect(tl.frame(5)).toMatchObject({ phase: "done", robot: [0, 0], crash: [1, 0] });
  });

  it("is deterministic for any tick, in any order", () => {
    const tl = buildTimeline(T, run(EV), judge([[0, 0], [0, 1], [1, 1]]));
    const snap = (i: number) => JSON.stringify({ ...tl.frame(i), reads: tl.frame(i).reads.map(r => r && [...r]) });
    const forward = Array.from({ length: tl.length }, (_, i) => snap(i));
    const backward = Array.from({ length: tl.length }, (_, i) => tl.length - 1 - i).map(snap).reverse();
    expect(backward).toEqual(forward);
  });

  it("clamps ticks and handles a run with no reads or route", () => {
    const tl = buildTimeline(T, undefined);
    expect(tl.length).toBe(1);
    expect(tl.frame(-5)).toMatchObject({ phase: "done", robot: [0, 0], readCount: 0 });
    expect(tl.frame(99).tick).toBe(0);
  });

  it("tracks list reads and has no robot for non-route puzzles", () => {
    const t = make<OrderInput>("job_order", { data: { jobs: 3, deps: [[0, 1], [1, 2]] } });
    const tl = buildTimeline(t, run([[1, 0, -1, 4], [1, 1, -1, 4], [1, 0, -1, 6]]), JobOrder.judge(t.input, [0, 1, 2]));
    expect([tl.searchTicks, tl.driveTicks]).toEqual([3, 0]);
    expect(tl.frame(1)).toMatchObject({ reading: { arg: 1, i: 1, j: -1 } });
    expect(tl.frame(1).robot).toBeUndefined();
    expect(tl.frame(3).reads[0]).toBeNull();
    expect([...tl.frame(3).reads[1]!]).toEqual([2, 1]);
  });
});
