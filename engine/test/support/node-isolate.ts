import { Worker } from "node:worker_threads";
import type { HarnessResult, Isolate, RunRequest } from "../../src/index.ts";

/** An Isolate backed by a Node worker thread, with a shared interrupt buffer. */
export function nodeIsolate(): Isolate {
  const sab = new SharedArrayBuffer(4);
  const flag = new Int32Array(sab);
  const worker = new Worker(new URL("./isolate-worker.ts", import.meta.url), { workerData: { interrupt: sab } });
  let seq = 0;
  const pending = new Map<number, { resolve: (r: HarnessResult) => void; reject: (e: Error) => void }>();
  const fail = (e: Error) => { for (const p of pending.values()) p.reject(e); pending.clear(); };
  const ready = new Promise<void>((resolve, reject) => {
    worker.on("message", (m: { ready?: boolean; id?: number; res?: HarnessResult }) => {
      if (m.ready) return resolve();
      const p = pending.get(m.id!);
      if (p) { pending.delete(m.id!); p.resolve(m.res!); }
    });
    worker.on("error", e => { reject(e); fail(e); });
    worker.on("exit", code => fail(new Error("isolate exited with code " + code)));
  });
  ready.catch(() => {});
  return {
    ready,
    run(req: RunRequest) {
      return new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, req });
      });
    },
    interrupt() { Atomics.store(flag, 0, 2); },  // 2 = SIGINT, raised as KeyboardInterrupt
    terminate() { void worker.terminate(); }
  };
}
