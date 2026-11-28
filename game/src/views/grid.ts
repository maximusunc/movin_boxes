// Grid view for the floor puzzles: route (robot drives the returned route), weighted route
// (wet floor with costs), and charger distances (the returned numbers on every cell).
// Drawn in the Floor Tape order: floor, labels, shelves, costly floor, reads, chargers,
// reading now, the answer, goal, route, crash, robot.
import type { AnswerInput, Cell, Frame, GridInput, Test, Verdict } from "@movin/engine";
import { readColors, swatch, type Colors, type View } from "./base.ts";

const LABEL = 22;  // room for aisle letters and row numbers

/** A plain floor: an "answer" puzzle's grid (0 open, 1 shelf), with no robot or goal. */
interface PlainFloor { kind: "floor"; grid: number[][]; arg: number }
type Floor = GridInput | PlainFloor;
function floorOf(test: Test): Floor {
  if (test.input.kind !== "answer") return test.input as GridInput;
  const t = test.input as AnswerInput, arg = t.args.findIndex(a => "grid" in a);
  return { kind: "floor", grid: (t.args[arg] as { grid: number[][] }).grid, arg };
}
const HAZARD_MIN = 24;

function cellSize(t: Floor, width: number): number {
  const rows = t.grid.length, cols = t.grid[0]!.length;
  const w = width - LABEL, h = Math.max(240, innerHeight * 0.42) - LABEL;
  return Math.max(14, Math.min(48, Math.floor(w / cols), Math.floor(h / rows)));
}

function stripes(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, width: number, pitch: number): void {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = width;
  for (let d = -h; d < w + h; d += pitch) { ctx.beginPath(); ctx.moveTo(x + d, y + h); ctx.lineTo(x + d + h, y); ctx.stroke(); }
  ctx.restore();
}

function drawShelf(ctx: CanvasRenderingContext2D, k: Colors, x: number, y: number, s: number): void {
  const dense = s < HAZARD_MIN;
  // Inset 4px, so a read frame (drawn in the 3px margin) sits on the floor, clear of the stripes.
  const i = dense ? 3 : 4;
  ctx.fillStyle = k.shelf;
  ctx.fillRect(x + i, y + i, s - 2 * i, s - 2 * i);
  stripes(ctx, x + i, y + i, s - 2 * i, s - 2 * i, k.hazard, dense ? 2 : 4, dense ? 6 : 9);
  if (!dense) { ctx.fillStyle = k.shelf; ctx.fillRect(x + i + 4, y + i + 4, s - 2 * i - 8, s - 2 * i - 8); }
}

function drawBolt(ctx: CanvasRenderingContext2D, k: Colors, cx: number, cy: number, s: number): void {
  ctx.fillStyle = k.accent;
  ctx.beginPath(); ctx.roundRect(cx - s * 0.33, cy - s * 0.33, s * 0.66, s * 0.66, 3); ctx.fill();
  const b = s * 0.2;
  ctx.fillStyle = k.onAccent;
  ctx.beginPath();
  ctx.moveTo(cx + b * 0.2, cy - b * 1.2); ctx.lineTo(cx - b * 0.7, cy + b * 0.15); ctx.lineTo(cx - b * 0.05, cy + b * 0.15);
  ctx.lineTo(cx - b * 0.25, cy + b * 1.2); ctx.lineTo(cx + b * 0.7, cy - b * 0.2); ctx.lineTo(cx + b * 0.05, cy - b * 0.2);
  ctx.closePath(); ctx.fill();
}

