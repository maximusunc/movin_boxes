import type { PuzzleKind } from "@movin/engine";
import type { View } from "./base.ts";
import { CartView } from "./cart.ts";
import { GraphView } from "./graph.ts";
import { GridView } from "./grid.ts";

export const VIEWS: Record<PuzzleKind, View> = {
  grid_route: GridView,
  weighted_route: GridView,
  grid_distances: GridView,
  job_order: GraphView,
  cart: CartView
};
export { Stage } from "./base.ts";
