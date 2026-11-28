import { describe, expect, it } from "vitest";
import { explain, finishInterview, namedKeywords, recordRun, startInterview, timeLeft, type Evaluation, type InterviewState } from "../src/index.ts";
import { puzzle } from "./support/puzzles.ts";

const P = puzzle("bfs-01");
const T0 = 1_000_000;
const GOOD = "I will use a queue and do a breadth first search from the start, remembering where each cell came from.";
const ev = (status: Evaluation["status"], medal?: "gold" | "silver" | "bronze", passed = 10): Evaluation => ({
  status, title: "", text: "", outcomes: [], passed, total: 10,
  ...(medal ? { score: { overall: medal, medals: {}, totals: { reads: 0, distinct: 0, moves: 0, lines: 0 } } } : {})
});
const coded = (): InterviewState => explain(startInterview("bfs-01", 30, T0), GOOD, T0 + 60000) as InterviewState;

describe("interview session", () => {
  it("starts in the explain phase with the clock running", () => {
    const s = startInterview("bfs-01", 15, T0);
    expect(s).toMatchObject({ phase: "explain", minutes: 15, runs: 0 });
    expect(timeLeft(s, T0 + 60000)).toBe(14 * 60000);
    expect(timeLeft(s, T0 + 99 * 60000)).toBe(0);
    expect(() => startInterview("bfs-01", 7, T0)).toThrow(/15, 30, 45/);
  });

  it("needs a real explanation before coding", () => {
    expect(explain(startInterview("bfs-01", 30, T0), "use bfs", T0)).toEqual({ error: "Explain a little more: 2 of at least 12 words." });
    expect(coded()).toMatchObject({ phase: "code", explanation: GOOD, explainedAt: T0 + 60000 });
  });

  it("finds the puzzle's keywords as whole words", () => {
    expect(namedKeywords(P, GOOD)).toEqual(["breadth", "queue"]);
    expect(namedKeywords(P, "Use BFS.")).toEqual(["bfs"]);
    expect(namedKeywords(P, "queues everywhere, a levelled approach")).toEqual([]);
  });

  it("counts runs", () => expect(recordRun(recordRun(coded())).runs).toBe(2));

  it.each([
    ["solved, gold, named, on time", ev("solved", "gold"), GOOD, "submit", "Strong hire"],
    ["solved, silver, named", ev("solved", "silver"), GOOD, "submit", "Hire"],
    ["solved, gold, but out of time", ev("solved", "gold"), GOOD, "time", "Hire"],
    ["solved, bronze, named", ev("solved", "bronze"), GOOD, "submit", "Hire"],
    ["solved, bronze, not named", ev("solved", "bronze"), "I will try every route I can think of and keep the one that seems shortest overall.", "submit", "Lean hire"],
    ["some tests passed", ev("failed", undefined, 4), GOOD, "submit", "Lean no hire"],
    ["nothing passed", ev("failed", undefined, 0), GOOD, "submit", "No hire"]
  ] as const)("%s -> %s", (_name, evaluation, text, endedBy, signal) => {
    const s = explain(startInterview("bfs-01", 30, T0), text, T0) as InterviewState;
    expect(finishInterview(s, P, evaluation, T0 + 12 * 60000, endedBy).signal).toBe(signal);
  });

  it("reports time used and explains the signal", () => {
    const r = finishInterview(recordRun(coded()), P, ev("solved", "gold"), T0 + 12.34 * 60000, "submit");
    expect(r).toMatchObject({ minutesUsed: 12.3, minutes: 30, runs: 1, named: ["breadth", "queue"], endedBy: "submit" });
    expect(r.notes).toEqual([
      "Correct on all 10 tests.", "Efficient: gold on reads and lines.",
      "Named the approach in the explanation (breadth, queue).", "Finished in 12.3 of 30 minutes."
    ]);
    expect(finishInterview(coded(), P, ev("solved", "gold"), T0 + 99 * 60000, "time").minutesUsed).toBe(30);
    expect(finishInterview(coded(), P, ev("solved", "gold"), T0 + 20000, "submit").notes.at(-1)).toBe("Finished in under a minute, of 30.");
  });
});
