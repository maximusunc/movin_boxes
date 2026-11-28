import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadPuzzle, PuzzleError, type RouteInput } from "../src/index.ts";

const PUZZLES = join(import.meta.dirname, "../../puzzles");
const readPuzzle = (id: string) => JSON.parse(readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8"));
const ids = readdirSync(PUZZLES, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== "tools").map(d => d.name);

describe("puzzle files", () => {
  it.each(ids)("%s loads", id => {
    const p = loadPuzzle(readPuzzle(id));
    expect(p.id).toBe(id);
  });
});

describe("loadPuzzle", () => {
  it("parses maps into grids with start and goal", () => {
    const p = loadPuzzle(readPuzzle("bfs-01"));
    const t = p.tests[0]!;
    expect(t.visible).toBe(true);
    expect(t.input).toMatchObject({ kind: "grid_route", start: [0, 0], goal: [4, 7] });
    expect((t.input as RouteInput).grid[0]).toEqual([0, 0, 0, 1, 0, 0, 0, 0]);
  });

  it("uses start/goal overrides", () => {
    const t = loadPuzzle(readPuzzle("bfs-01")).tests.find(x => x.name === "Already there")!;
    expect(t.input).toMatchObject({ start: [1, 1], goal: [1, 1] });
  });

  it("lists every problem at once", () => {
    const raw = readPuzzle("bfs-01");
    raw.id = "Bad Id";
    raw.kind = "nope";
    raw.tests = [{ name: "x", map: ["S.#", "..X"] }, { name: "y", visible: true, map: ["S..", "...."] }];
    try {
      loadPuzzle(raw);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(PuzzleError);
      const msgs = (e as PuzzleError).problems.join("\n");
      expect(msgs).toContain("id may only use");
      expect(msgs).toContain("kind must be one of");
    }
  });

  it("reports problems in the tests' maps", () => {
    const raw = readPuzzle("bfs-01");
    raw.tests = [{ name: "x", map: ["S.#", "..X"] }, { name: "y", visible: true, map: ["S..", "...."] }];
    expect(() => loadPuzzle(raw)).toThrow(/unknown map character "X"[\s\S]*tests\[1\]\.map: row 1 is 4 wide/);
  });

  it("rejects a start on a shelf and bad thresholds", () => {
    const raw = readPuzzle("bfs-01");
    raw.tests = [{ name: "x", visible: true, map: ["#G"], start: [0, 0] }];
    raw.thresholds = { reads: { gold: 50, silver: 10 } };
    expect(() => loadPuzzle(raw)).toThrow(/start is on a shelf/);
    expect(() => loadPuzzle(raw)).toThrow(/gold <= silver/);
  });
});
