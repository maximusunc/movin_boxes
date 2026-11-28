// "Return a route" kinds. The route itself is checked, not just its length: it must start on
// the robot, move one open cell up/down/left/right at a time, and end on the goal.
//   grid_route:     0 open, 1 shelf. Best = fewest moves (checked against the judge's own BFS).
//   weighted_route: values are the cost of driving onto a cell, -1 is a shelf.
//                   Best = lowest total cost (checked against the judge's own Dijkstra).
import type { Cell, RawTest, RouteInput, WeightedInput } from "../puzzle/types.ts";
import type { RunArg } from "../runner/protocol.ts";
import type { ArgShape, KindSpec, Verdict } from "./types.ts";
import { bfsDistances, fmt, isInt, pickCell, plural, pyRepr, readMap, same } from "./util.ts";

const args = (i: RouteInput | WeightedInput): RunArg[] =>
  [{ kind: "grid", rows: i.grid }, { kind: "cell", at: i.start }, { kind: "cell", at: i.goal }];
const shapes = (i: RouteInput | WeightedInput): ArgShape[] =>
  [{ kind: "grid", rows: i.grid.length, cols: i.grid[0]!.length }, null, null];

/** Moves in a shortest route, or -1 if there is none. */
export function shortestMoves(grid: number[][], start: Cell, goal: Cell, isShelf: (v: number) => boolean): number {
  const C = grid[0]!.length;
  return bfsDistances(grid.length, C, [start], (r, c) => !isShelf(grid[r]![c]!))[goal[0] * C + goal[1]]!;
}

/** Cost of a cheapest route (sum of the costs of cells driven onto), or -1. Dijkstra with a binary heap. */
export function cheapestCost(grid: number[][], start: Cell, goal: Cell): number {
  const R = grid.length, C = grid[0]!.length, best = new Float64Array(R * C).fill(Infinity);
  const heap: Array<[number, number]> = [];
  const push = (d: number, k: number) => {
    heap.push([d, k]);
    for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; }
  };
  const pop = (): [number, number] => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l;
        if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m;
      }
    }
    return top;
  };
  best[start[0] * C + start[1]] = 0;
  push(0, start[0] * C + start[1]);
  while (heap.length) {
    const [d, k] = pop();
    if (d > best[k]!) continue;
    const r = Math.floor(k / C), c = k % C;
    if (r === goal[0] && c === goal[1]) return d;
    for (const [nr, nc] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]] as const) {
      if (nr < 0 || nc < 0 || nr >= R || nc >= C || grid[nr]![nc]! < 0) continue;
      const nd = d + grid[nr]![nc]!, n = nr * C + nc;
      if (nd < best[n]!) { best[n] = nd; push(nd, n); }
    }
  }
  return -1;
}

type Checked = { ok: true; route: Cell[] } | { ok: false; verdict: Omit<Verdict, "pass"> };

/** Checks that `ret` is a legal route from start that never leaves the floor or hits a shelf. Doesn't check the end. */
export function checkRoute(grid: number[][], start: Cell, ret: unknown, isShelf: (v: number) => boolean): Checked {
  const bad = (code: string, title: string, text: string, extra: Partial<Verdict> = {}): Checked => ({ ok: false, verdict: { code, title, text, ...extra } });
  if (!Array.isArray(ret))
    return bad("bad_return", "Check the return value", `solve() returned ${pyRepr(ret)}. Return the route as a list of (row, col) cells, or [] if the goal can't be reached.`);
  for (let i = 0; i < ret.length; i++) {
    const x = ret[i];
    if (!Array.isArray(x) || x.length !== 2 || !isInt(x[0]) || !isInt(x[1]))
      return bad("bad_return", "Check the return value", `Item ${i} of the route is ${pyRepr(x)}. Each step should be a (row, col) pair.`);
  }
  const route = ret as Cell[];
  if (route.length && !same(route[0]!, start))
    return bad("wrong_start", "Wrong starting cell", `The route should begin at the robot's cell ${fmt(start)}, but it begins at ${fmt(route[0]!)}.`, { route, validMoves: 0, badIndex: 0 });
  const R = grid.length, C = grid[0]!.length;
  for (let i = 1; i < route.length; i++) {
    const [ar, ac] = route[i - 1]!, [br, bc] = route[i]!;
    const step = Math.abs(ar - br) + Math.abs(ac - bc);
    let code = "", why = "";
    if (br < 0 || bc < 0 || br >= R || bc >= C) { code = "off_floor"; why = `Move ${i} drives off the floor to ${fmt(route[i]!)}.`; }
    else if (step === 0) { code = "no_move"; why = `Move ${i} stays put at ${fmt(route[i]!)}. Each move should go to a neighboring cell.`; }
    else if (step === 2 && ar !== br && ac !== bc) { code = "diagonal"; why = `Move ${i} goes diagonally from ${fmt(route[i - 1]!)} to ${fmt(route[i]!)}. Only up, down, left and right are allowed.`; }
    else if (step !== 1) { code = "jump"; why = `Move ${i} jumps from ${fmt(route[i - 1]!)} to ${fmt(route[i]!)}, which isn't a neighboring cell.`; }
    else if (isShelf(grid[br]![bc]!)) { code = "shelf"; why = `Move ${i} drives into the shelf at ${fmt(route[i]!)}.`; }
    if (code) return bad(code, "Robot crashed", why, { route, validMoves: i - 1, badIndex: i, moves: route.length - 1 });
  }
  return { ok: true, route };
}

