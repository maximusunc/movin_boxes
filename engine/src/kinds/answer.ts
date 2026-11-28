// "answer" puzzles: the function returns a value, and the judge compares it with the expected
// one (computed offline by the reference solution and stored in the test). Covers lists, trees,
// intervals, networks and grid counting without a judge per puzzle.
//
// Puzzle settings (puzzle.answer): compare = exact | unordered | unordered-groups | float,
// view = array | intervals | tree | network | floor, show = index | indices (array view).
// Test data: { "args": [ {list}, {tree}, {grid}, {value} ... ], "expect": x } or "expectAny": [x, y].
import type { AnswerArg, AnswerInput, Compare, RawPuzzle } from "../puzzle/types.ts";
import type { RunArg } from "../runner/protocol.ts";
import type { ArgShape, KindSpec, Verdict } from "./types.ts";
import { isInt, pyRepr } from "./util.ts";

const COMPARES = new Set(["exact", "unordered", "unordered-groups", "float"]);
const VIEWS = new Set(["array", "intervals", "tree", "network", "floor"]);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Turns tagged return values ({__set}, {__int}...) into plain JSON for comparison. */
export function plain(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(plain);
  if (isObj(x)) {
    if ("__set" in x) return (x.__set as unknown[]).map(plain);
    if ("__int" in x) return Number(x.__int);
    if ("__float" in x) return x.__float === "inf" ? Infinity : x.__float === "-inf" ? -Infinity : NaN;
    if ("__dict" in x) return Object.fromEntries((x.__dict as Array<[unknown, unknown]>).map(([k, v]) => [String(plain(k)), plain(v)]));
  }
  return x;
}

const key = (x: unknown) => JSON.stringify(x);
const sorted = (xs: unknown[]) => [...xs].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));

export function matches(compare: Compare, got: unknown, want: unknown): boolean {
  const g = plain(got);
  if (compare === "float") return typeof g === "number" && typeof want === "number" && Math.abs(g - want) <= 1e-6 * Math.max(1, Math.abs(want));
  if (compare === "exact") return key(g) === key(want);
  if (!Array.isArray(g) || !Array.isArray(want) || g.length !== want.length) return false;
  if (compare === "unordered") return key(sorted(g)) === key(sorted(want));
  const groups = (xs: unknown[]) => sorted(xs.map(x => (Array.isArray(x) ? sorted(x) : x)));
  return key(groups(g)) === key(groups(want));
}

/** A one-sentence explanation of how `got` differs from `want`. */
function explain(compare: Compare, got: unknown, want: unknown): string {
  const g = plain(got);
  if (compare === "exact" && Array.isArray(g) && Array.isArray(want)) {
    if (g.length !== want.length) return `solve() returned ${g.length} item${g.length === 1 ? "" : "s"}; the answer has ${want.length}. Expected ${pyRepr(want)}.`;
    const i = g.findIndex((x, k) => key(x) !== key(want[k]));
    return `Item ${i} is ${pyRepr(g[i])}, but should be ${pyRepr(want[i])}. Expected ${pyRepr(want)}.`;
  }
  if ((compare === "unordered" || compare === "unordered-groups") && Array.isArray(g) && Array.isArray(want) && g.length !== want.length)
    return `solve() returned ${g.length} item${g.length === 1 ? "" : "s"}; the answer has ${want.length} (in any order).`;
  return `Expected ${pyRepr(want)}${compare === "exact" || compare === "float" ? "" : " (in any order)"}, but solve() returned ${pyRepr(got)}.`;
}

