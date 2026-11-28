import { describe, expect, it } from "vitest";
import { CampaignError, loadCampaign, progress, type Puzzle } from "../src/index.ts";

const P = (id: string) => ({ id }) as Puzzle;
const puzzles = ["a", "b", "c", "d", "e", "f"].map(P);
const raw = { chapters: [
  { id: "one", title: "One", blurb: "First", puzzles: ["a", "b", "c"] },
  { id: "two", title: "Two", blurb: "Second", puzzles: ["d", "e"] },
  { id: "three", title: "Three", blurb: "Third", puzzles: ["f"] }
] };
const C = loadCampaign(raw, puzzles);

describe("loadCampaign", () => {
  it("orders puzzles by chapter", () => expect(C.order.map(p => p.id)).toEqual(["a", "b", "c", "d", "e", "f"]));

  it("lists every problem", () => {
    const bad = { chapters: [{ id: "one", title: "One", blurb: "x", puzzles: ["a", "a", "zz"] }, { id: "two", title: "Two", blurb: "x", puzzles: [] }] };
    try {
      loadCampaign(bad, puzzles);
      expect.unreachable();
    } catch (e) {
      const msg = (e as CampaignError).problems.join("\n");
      expect(msg).toContain('"a" appears more than once');
      expect(msg).toContain('no puzzle "zz"');
      expect(msg).toContain("chapters[1] has no puzzles");
      expect(msg).toContain('puzzle "f" isn\'t in any chapter');
    }
  });
});

describe("progress", () => {
  const st = (solved: string[], openAll = false) => progress(C, new Set(solved), openAll);

  it("opens the first chapter, numbers bays through the campaign, and suggests the first puzzle", () => {
    const p = st([]);
    expect(p.chapters.map(c => c.open)).toEqual([true, false, false]);
    expect(p.puzzles.get("d")).toMatchObject({ bay: 4, chapter: 1, open: false, solved: false });
    expect(p.chapters[0]!.toOpenNext).toBe(2);
    expect(p.next?.id).toBe("a");
  });

  it("opens every bay in an open chapter, in any order", () => {
    expect(st([]).puzzles.get("c")!.open).toBe(true);
    expect(st(["c"]).next?.id).toBe("a");
  });

  it("opens the next chapter once half the current one is solved (rounded up)", () => {
    expect(st(["a"]).chapters[1]!.open).toBe(false);
    expect(st(["a", "c"]).chapters.map(c => c.open)).toEqual([true, true, false]);
    expect(st(["a", "c", "d"]).chapters.map(c => c.open)).toEqual([true, true, true]);
  });

  it("doesn't open a chapter through a locked one", () => {
    // Solving in a locked chapter (an old save, or openAll used before) doesn't skip a chapter.
    expect(st(["d", "e"]).chapters.map(c => c.open)).toEqual([true, false, false]);
  });

  it("opens everything for playtesting", () => {
    expect(st([], true).chapters.every(c => c.open)).toBe(true);
  });

  it("has no next puzzle when everything open is solved", () => {
    expect(st(["a", "b", "c", "d", "e", "f"]).next).toBeUndefined();
  });
});
