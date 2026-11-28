import type { Input, PuzzleKind } from "../puzzle/types.ts";
import { Answer } from "./answer.ts";
import { Cart } from "./cart.ts";
import { GridDistances } from "./distances.ts";
import { JobOrder } from "./order.ts";
import { GridRoute, WeightedRoute } from "./route.ts";
import type { KindSpec } from "./types.ts";

export const KINDS: Record<PuzzleKind, KindSpec<any>> = {
  grid_route: GridRoute,
  grid_distances: GridDistances,
  weighted_route: WeightedRoute,
  job_order: JobOrder,
  cart: Cart,
  answer: Answer
};

export const kindOf = (input: Input): KindSpec<Input> => KINDS[input.kind];
