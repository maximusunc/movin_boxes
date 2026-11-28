import type { HarnessResult, Isolate, RunRequest } from "@movin/engine";
import type { ToWorker } from "./worker.ts";

type FromWorker =
  | { type: "ready" }
  | { type: "fail"; message: string }
  | { type: "result"; id: number; res: HarnessResult }
  | { type: "error"; id: number; message: string };

/** An Isolate backed by a Web Worker running Pyodide. */
export function webIsolate(): Isolate {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  // The interrupt buffer needs SharedArrayBuffer, which needs a cross-origin isolated page.
  const sab = globalThis.crossOriginIsolated ? new SharedArrayBuffer(4) : undefined;
  const flag = sab && new Int32Array(sab);
  let seq = 0;
  const pending = new Map<number, { resolve: (r: HarnessResult) => void; reject: (e: Error) => void }>();
  const failAll = (e: Error) => { for (const p of pending.values()) p.reject(e); pending.clear(); };

  const ready = new Promise<void>((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      const m = e.data;
      if (m.type === "ready") return resolve();
      if (m.type === "fail") return reject(new Error(m.message));
      const p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      if (m.type === "result") p.resolve(m.res);
      else p.reject(new Error(m.message));
    };
    worker.onerror = e => { e.preventDefault(); const err = new Error(e.message || "Python worker failed"); reject(err); failAll(err); };
  });
  ready.catch(() => {});
  const indexURL = new URL("pyodide/", document.baseURI).href;
  worker.postMessage({ type: "init", indexURL, interrupt: sab } satisfies ToWorker);

  const iso: Isolate = {
    ready,
    run(req: RunRequest) {
      return new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject });
        worker.postMessage({ type: "run", id, req } satisfies ToWorker);
      });
    },
    terminate() { worker.terminate(); failAll(new Error("Python worker was stopped")); }
  };
  if (flag) iso.interrupt = () => Atomics.store(flag, 0, 2);  // 2 = SIGINT -> KeyboardInterrupt
  return iso;
}
