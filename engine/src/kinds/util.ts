import type { Cell } from "../puzzle/types.ts";

export const fmt = (c: readonly unknown[]) => "(" + c.join(", ") + ")";
export const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
export const isInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);
export const isCell = (x: unknown): x is [number, number] => Array.isArray(x) && x.length === 2 && isInt(x[0]) && isInt(x[1]);
export const plural = (n: number, word: string) => n + " " + word + (n === 1 ? "" : "s");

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

export interface ParsedMap {
  /** Characters per row, for kinds to interpret. */
  rows: string[];
  marks: Map<string, Cell[]>;
  bad: string[];
}

/** Splits an ASCII floor into rows and the positions of marker letters. `allowed` lists every legal character. */
export function readMap(map: unknown, allowed: string, where: string, problems: string[]): ParsedMap | null {
  if (!Array.isArray(map) || !map.length || !map.every(r => typeof r === "string")) {
    problems.push(`${where}.map must be a non-empty list of strings`);
    return null;
  }
  const rows = map as string[], width = rows[0]!.length, marks = new Map<string, Cell[]>(), bad: string[] = [];
  if (!width) bad.push("map is empty");
  rows.forEach((row, r) => {
    if (row.length !== width) bad.push(`row ${r} is ${row.length} wide, expected ${width}`);
    [...row].forEach((ch, c) => {
      if (!allowed.includes(ch)) bad.push(`unknown map character "${ch}" at (${r}, ${c})`);
      if (/[A-Z]/.test(ch)) marks.set(ch, [...(marks.get(ch) ?? []), [r, c]]);
    });
  });
  bad.forEach(b => problems.push(`${where}.map: ${b}`));
  return bad.length ? null : { rows, marks, bad };
}

/** Resolves a single marker (S or G) or an explicit override, checking it's on the map. */
export function pickCell(m: ParsedMap, letter: string, override: unknown, name: string, where: string, problems: string[], blocked: (r: number, c: number) => boolean): Cell | null {
  if (override !== undefined && !isCell(override)) { problems.push(`${where}.${name} must be [row, col]`); return null; }
  const found = m.marks.get(letter) ?? [];
  if (override === undefined && found.length > 1) { problems.push(`${where} has more than one ${letter}`); return null; }
  const cell = (override as Cell | undefined) ?? found[0];
  if (!cell) { problems.push(`${where} has no ${name} (draw ${letter} or set "${name}")`); return null; }
  const R = m.rows.length, C = m.rows[0]!.length;
  if (cell[0] < 0 || cell[1] < 0 || cell[0] >= R || cell[1] >= C) { problems.push(`${where}.${name} is off the map`); return null; }
  if (blocked(cell[0], cell[1])) { problems.push(`${where}.${name} is on a shelf`); return null; }
  return cell;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Breadth-first distances from one or more sources over cells where open(r, c). -1 = unreachable. */
export function bfsDistances(R: number, C: number, sources: readonly Cell[], open: (r: number, c: number) => boolean): Int32Array {
  const dist = new Int32Array(R * C).fill(-1), queue: number[] = [];
  for (const [r, c] of sources) if (dist[r * C + c] === -1) { dist[r * C + c] = 0; queue.push(r * C + c); }
  for (let h = 0; h < queue.length; h++) {
    const k = queue[h]!, r = Math.floor(k / C), c = k % C;
    for (const [dr, dc] of DIRS) {
      const nr = r + dr, nc = c + dc, n = nr * C + nc;
      if (nr >= 0 && nc >= 0 && nr < R && nc < C && open(nr, nc) && dist[n] === -1) { dist[n] = dist[k]! + 1; queue.push(n); }
    }
  }
  return dist;
}
