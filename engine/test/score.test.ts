import { describe, expect, it } from "vitest";
import { compareTotals, score, type Totals } from "../src/index.ts";

const T = (reads: number, moves = 10, lines = 100): Totals => ({ reads, distinct: reads, moves, lines });

describe("score", () => {
  const th = { reads: { gold: 10, silver: 20 }, lines: { gold: 100, silver: 200 } };

  it("awards a medal per metric with thresholds", () => {
    expect(score(T(10), th).medals).toEqual({ reads: "gold", lines: "gold" });
    expect(score(T(11, 5, 201), th).medals).toEqual({ reads: "silver", lines: "bronze" });
  });

  it("gives the lowest medal overall", () => {
    expect(score(T(10), th).overall).toBe("gold");
    expect(score(T(15), th).overall).toBe("silver");
    expect(score(T(5, 1, 999), th).overall).toBe("bronze");
  });

  it("gives bronze when the puzzle has no thresholds", () => {
    expect(score(T(1)).overall).toBe("bronze");
  });

  it("ranks by reads, then moves, then lines", () => {
    const list = [T(5, 9, 9), T(4, 9, 9), T(5, 8, 9), T(5, 8, 1)];
    expect(list.sort(compareTotals)).toEqual([T(4, 9, 9), T(5, 8, 1), T(5, 8, 9), T(5, 9, 9)]);
  });
});
