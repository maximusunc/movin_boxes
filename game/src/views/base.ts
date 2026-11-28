// Shared canvas plumbing for the views. A view draws one animation Frame for one test, plus
// the answer (from the Verdict) on the final frame. Views never see the player's code.
import type { Frame, Test, Verdict } from "@movin/engine";

export interface View {
  /** Legend HTML for this view. */
  legend(test: Test): string;
  /** Size in CSS pixels for the available width. */
  size(test: Test, width: number): [number, number];
  draw(ctx: CanvasRenderingContext2D, test: Test, frame: Frame | null, verdict: Verdict | undefined, w: number, h: number): void;
}

export type Colors = Record<
  "bg" | "grid" | "shelf" | "shelfEdge" | "read" | "reading" | "robot" | "robotInk" | "goal" | "trail" | "crash" | "wet" | "charger" | "ink" | "muted" | "node" | "panel",
  string
>;

export function readColors(el: HTMLElement): Colors {
  const cs = getComputedStyle(el);
  const v = (name: string) => cs.getPropertyValue("--" + name).trim();
  return {
    bg: v("floor-bg"), grid: v("floor-grid"), shelf: v("floor-shelf"), shelfEdge: v("floor-shelf-edge"), read: v("floor-read"),
    reading: v("floor-reading"), robot: v("floor-robot"), robotInk: v("floor-robot-ink"), goal: v("floor-goal"), trail: v("floor-trail"),
    crash: v("floor-crash"), wet: v("floor-wet"), charger: v("floor-charger"), ink: v("ink"), muted: v("muted"), node: v("floor-node"), panel: v("panel")
  };
}

export const swatch = (cls: string, label: string) => `<span><i class="sw ${cls}"></i>${label}</span>`;

/** Hosts one view on a canvas, resizing with its container and redrawing on theme changes. */
export class Stage {
  private readonly ctx: CanvasRenderingContext2D;
  private view: View | null = null;
  private test: Test | null = null;
  private frame: Frame | null = null;
  private verdict: Verdict | undefined;
  private w = 0;
  private h = 0;
  private readonly canvas: HTMLCanvasElement;
  private readonly wrap: HTMLElement;

  constructor(canvas: HTMLCanvasElement, wrap: HTMLElement) {
    this.canvas = canvas;
    this.wrap = wrap;
    this.ctx = canvas.getContext("2d")!;
    new ResizeObserver(() => this.resize()).observe(wrap);
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => this.draw());
  }

  show(view: View, test: Test, frame: Frame | null, verdict?: Verdict): void {
    const changed = view !== this.view || test !== this.test;
    this.view = view; this.test = test; this.frame = frame; this.verdict = verdict;
    if (changed) this.resize(); else this.draw();
  }

  private resize(): void {
    if (!this.view || !this.test) return;
    const [w, h] = this.view.size(this.test, Math.max(240, this.wrap.clientWidth - 24));
    const dpr = devicePixelRatio || 1;
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  draw(): void {
    if (!this.view || !this.test) return;
    this.ctx.clearRect(0, 0, this.w, this.h);
    this.view.draw(this.ctx, this.test, this.frame, this.verdict, this.w, this.h);
  }
}
