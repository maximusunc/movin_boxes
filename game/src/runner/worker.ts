// Web Worker that holds one Pyodide interpreter. No DOM, and it only talks to the page
// through these messages. The game's Electron shell adds a CSP with no network access.
import { createRuntime, PYODIDE_OPTIONS, type PyodideLike, type Runtime, type RunRequest } from "@movin/engine";
import harness from "@movin/engine/harness.py?raw";
import { loadPyodide } from "pyodide";

export type ToWorker =
  | { type: "init"; indexURL: string; interrupt?: SharedArrayBuffer }
  | { type: "run"; id: number; req: RunRequest };

let rt: Runtime | undefined;
let flag: Int32Array | undefined;

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === "init") {
    try {
      const py = await loadPyodide({ ...PYODIDE_OPTIONS, indexURL: m.indexURL });
      if (m.interrupt) {
        flag = new Int32Array(m.interrupt);
        py.setInterruptBuffer(flag);
      }
      rt = createRuntime(py as unknown as PyodideLike, harness);
      self.postMessage({ type: "ready" });
    } catch (err) {
      self.postMessage({ type: "fail", message: String(err instanceof Error ? err.message : err) });
    }
  } else if (m.type === "run") {
    if (flag) Atomics.store(flag, 0, 0);
    try {
      self.postMessage({ type: "result", id: m.id, res: rt!.run(m.req) });
    } catch (err) {
      self.postMessage({ type: "error", id: m.id, message: String(err instanceof Error ? err.message : err) });
    }
  }
};
