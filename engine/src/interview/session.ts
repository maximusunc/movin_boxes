// Interview mode, as pure functions over a plain state object (so it can be saved and restored).
//
// 1. Start: pick a time limit. The clock starts.
// 2. Explain: write your approach before you can code (at least MIN_WORDS words).
// 3. Code: Run checks the example but shows only pass/fail; no animation, reads or score.
// 4. Finish: Submit, or the clock runs out (the current code is submitted). The report gives a
//    hire signal from correctness, efficiency (medal), naming the approach, and time.
import type { Evaluation } from "../evaluate.ts";
import type { Puzzle } from "../puzzle/types.ts";
import type { Medal } from "../score/score.ts";

export const MIN_WORDS = 12;
export const TIME_LIMITS = [15, 30, 45] as const;

export interface InterviewState {
  puzzleId: string;
  minutes: number;
  /** Epoch milliseconds. */
  startedAt: number;
  phase: "explain" | "code";
  explanation: string;
  explainedAt?: number;
  runs: number;
}

export type Signal = "Strong hire" | "Hire" | "Lean hire" | "Lean no hire" | "No hire";

export interface InterviewReport {
  puzzleId: string;
  signal: Signal;
  solved: boolean;
  medal?: Medal;
  passed: number;
  total: number;
  /** Minutes from start to finish, one decimal. */
  minutesUsed: number;
  minutes: number;
  endedBy: "submit" | "time";
  runs: number;
  explanation: string;
  /** The puzzle's keywords found in the explanation. */
  named: string[];
  /** One line per factor behind the signal. */
  notes: string[];
}

export const wordCount = (text: string) => (text.trim().match(/\S+/g) ?? []).length;

export function startInterview(puzzleId: string, minutes: number, now: number): InterviewState {
  if (!TIME_LIMITS.includes(minutes as (typeof TIME_LIMITS)[number])) throw new Error("Pick " + TIME_LIMITS.join(", ") + " minutes");
  return { puzzleId, minutes, startedAt: now, phase: "explain", explanation: "", runs: 0 };
}

/** Records the explanation and unlocks the editor. Returns an error message if it's too short. */
export function explain(state: InterviewState, text: string, now: number): InterviewState | { error: string } {
  const n = wordCount(text);
  if (n < MIN_WORDS) return { error: `Explain a little more: ${n} of at least ${MIN_WORDS} words.` };
  return { ...state, phase: "code", explanation: text.trim(), explainedAt: now };
}

export const recordRun = (state: InterviewState): InterviewState => ({ ...state, runs: state.runs + 1 });

export const timeLeft = (state: InterviewState, now: number) => Math.max(0, state.startedAt + state.minutes * 60000 - now);

/** The puzzle keywords that appear in the explanation (case-insensitive, whole words or phrases). */
export function namedKeywords(puzzle: Puzzle, text: string): string[] {
  const hay = " " + text.toLowerCase().replace(/[^a-z0-9'-]+/g, " ") + " ";
  return (puzzle.keywords ?? []).filter(k => hay.includes(" " + k.replace(/[^a-z0-9'-]+/g, " ") + " "));
}

export function finishInterview(state: InterviewState, puzzle: Puzzle, ev: Evaluation, now: number, endedBy: "submit" | "time"): InterviewReport {
  const solved = ev.status === "solved", medal = ev.score?.overall;
  const named = namedKeywords(puzzle, state.explanation);
  const minutesUsed = Math.round(Math.min(now - state.startedAt, state.minutes * 60000) / 6000) / 10;
  const notes: string[] = [];
  notes.push(solved ? `Correct on all ${ev.total} tests.` : `Passed ${ev.passed} of ${ev.total} tests.`);
  if (solved) notes.push(medal === "gold" ? "Efficient: gold on reads and lines." : medal === "silver" ? "Reasonably efficient: silver." : "Works, but does far more work than needed: bronze.");
  notes.push(named.length ? `Named the approach in the explanation (${named.slice(0, 3).join(", ")}).` : "The explanation didn't name the expected approach.");
  notes.push(endedBy === "time" ? `Ran out of time (${state.minutes} minutes); the code was submitted as it was.`
    : minutesUsed < 1 ? `Finished in under a minute, of ${state.minutes}.` : `Finished in ${minutesUsed} of ${state.minutes} minutes.`);

  let signal: Signal;
  if (solved && medal !== "bronze" && named.length && endedBy === "submit") signal = medal === "gold" ? "Strong hire" : "Hire";
  else if (solved && (named.length || medal !== "bronze")) signal = "Hire";
  else if (solved) signal = "Lean hire";
  else if (ev.passed > 0) signal = "Lean no hire";
  else signal = "No hire";

  return {
    puzzleId: puzzle.id, signal, solved, medal, passed: ev.passed, total: ev.total, minutesUsed, minutes: state.minutes,
    endedBy, runs: state.runs, explanation: state.explanation, named, notes
  };
}