/** The robot: a yellow body with an ink outline, a visor and two eyes. */
export function drawRobot(ctx: CanvasRenderingContext2D, k: Colors, x: number, y: number, s: number): void {
  const b = s * 0.36;
  ctx.fillStyle = k.robot; ctx.strokeStyle = k.onRobot; ctx.lineWidth = Math.max(1.5, s * 0.035);
  ctx.beginPath(); ctx.roundRect(x - b, y - b, b * 2, b * 2, b * 0.3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = k.onRobot;
  ctx.beginPath(); ctx.roundRect(x - b * 0.7, y - b * 0.45, b * 1.4, b * 0.7, b * 0.3); ctx.fill();
  ctx.fillStyle = k.robot;
  for (const ex of [-0.3, 0.3]) { ctx.beginPath(); ctx.arc(x + ex * b, y - b * 0.1, b * 0.17, 0, Math.PI * 2); ctx.fill(); }
}

export const GridView: View = {
  legend(test) {
    const t = floorOf(test);
    const items = [swatch("read", "Read"), swatch("reading", "Reading now"), swatch("shelf", "Shelf")];
    if (t.kind === "weighted_route") items.push(swatch("wet", "Wet floor (cost 5)"));
    if (t.kind === "grid_distances") items.push(swatch("charger", "Charger"));
    else if (t.kind !== "floor") items.push(swatch("route", "Route"));
    return items.join("");
  },
  size(test, width) {
    const t = floorOf(test), s = cellSize(t, width);
    return [LABEL + t.grid[0]!.length * s, LABEL + t.grid.length * s];
  },
  draw(ctx, test, f: Frame | null, verdict: Verdict | undefined, w) {
    const t = floorOf(test), k = readColors(ctx.canvas), arg = t.kind === "floor" ? t.arg : 0;
    const hasRobot = t.kind === "grid_route" || t.kind === "weighted_route";
    const rows = t.grid.length, cols = t.grid[0]!.length, s = (w - LABEL) / cols, O = LABEL;
    const weighted = t.kind === "weighted_route";
    const shelf = (v: number) => (weighted ? v < 0 : v === 1);
    const reads = f?.reads[arg];
    const cx = (c: number) => O + c * s + s / 2, cy = (r: number) => O + r * s + s / 2;

    // Aisle letters over the columns, row numbers beside the rows.
    ctx.fillStyle = k.muted; ctx.font = `500 ${s < 20 ? 9 : 11}px ${k.monoFont}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let c = 0; c < cols; c++) ctx.fillText(c < 26 ? String.fromCharCode(65 + c) : String(c), cx(c), O / 2);
    ctx.textAlign = "right";
    for (let r = 0; r < rows; r++) ctx.fillText(String(r + 1).padStart(2, "0"), O - 4, cy(r));

    ctx.fillStyle = k.floor; ctx.fillRect(O, O, cols * s, rows * s);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = O + c * s, y = O + r * s, v = t.grid[r]![c]!, n = reads ? reads[r * cols + c]! : 0;
      if (shelf(v)) {
        drawShelf(ctx, k, x, y, s);
        // A read shelf keeps its stripes and gets a frame, never a fill.
        if (n > 0) { ctx.strokeStyle = k.readOnShelf; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3); }
      } else {
        if (weighted && v > 1) stripes(ctx, x + 1, y + 1, s - 2, s - 2, k.wet, 1.5, 6);
        if (n > 0) {
          ctx.globalAlpha = Math.min(0.85, 0.32 + 0.14 * (n - 1));
          ctx.fillStyle = k.read; ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
          ctx.globalAlpha = 1;
        }
        if (weighted && v > 1 && s >= 22) {
          ctx.fillStyle = k.ink; ctx.font = `700 ${Math.round(s * 0.26)}px ${k.monoFont}`;
          ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(String(v), x + 4, y + s - 3);
        }
        if (n > 1 && s >= 26) {
          ctx.fillStyle = k.ink; ctx.font = `700 ${Math.round(s * 0.24)}px ${k.monoFont}`;
          ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.fillText("×" + n, x + s - 4, y + 3);
        }
      }
      ctx.strokeStyle = k.floorLine; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }

    if (t.kind === "grid_distances") for (const [r, c] of t.chargers) drawBolt(ctx, k, cx(c), cy(r), s);

    if (f?.reading && f.reading.arg === arg) {
      const { i: r, j: c } = f.reading;
      ctx.strokeStyle = k.reading; ctx.lineWidth = 3.5;
      ctx.strokeRect(O + c * s + 3, O + r * s + 3, s - 6, s - 6);
    }

    // The answer, on the final frame: distances written on each cell.
    if (f?.phase === "done" && verdict?.labels) {
      ctx.font = `700 ${Math.round(s * 0.38)}px ${k.monoFont}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = k.ink;
      verdict.labels.forEach((row, r) => row.forEach((v, c) => {
        if (v <= 0 || r >= rows || c >= cols || shelf(t.grid[r]![c]!)) return;
        ctx.fillText(String(v), cx(c), cy(r) + 1);
      }));
    }
    if (f?.phase === "done" && verdict?.badCell) {
      const [r, c] = verdict.badCell;
      ctx.strokeStyle = k.crash; ctx.lineWidth = 3;
      ctx.strokeRect(O + c * s + 2, O + r * s + 2, s - 4, s - 4);
    }

    if (hasRobot) {
      ctx.strokeStyle = k.goal; ctx.lineWidth = Math.max(2, s * 0.07);
      ctx.beginPath(); ctx.arc(cx(t.goal[1]), cy(t.goal[0]), s * 0.3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = k.goal; ctx.beginPath(); ctx.arc(cx(t.goal[1]), cy(t.goal[0]), s * 0.1, 0, Math.PI * 2); ctx.fill();
    }

    if (f?.trail && f.trail.length > 1) {
      ctx.strokeStyle = k.route; ctx.lineWidth = Math.max(3, s * 0.14); ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      f.trail.forEach(([r, c]: Cell, i: number) => { if (i) ctx.lineTo(cx(c), cy(r)); else ctx.moveTo(cx(c), cy(r)); });
      ctx.stroke();
    }
    // A crash always draws its X: route and crash are told apart partly by hue.
    if (f?.crash) {
      const X = cx(f.crash[1]), Y = cy(f.crash[0]), d = s * 0.28;
      ctx.strokeStyle = k.crash; ctx.lineWidth = Math.max(3, s * 0.12); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(X - d, Y - d); ctx.lineTo(X + d, Y + d); ctx.moveTo(X + d, Y - d); ctx.lineTo(X - d, Y + d); ctx.stroke();
    }
    if (hasRobot) {
      const [rr, rc] = f?.robot ?? t.start;
      drawRobot(ctx, k, cx(rc), cy(rr), s);
    }
  }
};
