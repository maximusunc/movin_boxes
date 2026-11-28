import type { Cell, Input, RawPuzzle, RawTest } from "../puzzle/types.ts";
import type { RunArg } from "../runner/protocol.ts";

export interface Verdict {
  pass: boolean;
  /** Machine-readable reason, e.g. "pass", "shelf", "not_shortest". */
  code: string;
  /** Short headline, e.g. "Robot crashed". */
  title: string;
  /** One or two sentences saying exactly what went wrong or right. */
  text: string;
  /** Route kinds: the route as cells, if well formed. */
  route?: Cell[];
  /** Route kinds: legal moves before the first bad one. */
  validMoves?: number;
  /** Route kinds: index into route of the first bad cell. Order kind: index of the first bad job. */
  badIndex?: number;
  /** Route kinds: moves in the returned route (scored). */
  moves?: number;
  /** Route kinds: moves in a shortest route, or -1 if unreachable. */
  shortest?: number;
  /** weighted_route: cost of the returned route, and the cheapest possible (-1 if unreachable). */
  cost?: number;
  cheapest?: number;
  /** grid_distances: the returned distances, and the first wrong cell. */
  labels?: number[][];
  badCell?: Cell;
  /** job_order: the returned order. */
  order?: number[];
  /** cart: the chosen item indices. */
  chosen?: number[];
  /** answer: indices to mark on the array view. */
  highlight?: number[];
}

/** What the animation needs to know about each argument: read-tracked grids and lists. */
export type ArgShape = { kind: "grid"; rows: number; cols: number } | { kind: "list"; length: number } | null;

export interface KindSpec<I extends Input = Input> {
  kind: I["kind"];
  /** Parses one test. Adds to `problems` and returns null if the test is invalid. */
  parse(raw: RawTest, where: string, problems: string[], puzzle?: Partial<RawPuzzle>): I | null;
  /** The arguments passed to the player's function, in order. */
  args(input: I): RunArg[];
  /** Shape of each argument, for the animation. */
  shapes(input: I): ArgShape[];
  judge(input: I, ret: unknown): Verdict;
}
