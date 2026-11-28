import type { JudgeKind } from "../puzzle/types.ts";
import { judgeShortestPath } from "./shortest-path.ts";
import type { Judge } from "./types.ts";

export const JUDGES: Record<JudgeKind, Judge> = {
  shortest_path: judgeShortestPath
};
