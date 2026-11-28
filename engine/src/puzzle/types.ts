// Puzzle data model. Puzzles are JSON files under puzzles/<id>/puzzle.json; loadPuzzle() checks
// the raw JSON and turns each ASCII map into a grid.

export type Cell = readonly [row: number, col: number];

/** Which judge checks the player's return value. Each judge is a plugin in engine/src/judge/. */
export type JudgeKind = "shortest_path";

export interface GridRules {
  /** Allowed moves: 4 = up/down/left/right. */
  moves: 4;
}

/** One test case as written in the file. */
export interface RawTest {
  name: string;
  /** Shown before you submit and traced for the animation. Others are hidden tests. */
  visible?: boolean;
  /** Rows of the floor: "." open, "#" shelf, "S" robot start, "G" goal. */
  map: string[];
  /** Overrides for cases a map can't draw, such as start and goal on the same cell. */
  start?: [number, number];
  goal?: [number, number];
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
  title: string;
  /** The interview pattern, revealed after a solve. */
  pattern: string;
  reveal: string;
  /** Brief shown to the player, in Markdown. */
  brief: string;
  /** Name of the function the player writes. */
  entry: string;
  /** Its parameters, shown in the brief and the starter code. */
  params: string[];
  starter: string;
  judge: JudgeKind;
  rules: GridRules;
  limits: Limits;
  thresholds?: Thresholds;
  tests: RawTest[];
}

/** A test after its map has been parsed. Grid values: 0 open, 1 shelf. */
export interface GridTest {
  name: string;
  visible: boolean;
  grid: number[][];
  start: Cell;
  goal: Cell;
}

export interface Puzzle extends Omit<RawPuzzle, "tests"> {
  tests: GridTest[];
}
