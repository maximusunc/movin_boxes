import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadPuzzle, type Puzzle } from "../../src/index.ts";

export const PUZZLES = join(import.meta.dirname, "../../../puzzles");
export const puzzle = (id: string): Puzzle => loadPuzzle(JSON.parse(readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8")));
export const solution = (id: string, name: string): string => readFileSync(join(PUZZLES, id, "solutions", name + ".py"), "utf8");
