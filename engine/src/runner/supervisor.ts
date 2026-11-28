// Runs submissions in an isolate (a Web Worker or Node worker thread holding Pyodide) and keeps
// the game responsive when player code misbehaves:
//
// 1. The line budget inside the harness stops ordinary infinite loops deterministically.
// 2. For anything the budget can't see (one huge C-level operation, a crash), a wall-clock
//    watchdog first asks the isolate to interrupt Python, and if it doesn't stop within the
//    grace period, terminates it and switches to a spare isolate that is already warm.

import type { RunRequest, RunResult } from "./protocol.ts";
import type { HarnessResult } from "./protocol.ts";

export interface Isolate {
  /** Resolves once Pyodide and the harness are loaded. */
  ready: Promise<void>;
  /** Runs a request. Rejects if the isolate dies. */
  run(req: RunRequest): Promise<HarnessResult>;
  /** Asks Python to raise KeyboardInterrupt (via Pyodide's interrupt buffer), if supported. */
  interrupt?(): void;
  terminate(): void;
}

export interface SupervisorOptions {
  /** How long to wait after an interrupt before terminating the isolate. */
  graceMs?: number;
}

export class Supervisor {
  private current: Isolate;
  /** A warm replacement, created once the current isolate is ready so the two don't compete for startup CPU. */
  private spare: Isolate | null = null;
  private busy = false;
  private disposed = false;
  private abort: ((why: "timeout" | "stopped") => void) | null = null;
  private readonly graceMs: number;
  private readonly factory: () => Isolate;

  constructor(factory: () => Isolate, opts: SupervisorOptions = {}) {
    this.factory = factory;
    this.graceMs = opts.graceMs ?? 750;
    this.current = factory();
    this.prepareSpare();
  }

  private prepareSpare(): void {
    const iso = this.current;
    const make = () => { if (this.current === iso && !this.spare && !this.disposed) this.spare = this.factory(); };
    iso.ready.then(make, make);
  }

  /** Resolves when the isolate that will take the next run is ready. */
  get ready(): Promise<void> {
    return this.current.ready;
  }

  get running(): boolean {
    return this.busy;
  }

  private replaceCurrent(): void {
    try { this.current.terminate(); } catch { /* already gone */ }
    this.current = this.spare ?? this.factory();
    this.spare = null;
    this.prepareSpare();
  }

  async run(req: RunRequest, seconds: number): Promise<RunResult> {
    if (this.busy) throw new Error("A run is already in progress");
    this.busy = true;
    const iso = this.current;
    try {
      await iso.ready;
      return await new Promise<RunResult>(resolve => {
        let settled = false;
        let reason: "timeout" | "stopped" | null = null;
        let graceTimer: ReturnType<typeof setTimeout> | undefined;
        const ended = (): RunResult => (reason === "stopped" ? { kind: "stopped" } : { kind: "timeout", seconds });
        const finish = (r: RunResult) => {
          if (settled) return;
          settled = true;
          this.abort = null;
          clearTimeout(timer);
          clearTimeout(graceTimer);
          resolve(r);
        };
        // Ask Python to stop; if it hasn't within the grace period, replace the isolate.
        const abort = (why: "timeout" | "stopped") => {
          if (settled || reason) return;
          reason = why;
          clearTimeout(timer);
          iso.interrupt?.();
          graceTimer = setTimeout(() => {
            this.replaceCurrent();
            finish(ended());
          }, iso.interrupt ? this.graceMs : 0);
        };
        this.abort = abort;
        const timer = setTimeout(() => abort("timeout"), seconds * 1000);
        iso.run(req).then(
          res => finish(reason ? ended() : { kind: "done", ...res }),
          err => {
            if (settled) return;
            this.replaceCurrent();
            finish(reason ? ended() : { kind: "crashed", message: String(err instanceof Error ? err.message : err) });
          }
        );
      });
    } finally {
      this.busy = false;
    }
  }

  /** Stops the run in progress: interrupts Python, then replaces the isolate if it doesn't stop. */
  stop(): void {
    this.abort?.("stopped");
  }

  dispose(): void {
    this.disposed = true;
    this.current.terminate();
    this.spare?.terminate();
  }
}
