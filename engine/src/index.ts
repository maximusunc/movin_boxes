// Public API of the engine. The engine never touches the DOM, so the same code runs in the
// game UI, in a Web Worker, and headless in Node (tests, and later score verification).
// engine/tsconfig.json leaves out the DOM typings to enforce that.

export const ENGINE_VERSION = "0.1.0";

export { loadPuzzle, parseMap, PuzzleError } from "./puzzle/load.ts";
export type * from "./puzzle/types.ts";
