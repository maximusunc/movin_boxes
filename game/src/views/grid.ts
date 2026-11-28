// Draws the warehouse floor for one animation frame. Reads only from the Frame the engine's
// timeline produced; it never looks at the player's code or the run log directly.
import type { Frame, GridTest } from "@movin/engine";

type Colors = Record<"floor" | "grid" | "shelf" | "shelfEdge" | "read" | "reading" | "robot" | "robotInk" | "goal" | "trail" | "crash", string>;

function readColors(el: HTMLElement): Colors {
  const cs = getComputedStyle(el);
  const v = (name: string) => cs.getPropertyValue("--floor-" + name).trim();
  return {
    floor: v("bg"), grid: v("grid"), shelf: v("shelf"), shelfEdge: v("shelf-edge"), read: v("read"),
    reading: v("reading"), robot: v("robot"), robotInk: v("robot-ink"), goal: v("goal"), trail: v("trail"), crash: v("crash")
  };
}

export class FloorView {
  private ctx: CanvasRenderingContext2D;
  private cell = 40;
  private test: GridTest | null = null;
  private frame: Frame | null = null;

  private readonly canvas: HTMLCanvasElement;
  private readonly wrap: HTMLElement;

  constructor(canvas: HTMLCanvasElement, wrap: HTMLElement) {
    this.canvas = canvas;
    this.wrap = wrap;
    this.ctx = canvas.getContext("2d")!;
    new ResizeObserver(() => this.resize()).observe(wrap);
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => this.draw());
  }

  show(test: GridTest, frame: Frame | null): void {
    const resized = test !== this.test;
    this.test = test;
    this.frame = frame;
    if (resized) this.resize(); else this.draw();
  }

  private resize(): void {
    if (!this.test) return;
    const rows = this.test.grid.length, cols = this.test.grid[0]!.length;
    const w = Math.max(200, this.wrap.clientWidth);
    this.cell = Math.max(14, Math.min(48, Math.floor(w / cols), Math.floor(Math.max(240, innerHeight * 0.42) / rows)));
    const dpr = devicePixelRatio || 1;
    this.canvas.width = cols * this.cell * dpr;
    this.canvas.height = rows * this.cell * dpr;
    this.canvas.style.width = cols * this.cell + "px";
    this.canvas.style.height = rows * this.cell + "px";
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  draw(): void {
    const t = this.test;
    if (!t) return;
    const { ctx, cell: s } = this, f = this.frame, k = readColors(this.canvas);
    const rows = t.grid.length, cols = t.grid[0]!.length;
    const center = (r: number, c: number): [number, number] => [c * s + s / 2, r * s + s / 2];

    ctx.fillStyle = k.floor;
    ctx.fillRect(0, 0, cols * s, rows * s);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * s, y = r * s, n = f ? f.reads[r * cols + c]! : 0;
      if (t.grid[r]![c] === 1) {
        ctx.fillStyle = k.shelf;
        ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.strokeStyle = k.shelfEdge;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
        ctx.beginPath();  // shelf boards
        ctx.moveTo(x + 4, y + s / 2); ctx.lineTo(x + s - 4, y + s / 2);
        ctx.stroke();
      }
      if (n > 0) {
        ctx.globalAlpha = Math.min(0.85, 0.28 + 0.14 * (n - 1));
        ctx.fillStyle = k.read;
        ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
        ctx.globalAlpha = 1;
        if (n > 1 && s >= 26) {
          ctx.fillStyle = k.robotInk;
          ctx.font = `600 ${Math.round(s * 0.26)}px system-ui, sans-serif`;
          ctx.textAlign = "right"; ctx.textBaseline = "top";
          ctx.fillText("×" + n, x + s - 4, y + 3);
        }
      }
      ctx.strokeStyle = k.grid;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }

    // Goal: a ring with a cross-hair.
    const [gx, gy] = center(t.goal[0], t.goal[1]);
    ctx.strokeStyle = k.goal; ctx.lineWidth = Math.max(2, s * 0.08);
    ctx.beginPath(); ctx.arc(gx, gy, s * 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(gx, gy, s * 0.1, 0, Math.PI * 2); ctx.fillStyle = k.goal; ctx.fill();

    // The cell being read right now.
    if (f?.reading) {
      const [r, c] = f.reading;
      ctx.strokeStyle = k.reading; ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.strokeRect(c * s + 2, r * s + 2, s - 4, s - 4);
    }

    // The route driven so far.
    const trail = f?.trail ?? [t.start];
    if (trail.length > 1) {
      ctx.strokeStyle = k.trail; ctx.lineWidth = Math.max(3, s * 0.14); ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      trail.forEach(([r, c], i) => { const [x, y] = center(r, c); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke();
    }

    // Crash: a red cross on the cell the robot tried to enter.
    if (f?.crash) {
      const [cx, cy] = center(f.crash[0], f.crash[1]), d = s * 0.28;
      ctx.strokeStyle = k.crash; ctx.lineWidth = Math.max(3, s * 0.12); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d); ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d); ctx.stroke();
    }

    // Robot: a rounded body with two eyes.
    const [rr, rc] = f?.robot ?? t.start;
    const [x, y] = center(rr, rc), b = s * 0.36;
    ctx.fillStyle = k.robot;
    ctx.beginPath(); ctx.roundRect(x - b, y - b, b * 2, b * 2, b * 0.45); ctx.fill();
    ctx.fillStyle = k.robotInk;
    for (const ex of [-0.38, 0.38]) { ctx.beginPath(); ctx.arc(x + ex * b, y - 0.15 * b, b * 0.16, 0, Math.PI * 2); ctx.fill(); }
  }
}
