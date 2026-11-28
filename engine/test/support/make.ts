import { KINDS, type Input, type PuzzleKind, type RawPuzzle, type RawTest, type Test } from "../../src/index.ts";

/** Parses one test of a kind, throwing if it's invalid. */
export function make<I extends Input>(kind: PuzzleKind, raw: Omit<RawTest, "name">, puzzle?: Partial<RawPuzzle>): Test<I> {
  const problems: string[] = [];
  const input = KINDS[kind].parse({ name: "t", ...raw }, "t", problems, puzzle);
  if (!input) throw new Error(problems.join("; "));
  return { name: "t", visible: true, input: input as I };
}
