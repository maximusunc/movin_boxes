import type { Cell, GridTest } from "../puzzle/types.ts";

export type VerdictCode =
  | "pass"
  | "bad_return"        // not a list of (row, col) pairs
  | "missed_route"      // returned [] but the goal is reachable
  | "wrong_start"
  | "off_floor"
  | "no_move"
  | "diagonal"
  | "jump"
  | "shelf"
  | "should_be_empty"   // the goal is unreachable, but a route was returned
  | "wrong_end"
  | "not_shortest";

export interface Verdict {
  pass: boolean;
  code: VerdictCode;
  /** Short headline, e.g. "Robot crashed". */
  title: string;
  /** One or two sentences saying exactly what went wrong or right. */
  text: string;
  /** The route as cells, if the return value was a well-formed route. */
  route?: Cell[];
  /** How many moves of the route are legal before the first bad one. */
  validMoves: number;
  /** Index into route of the first bad cell, when the robot crashes or jumps. */
  badIndex?: number;
  /** Moves in the returned route. */
  moves?: number;
  /** Moves in a shortest route, or -1 if the goal is unreachable. */
  shortest: number;
}

export type Judge = (test: GridTest, ret: unknown) => Verdict;
