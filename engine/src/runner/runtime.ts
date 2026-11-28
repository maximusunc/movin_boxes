// Wraps a loaded Pyodide interpreter. The host (Web Worker, Node, server) loads Pyodide itself
// with PYODIDE_OPTIONS and passes in the harness source, so the engine has no platform code.

import type { HarnessResult, RunRequest } from "./protocol.ts";

/** The parts of the Pyodide API the runtime needs. */
export interface PyodideLike {
  runPython(code: string, options?: { globals?: unknown; filename?: string }): unknown;
  globals: { get(name: string): unknown };
  toPy(obj: unknown): unknown;
  setInterruptBuffer?(buffer: Int32Array): void;
}

/** Pass these to loadPyodide(). A fixed hash seed keeps set and dict ordering identical between runs. */
export const PYODIDE_OPTIONS = { env: { PYTHONHASHSEED: "0" } } as const;

export interface Runtime {
  run(req: RunRequest): HarnessResult;
}

export function createRuntime(py: PyodideLike, harnessSource: string): Runtime {
  // Load the harness into its own namespace, away from the player's.
  const ns = py.toPy({}) as { get(name: string): unknown };
  py.runPython(harnessSource, { globals: ns, filename: "harness.py" });
  const runJson = ns.get("run_json") as (json: string) => string;
  return {
    run(req) {
      return JSON.parse(runJson(JSON.stringify(req))) as HarnessResult;
    }
  };
}
