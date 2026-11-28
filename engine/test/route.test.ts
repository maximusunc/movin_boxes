import { describe, expect, it } from "vitest";
import { GridRoute, type Cell, type RouteInput } from "../src/index.ts";
import { make } from "./support/make.ts";

const floor = (map: string[]): RouteInput => make<RouteInput>("grid_route", { map }).input;
const judgeShortestPath = (t: RouteInput, ret: unknown) => GridRoute.judge(t, ret);
// S . .
// # # .
// G . .
const T = floor(["S..", "##.", "G.."]);
const best: Cell[] = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0]];
const judge = (ret: unknown) => judgeShortestPath(T, ret);

describe("grid_route judge", () => {
  it("passes a shortest route", () => {
    expect(judge(best)).toMatchObject({ pass: true, code: "pass", moves: 6, shortest: 6, validMoves: 6 });
  });

  it("passes any shortest route, not one particular route", () => {
    const open = floor(["S.", ".G"]);
    expect(judgeShortestPath(open, [[0, 0], [0, 1], [1, 1]]).pass).toBe(true);
    expect(judgeShortestPath(open, [[0, 0], [1, 0], [1, 1]]).pass).toBe(true);
  });

  it("fails a legal route that isn't shortest", () => {
    const open = floor(["S..", "...", "..G"]);
    const v = judgeShortestPath(open, [[0, 0], [0, 1], [1, 1], [1, 0], [2, 0], [2, 1], [2, 2]]);
    expect(v).toMatchObject({ pass: false, code: "not_shortest", moves: 6, shortest: 4 });
    expect(v.text).toBe("Your route takes 6 moves. The shortest takes 4, so yours is 2 longer.");
  });

  it("fails a route of the right length that isn't a real route", () => {
    // Same number of cells as the shortest route, but it cuts through the shelves.
    const v = judge([[0, 0], [1, 0], [2, 0], [2, 0], [2, 0], [2, 0], [2, 0]]);
    expect(v).toMatchObject({ pass: false, code: "shelf", badIndex: 1, validMoves: 0 });
  });

  it.each([
    ["wrong_start", [[0, 1], [0, 2]], 0],
    ["off_floor", [[0, 0], [-1, 0]], 1],
    ["no_move", [[0, 0], [0, 0]], 1],
    ["diagonal", [[0, 0], [0, 1], [1, 2]], 2],
    ["jump", [[0, 0], [0, 2]], 1],
    ["shelf", [[0, 0], [0, 1], [1, 1]], 2]
  ] as const)("catches %s", (code, route, bad) => {
    const v = judge(route);
    expect(v).toMatchObject({ pass: false, code, badIndex: bad });
    expect(v.validMoves).toBe(Math.max(0, bad - 1));
  });

  it("catches a route that stops short", () => {
    expect(judge(best.slice(0, 4))).toMatchObject({ pass: false, code: "wrong_end", validMoves: 3 });
  });

  it("handles an unreachable goal", () => {
    const walled = floor(["S#G"]);
    expect(judgeShortestPath(walled, [])).toMatchObject({ pass: true, shortest: -1 });
    expect(judgeShortestPath(walled, [[0, 0]])).toMatchObject({ pass: false, code: "should_be_empty" });
  });

  it("fails [] when the goal is reachable", () => {
    expect(judge([])).toMatchObject({ pass: false, code: "missed_route", text: "You returned [], but the goal is reachable in 6 moves." });
  });

  it("passes a one-cell route when the robot starts on the goal", () => {
    const t: RouteInput = { ...T, goal: [0, 0] };
    expect(judgeShortestPath(t, [[0, 0]])).toMatchObject({ pass: true, moves: 0, shortest: 0 });
  });

  it.each([
    [null, "solve() returned None."],
    [{ __set: [] }, "solve() returned a set."],
    [[[0, 0, 1]], "Item 0 of the route is [0, 0, 1]."],
    [[[0, 0], "x"], 'Item 1 of the route is "x".'],
    [[[0, 0.5]], "Item 0 of the route is [0, 0.5]."]
  ])("rejects malformed return %j", (ret, msg) => {
    const v = judge(ret);
    expect(v.code).toBe("bad_return");
    expect(v.text.startsWith(msg)).toBe(true);
  });
});