function parseArg(a: unknown, where: string, problems: string[]): AnswerArg | null {
  if (!isObj(a) || Object.keys(a).length !== 1) { problems.push(`${where} must be one of {"list"}, {"tree"}, {"grid"}, {"value"}`); return null; }
  if ("value" in a) return { value: a.value };
  if ("list" in a) {
    if (!Array.isArray(a.list)) { problems.push(`${where}.list must be a list`); return null; }
    return { list: a.list };
  }
  if ("tree" in a) {
    if (!Array.isArray(a.tree)) { problems.push(`${where}.tree must be a level-order list (null for gaps)`); return null; }
    if (a.tree.length && a.tree[0] === null) { problems.push(`${where}.tree: an empty tree is [], not [null]`); return null; }
    return { tree: a.tree };
  }
  if ("grid" in a) {
    const g = a.grid;
    // A grid is either rows of numbers or an ASCII map ("." open, "#" shelf).
    if (Array.isArray(g) && g.length && g.every(r => typeof r === "string")) {
      const rows = g as string[];
      if (rows.some(r => r.length !== rows[0]!.length || /[^.#]/.test(r))) { problems.push(`${where}.grid map must be equal rows of "." and "#"`); return null; }
      return { grid: rows.map(r => [...r].map(ch => (ch === "#" ? 1 : 0))) };
    }
    if (Array.isArray(g) && g.length && g.every(r => Array.isArray(r) && r.length === (g[0] as unknown[]).length && r.every(isInt)))
      return { grid: g as number[][] };
    problems.push(`${where}.grid must be a map of "."/"#" rows or equal rows of whole numbers`);
    return null;
  }
  problems.push(`${where} must be one of {"list"}, {"tree"}, {"grid"}, {"value"}`);
  return null;
}

/** Node count of a level-order tree. */
const treeSize = (values: unknown[]) => values.filter(v => v !== null).length;

export const Answer: KindSpec<AnswerInput> = {
  kind: "answer",
  parse(raw, where, problems, puzzle?: Partial<RawPuzzle>) {
    const settings = puzzle?.answer;
    if (!isObj(settings) || !COMPARES.has(settings.compare as string) || !VIEWS.has(settings.view as string)) {
      problems.push(`answer needs compare (${[...COMPARES].join(", ")}) and view (${[...VIEWS].join(", ")})`);
      return null;
    }
    if (settings.show !== undefined && settings.show !== "index" && settings.show !== "indices") { problems.push(`answer.show must be "index" or "indices"`); return null; }
    const d = raw.data;
    if (!isObj(d) || !Array.isArray(d.args)) { problems.push(`${where}.data.args must be a list of arguments`); return null; }
    const args = d.args.map((a, i) => parseArg(a, `${where}.data.args[${i}]`, problems));
    if (args.some(a => a === null)) return null;
    const hasExpect = "expect" in d, hasAny = Array.isArray(d.expectAny) && d.expectAny.length > 0;
    if (hasExpect === hasAny) { problems.push(`${where}.data needs exactly one of "expect" or a non-empty "expectAny"`); return null; }
    const tracked = args.filter(a => a && !("value" in a));
    if (!tracked.length) { problems.push(`${where} needs a list, tree or grid argument to track`); return null; }
    const first = tracked[0]!;
    const fits = { array: "list", intervals: "list", network: "list", tree: "tree", floor: "grid" }[settings.view];
    if (!(fits in first)) { problems.push(`${where}: view "${settings.view}" draws a ${fits}, but the first tracked argument isn't one`); return null; }
    return {
      kind: "answer", compare: settings.compare, view: settings.view, ...(settings.show ? { show: settings.show } : {}),
      args: args as AnswerArg[], ...(hasExpect ? { expect: d.expect } : { expectAny: d.expectAny as unknown[] })
    };
  },
  args: i => i.args.map((a): RunArg =>
    "list" in a ? { kind: "list", items: a.list } : "tree" in a ? { kind: "tree", values: a.tree } : "grid" in a ? { kind: "grid", rows: a.grid } : { kind: "value", value: a.value }),
  shapes: i => i.args.map((a): ArgShape =>
    "list" in a ? { kind: "list", length: a.list.length } : "tree" in a ? { kind: "list", length: treeSize(a.tree) }
      : "grid" in a ? { kind: "grid", rows: a.grid.length, cols: a.grid[0]!.length } : null),
  judge(input, ret): Verdict {
    const wants = input.expectAny ?? [input.expect];
    const g = plain(ret);
    const highlight = input.show === "index" && isInt(g) ? [g] : input.show === "indices" && Array.isArray(g) && g.every(isInt) ? (g as number[]) : undefined;
    const extra = highlight ? { highlight } : {};
    if (wants.some(w => matches(input.compare, ret, w)))
      return { pass: true, code: "pass", title: "Correct", text: `solve() returned ${pyRepr(ret)}, the right answer.`, ...extra };
    const text = input.expectAny && input.expectAny.length > 1
      ? `solve() returned ${pyRepr(ret)}, which isn't a right answer. One right answer is ${pyRepr(input.expectAny[0])}.`
      : explain(input.compare, ret, wants[0]);
    return { pass: false, code: "wrong_answer", title: "Wrong answer", text, ...extra };
  }
};
