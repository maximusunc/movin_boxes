import { KINDS } from "../kinds/index.ts";
import type { Puzzle, RawPuzzle, RawTest, Test } from "./types.ts";

export class PuzzleError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super("Invalid puzzle:\n- " + problems.join("\n- "));
    this.name = "PuzzleError";
    this.problems = problems;
  }
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === "string" && x.length > 0;
const isPosInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x > 0;

/** Checks raw puzzle JSON and returns a Puzzle, or throws PuzzleError listing every problem. */
export function loadPuzzle(raw: unknown): Puzzle {
  const problems: string[] = [];
  if (!isObj(raw)) throw new PuzzleError(["puzzle is not an object"]);
  const p = raw as Partial<RawPuzzle>;
  for (const k of ["id", "title", "pattern", "reveal", "brief", "entry", "starter"] as const) if (!isStr(p[k])) problems.push(`${k} is missing`);
  if (isStr(p.id) && !/^[a-z0-9-]+$/.test(p.id)) problems.push("id may only use a-z, 0-9 and -");
  if (typeof p.order !== "number") problems.push("order must be a number");
  if (isStr(p.entry) && !/^[A-Za-z_]\w*$/.test(p.entry)) problems.push("entry must be a Python identifier");
  if (!Array.isArray(p.params) || !p.params.every(isStr)) problems.push("params must be a list of names");
  if (p.keywords !== undefined && (!Array.isArray(p.keywords) || !p.keywords.every(k => isStr(k) && k === k.toLowerCase())))
    problems.push("keywords must be a list of lower-case words");
  const spec = isStr(p.kind) ? KINDS[p.kind as keyof typeof KINDS] : undefined;
  if (!spec) problems.push(`kind must be one of: ${Object.keys(KINDS).join(", ")}`);
  if (!isObj(p.limits) || !isPosInt(p.limits.lines) || !(typeof p.limits.seconds === "number" && p.limits.seconds > 0)) problems.push("limits needs positive lines and seconds");
  if (p.thresholds !== undefined) {
    if (!isObj(p.thresholds)) problems.push("thresholds must be an object");
    else for (const [k, v] of Object.entries(p.thresholds)) {
      if (!["reads", "moves", "lines"].includes(k)) problems.push(`unknown threshold "${k}"`);
      else if (!isObj(v) || !isPosInt(v.gold) || !isPosInt(v.silver) || v.gold > v.silver) problems.push(`thresholds.${k} needs gold <= silver, both positive integers`);
    }
  }
  const tests: Array<Test | null> = [];
  if (!Array.isArray(p.tests) || !p.tests.length) problems.push("tests must be a non-empty list");
  else p.tests.forEach((t: unknown, i) => {
    const where = `tests[${i}]`;
    if (!isObj(t)) { problems.push(`${where} is not an object`); tests.push(null); return; }
    const rt = t as Partial<RawTest>;
    if (!isStr(rt.name)) problems.push(`${where}.name is missing`);
    const input = spec ? spec.parse(rt as RawTest, where, problems, p) : null;
    tests.push(input && { name: rt.name ?? where, visible: rt.visible === true, input });
  });
  if (tests.length && !p.tests!.some(t => isObj(t) && t.visible === true)) problems.push("at least one test must be visible");
  if (problems.length) throw new PuzzleError([...new Set(problems)]);
  return { ...(p as RawPuzzle), tests: tests as Test[] };
}

/** Sorts puzzles into play order. */
export const byOrder = (a: Puzzle, b: Puzzle) => a.order - b.order;
