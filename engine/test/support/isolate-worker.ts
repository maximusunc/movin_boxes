// A Node worker thread holding Pyodide: the Node counterpart of the game's Web Worker.
// Node runs this file directly (type stripping), so it must stay erasable TypeScript.
import { readFileSync } from "node:fs";
import { parentPort, workerData } from "node:worker_threads";
import { loadPyodide } from "pyodide";
import { createRuntime, PYODIDE_OPTIONS, type PyodideLike } from "../../src/runner/runtime.ts";

const flag = new Int32Array(workerData.interrupt as SharedArrayBuffer);
const py = await loadPyodide({ ...PYODIDE_OPTIONS });
py.setInterruptBuffer(flag);
const rt = createRuntime(py as unknown as PyodideLike, readFileSync(new URL("../../src/runner/harness.py", import.meta.url), "utf8"));
parentPort!.on("message", (m: { id: number; req: never }) => {
  Atomics.store(flag, 0, 0);
  parentPort!.postMessage({ id: m.id, res: rt.run(m.req) });
});
parentPort!.postMessage({ ready: true });
