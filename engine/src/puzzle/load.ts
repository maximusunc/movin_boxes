import type { Cell, GridTest, Puzzle, RawPuzzle, RawTest } from "./types.ts";

export class PuzzleError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super("Invalid puzzle:\n- " + problems.join("\n- "));
    this.name = "PuzzleError";
    this.problems = problems;
  }
}

const JUDGES = new Set(["shortest_path"]);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === "string" && x.length > 0;
const isPosInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x > 0;
const isCell = (x: unknown): x is [number, number] =>
  Array.isArray(x) && x.length === 2 && x.every(v => typeof v === "number" && Number.isInteger(v));

/** Parses an ASCII floor. Returns the grid plus the S and G cells, if drawn. */
export function parseMap(map: string[]): { grid: number[][]; start?: Cell; goal?: Cell; bad: string[] } {
  const bad: string[] = [];
  let start: Cell | undefined, goal: Cell | undefined;
  const width = map[0]?.length ?? 0;
  const grid = map.map((row, r) => {
    if (row.length !== width) bad.push(`row ${r} is ${row.length} wide, expected ${width}`);
    return [...row].map((ch, c) => {
      if (ch === "S") { if (start) bad.push("more than one S"); start = [r, c]; }
      else if (ch === "G") { if (goal) bad.push("more than one G"); goal = [r, c]; }
      else if (ch !== "." && ch !== "#") bad.push(`unknown map character "${ch}" at (${r}, ${c})`);
      return ch === "#" ? 1 : 0;
    });
  });
  if (!map.length || !width) bad.push("map is empty");
  return { grid, start, goal, bad };
}

function loadTest(t: unknown, i: number, problems: string[]): GridTest | null {
  const where = `tests[${i}]`;
  if (!isObj(t)) { problems.push(`${where} is not an object`); return null; }
  const raw = t as Partial<RawTest>;
  if (!isStr(raw.name)) problems.push(`${where}.name is missing`);
  if (!Array.isArray(raw.map) || !raw.map.every(r => typeof r === "string")) { problems.push(`${where}.map must be a list of strings`); return null; }
  const m = parseMap(raw.map);
  m.bad.forEach(b => problems.push(`${where}.map: ${b}`));
  for (const k of ["start", "goal"] as const) if (raw[k] !== undefined && !isCell(raw[k])) problems.push(`${where}.${k} must be [row, col]`);
  const start = (raw.start as Cell | undefined) ?? m.start, goal = (raw.goal as Cell | undefined) ?? m.goal;
  if (!start) problems.push(`${where} has no start (draw S or set "start")`);
  if (!goal) problems.push(`${where} has no goal (draw G or set "goal")`);
  if (!start || !goal) return null;
  const rows = m.grid.length, cols = m.grid[0]?.length ?? 0;
  for (const [k, c] of [["start", start], ["goal", goal]] as const) {
    if (c[0] < 0 || c[1] < 0 || c[0] >= rows || c[1] >= cols) problems.push(`${where}.${k} is off the map`);
    else if (m.grid[c[0]]![c[1]] === 1) problems.push(`${where}.${k} is on a shelf`);
  }
  return { name: raw.name ?? where, visible: raw.visible === true, grid: m.grid, start, goal };
}

/** Checks raw puzzle JSON and returns a Puzzle, or throws PuzzleError listing every problem. */
export function loadPuzzle(raw: unknown): Puzzle {
  const problems: string[] = [];
  if (!isObj(raw)) throw new PuzzleError(["puzzle is not an object"]);
  const p = raw as Partial<RawPuzzle>;
  for (const k of ["id", "title", "pattern", "reveal", "brief", "entry", "starter"] as const) if (!isStr(p[k])) problems.push(`${k} is missing`);
  if (isStr(p.id) && !/^[a-z0-9-]+$/.test(p.id)) problems.push("id may only use a-z, 0-9 and -");
  if (isStr(p.entry) && !/^[A-Za-z_]\w*$/.test(p.entry)) problems.push("entry must be a Python identifier");
  if (!Array.isArray(p.params) || !p.params.every(isStr)) problems.push("params must be a list of names");
  if (!isStr(p.judge) || !JUDGES.has(p.judge)) problems.push(`judge must be one of: ${[...JUDGES].join(", ")}`);
  if (!isObj(p.rules) || p.rules.moves !== 4) problems.push("rules.moves must be 4");
  if (!isObj(p.limits) || !isPosInt(p.limits.lines) || !(typeof p.limits.seconds === "number" && p.limits.seconds > 0)) problems.push("limits needs positive lines and seconds");
  if (p.thresholds !== undefined) {
    if (!isObj(p.thresholds)) problems.push("thresholds must be an object");
    else for (const [k, v] of Object.entries(p.thresholds)) {
      if (!["reads", "moves", "lines"].includes(k)) problems.push(`unknown threshold "${k}"`);
      else if (!isObj(v) || !isPosInt(v.gold) || !isPosInt(v.silver) || v.gold > v.silver) problems.push(`thresholds.${k} needs gold <= silver, both positive integers`);
    }
  }
  const tests = Array.isArray(p.tests) ? p.tests.map((t, i) => loadTest(t, i, problems)) : [];
  if (!Array.isArray(p.tests) || !p.tests.length) problems.push("tests must be a non-empty list");
  else if (!tests.some(t => t?.visible)) problems.push("at least one test must be visible");
  if (problems.length) throw new PuzzleError(problems);
  return { ...(p as RawPuzzle), tests: tests as GridTest[] };
}
