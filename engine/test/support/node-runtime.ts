import { readFileSync } from "node:fs";
import { loadPyodide } from "pyodide";
import { createRuntime, PYODIDE_OPTIONS, type PyodideLike, type Runtime } from "../../src/index.ts";

export const HARNESS = readFileSync(new URL("../../src/runner/harness.py", import.meta.url), "utf8");

/** An in-process runtime, for tests that don't need a separate thread. */
export async function nodeRuntime(): Promise<Runtime> {
  const py = await loadPyodide({ ...PYODIDE_OPTIONS });
  return createRuntime(py as unknown as PyodideLike, HARNESS);
}
