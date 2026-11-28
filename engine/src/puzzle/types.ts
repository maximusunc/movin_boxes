// Puzzle data model. Puzzles are JSON files under puzzles/<id>/puzzle.json. loadPuzzle() checks
// the raw JSON and turns each test into a typed input for the puzzle's kind.

export type Cell = readonly [row: number, col: number];

/** What a puzzle asks for. Each kind is a module in engine/src/kinds/. */
export type PuzzleKind = "grid_route" | "grid_distances" | "weighted_route" | "job_order" | "cart" | "answer";

/** How an "answer" puzzle compares the return value with the expected one. */
export type Compare = "exact" | "unordered" | "unordered-groups" | "float";
/** Which view draws an "answer" puzzle, from its first read-tracked argument. */
export type AnswerView = "array" | "intervals" | "tree" | "network" | "floor";

export interface AnswerSettings {
  compare: Compare;
  view: AnswerView;
  /** Mark the returned index (or indices) on the array view. */
  show?: "index" | "indices";
}

/** One test case as written in the file. Grid kinds use `map`; the others use `data`. */
export interface RawTest {
  name: string;
  /** Shown before you submit and traced for the animation. The others are hidden tests. */
  visible?: boolean;
  map?: string[];
  /** Overrides for cases a map can't draw, such as start and goal on the same cell. */
  start?: [number, number];
  goal?: [number, number];
  data?: Record<string, unknown>;
}

export interface Medals {
  gold: number;
  silver: number;
}

/** Score thresholds: lower is better for every metric. */
export interface Thresholds {
  reads?: Medals;
  moves?: Medals;
  lines?: Medals;
}

export interface Limits {
  /** Maximum Python lines executed per test before the run is stopped. */
  lines: number;
  /** Wall-clock limit for the whole submission, in seconds. */
  seconds: number;
}

export interface RawPuzzle {
  id: string;
  /** Position in the puzzle list. */
  order: number;
  title: string;
  kind: PuzzleKind;
  /** The interview pattern, revealed after a solve. */
  pattern: string;
  reveal: string;
  /** Words that suggest the player named the right approach, for interview mode (lower case). */
  keywords?: string[];
  /** Brief shown to the player, in Markdown. */
  brief: string;
  /** Name of the function the player writes. */
  entry: string;
  /** Its parameters, shown in the brief and the starter code. */
  params: string[];
  starter: string;
  limits: Limits;
  thresholds?: Thresholds;
  /** Required for kind "answer". */
  answer?: AnswerSettings;
  tests: RawTest[];
}

/** Grid inputs: 0 open / 1 shelf, except weighted_route, where values are costs and -1 is a shelf. */
export interface RouteInput { kind: "grid_route"; grid: number[][]; start: Cell; goal: Cell }
export interface DistancesInput { kind: "grid_distances"; grid: number[][]; chargers: Cell[] }
export interface WeightedInput { kind: "weighted_route"; grid: number[][]; start: Cell; goal: Cell }
/** Jobs are 0..jobs-1; each dependency [a, b] means job a must finish before job b starts. */
export interface OrderInput { kind: "job_order"; jobs: number; deps: Array<[number, number]> }
/** Items are [weight, value]. */
export interface CartInput { kind: "cart"; items: Array<[number, number]>; capacity: number }

/** One argument of an "answer" puzzle. list, tree and grid are read-tracked; value is not. */
export type AnswerArg =
  | { list: unknown[] }
  | { tree: unknown[] }  // level order, null for a gap
  | { grid: number[][] }
  | { value: unknown };

export interface AnswerInput extends AnswerSettings {
  kind: "answer";
  args: AnswerArg[];
  /** The expected return value; or any one of expectAny. */
  expect?: unknown;
  expectAny?: unknown[];
}

export type Input = RouteInput | DistancesInput | WeightedInput | OrderInput | CartInput | AnswerInput;
export type GridInput = RouteInput | DistancesInput | WeightedInput;

export interface Test<I extends Input = Input> {
  name: string;
  visible: boolean;
  input: I;
}

export interface Puzzle extends Omit<RawPuzzle, "tests"> {
  tests: Test[];
}
