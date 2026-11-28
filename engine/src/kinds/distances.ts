// grid_distances: for every cell, how many moves to the nearest charger. Shelves and cells that
// can't reach any charger are -1. The natural approach is BFS from all chargers at once.
import type { Cell, DistancesInput } from "../puzzle/types.ts";
import type { KindSpec } from "./types.ts";
import { bfsDistances, fmt, isInt, plural, pyRepr, readMap } from "./util.ts";

export function nearestCharger(input: DistancesInput): number[][] {
  const R = input.grid.length, C = input.grid[0]!.length;
  const d = bfsDistances(R, C, input.chargers, (r, c) => input.grid[r]![c] === 0);
  return input.grid.map((row, r) => row.map((v, c) => (v === 1 ? -1 : d[r * C + c]!)));
}

export const GridDistances: KindSpec<DistancesInput> = {
  kind: "grid_distances",
  parse(raw, where, problems) {
    const m = readMap(raw.map, ".#C", where, problems);
    if (!m) return null;
    const chargers = (m.marks.get("C") ?? []) as Cell[];
    return { kind: "grid_distances", grid: m.rows.map(row => [...row].map(ch => (ch === "#" ? 1 : 0))), chargers };
  },
  args: i => [{ kind: "grid", rows: i.grid }, { kind: "cells", at: i.chargers }],
  shapes: i => [{ kind: "grid", rows: i.grid.length, cols: i.grid[0]!.length }, null],
  judge(input, ret) {
    const R = input.grid.length, C = input.grid[0]!.length;
    const bad = (code: string, text: string, extra = {}) => ({ pass: false, code, title: code === "wrong_distance" ? "Wrong distance" : "Check the return value", text, ...extra });
    if (!Array.isArray(ret) || ret.length !== R)
      return bad("bad_return", `solve() returned ${pyRepr(ret)}. Return a list of ${R} rows, one number per cell.`);
    for (let r = 0; r < R; r++) {
      const row = ret[r];
      if (!Array.isArray(row) || row.length !== C)
        return bad("bad_return", `Row ${r} is ${pyRepr(row)}. Each row should be a list of ${C} numbers.`);
      for (let c = 0; c < C; c++) if (!isInt(row[c])) return bad("bad_return", `Cell ${fmt([r, c])} is ${pyRepr(row[c])}. Each cell should be a whole number.`);
    }
    const labels = ret as number[][], want = nearestCharger(input);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const got = labels[r]![c]!, exp = want[r]![c]!;
      if (got === exp) continue;
      const why = input.grid[r]![c] === 1 ? "it's a shelf, so it should be -1"
        : exp < 0 ? "no charger can be reached from there, so it should be -1"
        : exp === 0 ? "it's a charger, so it should be 0"
        : `the nearest charger is ${plural(exp, "move")} away`;
      return bad("wrong_distance", `Cell ${fmt([r, c])}: you said ${got}, but ${why}.`, { labels, badCell: [r, c] });
    }
    return { pass: true, code: "pass", title: "Every distance is right", text: `All ${R * C} cells have the right distance to their nearest charger.`, labels };
  }
};