/** The checks both route kinds share after the moves are legal: empty routes and the end cell. */
function checkEnds(route: Cell[], goal: Cell, reachable: boolean, best: string): Omit<Verdict, "pass"> | null {
  const moves = route.length - 1, base = { route, validMoves: Math.max(0, moves), moves: Math.max(0, moves) };
  if (route.length === 0)
    return reachable ? { code: "missed_route", title: "No route returned", text: `You returned [], but the goal is reachable${best}.`, ...base } : null;
  const last = route[moves]!;
  if (!reachable) return { code: "should_be_empty", title: "Wrong ending", text: `The route ends at ${fmt(last)}. The goal can't be reached, so return [].`, ...base };
  if (!same(last, goal)) return { code: "wrong_end", title: "Stopped short", text: `The route ends at ${fmt(last)}, not at the goal ${fmt(goal)}.`, ...base };
  return null;
}

function routeGrid(raw: RawTest, where: string, problems: string[], allowed: string, value: (ch: string) => number, isShelf: (v: number) => boolean) {
  const m = readMap(raw.map, allowed, where, problems);
  if (!m) return null;
  const grid = m.rows.map(row => [...row].map(value));
  const blocked = (r: number, c: number) => isShelf(grid[r]![c]!);
  const start = pickCell(m, "S", raw.start, "start", where, problems, blocked);
  const goal = pickCell(m, "G", raw.goal, "goal", where, problems, blocked);
  return start && goal ? { grid, start, goal } : null;
}

const isShelf1 = (v: number) => v === 1;

export const GridRoute: KindSpec<RouteInput> = {
  kind: "grid_route",
  parse(raw, where, problems) {
    const g = routeGrid(raw, where, problems, ".#SG", ch => (ch === "#" ? 1 : 0), isShelf1);
    return g && { kind: "grid_route", ...g };
  },
  args, shapes,
  judge(input, ret) {
    const shortest = shortestMoves(input.grid, input.start, input.goal, isShelf1);
    const checked = checkRoute(input.grid, input.start, ret, isShelf1);
    if (!checked.ok) return { pass: false, shortest, validMoves: 0, ...checked.verdict };
    const route = checked.route, moves = route.length - 1;
    const end = checkEnds(route, input.goal, shortest >= 0, ` in ${plural(shortest, "move")}`);
    if (end) return { pass: false, shortest, ...end };
    if (route.length === 0) return { pass: true, code: "pass", title: "Correct", text: "The goal is walled off, and you returned an empty route.", route, validMoves: 0, moves: 0, shortest };
    const ok = { route, validMoves: moves, moves, shortest };
    if (moves > shortest)
      return { pass: false, code: "not_shortest", title: "Valid, but not the shortest", text: `Your route takes ${moves} moves. The shortest takes ${shortest}, so yours is ${moves - shortest} longer.`, ...ok };
    return { pass: true, code: "pass", title: "Shortest route found", text: `The robot reached the goal in ${plural(moves, "move")}, the minimum possible.`, ...ok };
  }
};

const isShelfW = (v: number) => v < 0;

/** Weighted floors: "." costs 1, "~" (wet floor) costs 5, digits 1-9 cost that much, "#" is a shelf. */
export function tileCost(ch: string): number {
  if (ch === "#") return -1;
  if (ch === "~") return 5;
  if (/[1-9]/.test(ch)) return Number(ch);
  return 1;
}

export const WeightedRoute: KindSpec<WeightedInput> = {
  kind: "weighted_route",
  parse(raw, where, problems) {
    const g = routeGrid(raw, where, problems, ".#~123456789SG", tileCost, isShelfW);
    return g && { kind: "weighted_route", ...g };
  },
  args, shapes,
  judge(input, ret) {
    const cheapest = cheapestCost(input.grid, input.start, input.goal);
    const checked = checkRoute(input.grid, input.start, ret, isShelfW);
    if (!checked.ok) return { pass: false, cheapest, validMoves: 0, ...checked.verdict };
    const route = checked.route, moves = route.length - 1;
    const end = checkEnds(route, input.goal, cheapest >= 0, ` for a cost of ${cheapest}`);
    if (end) return { pass: false, cheapest, ...end };
    if (route.length === 0) return { pass: true, code: "pass", title: "Correct", text: "The goal is walled off, and you returned an empty route.", route, validMoves: 0, moves: 0, cheapest };
    const cost = route.slice(1).reduce((a, [r, c]) => a + input.grid[r]![c]!, 0);
    const ok = { route, validMoves: moves, moves, cost, cheapest };
    if (cost > cheapest) {
      const fewest = shortestMoves(input.grid, input.start, input.goal, isShelfW);
      const hint = moves === fewest ? " It takes the fewest moves, which is what BFS finds, but wet floor costs more. Always expand the cheapest cell next." : "";
      return { pass: false, code: "not_cheapest", title: "Reached it, but not the cheapest", text: `Your route costs ${cost}. The cheapest costs ${cheapest}.${hint}`, ...ok };
    }
    return { pass: true, code: "pass", title: "Cheapest route found", text: `The robot reached the goal for a cost of ${cost} in ${plural(moves, "move")}, the cheapest possible.`, ...ok };
  }
};
