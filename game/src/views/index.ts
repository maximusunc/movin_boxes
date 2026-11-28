import type { Puzzle, PuzzleKind } from "@movin/engine";
import { ArrayView, IntervalsView, NetworkView, TreeView } from "./answer.ts";
import type { View } from "./base.ts";
import { CartView } from "./cart.ts";
import { GraphView } from "./graph.ts";
import { GridView } from "./grid.ts";

const BY_KIND: Record<Exclude<PuzzleKind, "answer">, View> = {
  grid_route: GridView,
  weighted_route: GridView,
  grid_distances: GridView,
  job_order: GraphView,
  cart: CartView
};
const ANSWER_VIEWS = { array: ArrayView, intervals: IntervalsView, tree: TreeView, network: NetworkView, floor: GridView };

/** The view that draws a puzzle. */
export const viewFor = (p: Puzzle): View => (p.kind === "answer" ? ANSWER_VIEWS[p.answer!.view] : BY_KIND[p.kind]);
export { Stage } from "./base.ts";
