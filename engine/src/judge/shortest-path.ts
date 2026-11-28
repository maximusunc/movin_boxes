// Judge for "return a shortest route" puzzles. It checks the route itself, not just its length:
// it must start on the robot, move one open cell up/down/left/right at a time, end on the goal,
// and be no longer than a shortest route found by the judge's own BFS.

import type { Cell, GridTest } from "../puzzle/types.ts";
import type { Judge, Verdict } from "./types.ts";

const fmt = (c: readonly unknown[]) => "(" + c.join(", ") + ")";
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
const isInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);

/** Moves in a shortest route from start to goal, or -1 if there is none. */
export function shortestMoves(t: GridTest): number {
  const R = t.grid.length, C = t.grid[0]?.length ?? 0;
  const dist = new Int32Array(R * C).fill(-1);
  const queue = [t.start[0] * C + t.start[1]];
  dist[queue[0]!] = 0;
  for (let h = 0; h < queue.length; h++) {
    const k = queue[h]!, r = Math.floor(k / C), c = k % C;
    if (r === t.goal[0] && c === t.goal[1]) return dist[k]!;
    for (const [nr, nc] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]] as const) {
      const n = nr * C + nc;
      if (nr >= 0 && nc >= 0 && nr < R && nc < C && t.grid[nr]![nc] === 0 && dist[n] === -1) {
        dist[n] = dist[k]! + 1;
        queue.push(n);
      }
    }
  }
  return -1;
}

/** Python's repr for a JSON-ish value, for messages. */
export function pyRepr(v: unknown): string {
  if (v === null || v === undefined) return "None";
  if (v === true) return "True";
  if (v === false) return "False";
  if (Array.isArray(v)) return "[" + v.slice(0, 6).map(pyRepr).join(", ") + (v.length > 6 ? ", ..." : "") + "]";
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if ("__repr" in o) return String(o.__repr);
    if ("__int" in o) return String(o.__int);
    if ("__float" in o) return String(o.__float);
    if ("__set" in o) return "a set";
    if ("__dict" in o) return "a dict";
  }
  return String(v);
}

export const judgeShortestPath: Judge = (t, ret) => {
  const shortest = shortestMoves(t);
  const base = { validMoves: 0, shortest };
  const fail = (code: Verdict["code"], title: string, text: string, extra: Partial<Verdict> = {}): Verdict =>
    ({ pass: false, code, title, text, ...base, ...extra });

  if (!Array.isArray(ret))
    return fail("bad_return", "Check the return value", `solve() returned ${pyRepr(ret)}. Return the route as a list of (row, col) cells, or [] if the goal can't be reached.`);
  for (let i = 0; i < ret.length; i++) {
    const x = ret[i];
    if (!Array.isArray(x) || x.length !== 2 || !isInt(x[0]) || !isInt(x[1]))
      return fail("bad_return", "Check the return value", `Item ${i} of the route is ${pyRepr(x)}. Each step should be a (row, col) pair.`);
  }
  const route = ret as Cell[];
  if (route.length === 0) {
    if (shortest < 0) return { pass: true, code: "pass", title: "Correct", text: "The goal is walled off, and you returned an empty route.", ...base, route, moves: 0 };
    return fail("missed_route", "No route returned", `You returned [], but the goal is reachable in ${shortest} moves.`, { route });
  }
  if (!same(route[0]!, t.start))
    return fail("wrong_start", "Wrong starting cell", `The route should begin at the robot's cell ${fmt(t.start)}, but it begins at ${fmt(route[0]!)}.`, { route, badIndex: 0 });

  const R = t.grid.length, C = t.grid[0]!.length;
  for (let i = 1; i < route.length; i++) {
    const [ar, ac] = route[i - 1]!, [br, bc] = route[i]!;
    const step = Math.abs(ar - br) + Math.abs(ac - bc);
    let code: Verdict["code"] | null = null, why = "";
    if (br < 0 || bc < 0 || br >= R || bc >= C) { code = "off_floor"; why = `Move ${i} drives off the floor to ${fmt(route[i]!)}.`; }
    else if (step === 0) { code = "no_move"; why = `Move ${i} stays put at ${fmt(route[i]!)}. Each move should go to a neighboring cell.`; }
    else if (step === 2 && ar !== br && ac !== bc) { code = "diagonal"; why = `Move ${i} goes diagonally from ${fmt(route[i - 1]!)} to ${fmt(route[i]!)}. Only up, down, left and right are allowed.`; }
    else if (step !== 1) { code = "jump"; why = `Move ${i} jumps from ${fmt(route[i - 1]!)} to ${fmt(route[i]!)}, which isn't a neighboring cell.`; }
    else if (t.grid[br]![bc] === 1) { code = "shelf"; why = `Move ${i} drives into the shelf at ${fmt(route[i]!)}.`; }
    if (code) return fail(code, "Robot crashed", why, { route, validMoves: i - 1, badIndex: i, moves: route.length - 1 });
  }
  const moves = route.length - 1, ok = { route, validMoves: moves, moves };
  const last = route[moves]!;
  if (shortest < 0)
    return fail("should_be_empty", "Wrong ending", `The route ends at ${fmt(last)}. The goal can't be reached, so return [].`, ok);
  if (!same(last, t.goal))
    return fail("wrong_end", "Stopped short", `The route ends at ${fmt(last)}, not at the goal ${fmt(t.goal)}.`, ok);
  if (moves > shortest)
    return fail("not_shortest", "Valid, but not the shortest", `Your route takes ${moves} moves. The shortest takes ${shortest}, so yours is ${moves - shortest} longer.`, ok);
  return { pass: true, code: "pass", title: "Shortest route found", text: `The robot reached the goal in ${moves} moves, the minimum possible.`, ...base, ...ok };
};
