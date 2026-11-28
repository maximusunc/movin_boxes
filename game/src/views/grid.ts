// Grid view for the floor puzzles: route (robot drives the returned route), weighted route
// (wet floor and cost digits), and charger distances (the returned numbers on every cell).
import type { Cell, Frame, GridInput, Test, Verdict } from "@movin/engine";
import { readColors, swatch, type Colors, type View } from "./base.ts";

const cellSize = (t: GridInput, width: number) => {
  const rows = t.grid.length, cols = t.grid[0]!.length;
  return Math.max(14, Math.min(48, Math.floor(width / cols), Math.floor(Math.max(240, innerHeight * 0.42) / rows)));
};

function drawShelf(ctx: CanvasRenderingContext2D, k: Colors, x: number, y: number, s: number): void {
  ctx.fillStyle = k.shelf;
  ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
  ctx.strokeStyle = k.shelfEdge; ctx.lineWidth = 1;
  ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
  ctx.beginPath(); ctx.moveTo(x + 4, y + s / 2); ctx.lineTo(x + s - 4, y + s / 2); ctx.stroke();
}

function drawBolt(ctx: CanvasRenderingContext2D, k: Colors, cx: number, cy: number, s: number): void {
  ctx.fillStyle = k.charger;
  ctx.beginPath(); ctx.roundRect(cx - s * 0.36, cy - s * 0.36, s * 0.72, s * 0.72, s * 0.12); ctx.fill();
  const b = s * 0.22;
  ctx.fillStyle = k.robotInk;
  ctx.beginPath();
  ctx.moveTo(cx + b * 0.2, cy - b * 1.2); ctx.lineTo(cx - b * 0.7, cy + b * 0.15); ctx.lineTo(cx - b * 0.05, cy + b * 0.15);
  ctx.lineTo(cx - b * 0.25, cy + b * 1.2); ctx.lineTo(cx + b * 0.7, cy - b * 0.2); ctx.lineTo(cx + b * 0.05, cy - b * 0.2);
  ctx.closePath(); ctx.fill();
}

function drawRobot(ctx: CanvasRenderingContext2D, k: Colors, [r, c]: Cell, s: number): void {
  const x = c * s + s / 2, y = r * s + s / 2, b = s * 0.36;
  ctx.fillStyle = k.robot;
  ctx.beginPath(); ctx.roundRect(x - b, y - b, b * 2, b * 2, b * 0.45); ctx.fill();
  ctx.fillStyle = k.robotInk;
  for (const ex of [-0.38, 0.38]) { ctx.beginPath(); ctx.arc(x + ex * b, y - 0.15 * b, b * 0.16, 0, Math.PI * 2); ctx.fill(); }
}

export const GridView: View = {
  legend(test) {
    const t = test.input as GridInput;
    const items = [swatch("read", "Read"), swatch("reading", "Reading now"), swatch("shelf", "Shelf")];
    if (t.kind === "weighted_route") items.push(swatch("wet", "Wet floor (cost 5)"));
    if (t.kind === "grid_distances") items.push(swatch("charger", "Charger"));
    return items.join("");
  },
  size(test, width) {
    const t = test.input as GridInput, s = cellSize(t, width);
    return [t.grid[0]!.length * s, t.grid.length * s];
  },
  draw(ctx, test, f: Frame | null, verdict: Verdict | undefined, w) {
    const t = test.input as GridInput, k = readColors(ctx.canvas);
    const rows = t.grid.length, cols = t.grid[0]!.length, s = w / cols;
    const weighted = t.kind === "weighted_route";
    const shelf = (v: number) => (weighted ? v < 0 : v === 1);
    const reads = f?.reads[0];
    const center = (r: number, c: number): [number, number] => [c * s + s / 2, r * s + s / 2];

    ctx.fillStyle = k.bg; ctx.fillRect(0, 0, cols * s, rows * s);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * s, y = r * s, v = t.grid[r]![c]!, n = reads ? reads[r * cols + c]! : 0;
      if (shelf(v)) {
        drawShelf(ctx, k, x, y, s);
        // A read shelf keeps its look and gets a blue frame, so the floor plan stays readable.
        if (n > 0) { ctx.strokeStyle = k.read; ctx.lineWidth = Math.max(2, s * 0.08); ctx.strokeRect(x + 2, y + 2, s - 4, s - 4); }
      } else if (n > 0) {
        ctx.globalAlpha = Math.min(0.85, 0.28 + 0.14 * (n - 1));
        ctx.fillStyle = k.read; ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
        ctx.globalAlpha = 1;
      }
      // Wet floor and other costs are drawn over the read tint so they stay visible.
      if (weighted && v > 1) {
        ctx.strokeStyle = k.wet; ctx.lineWidth = Math.max(1.5, s * 0.05);
        for (const fy of [0.38, 0.62]) {
          ctx.beginPath();
          for (let i = 0; i <= 8; i++) {
            const px = x + s * (0.15 + 0.7 * i / 8), py = y + s * fy + Math.sin(i / 8 * Math.PI * 2) * s * 0.05;
            if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
          }
          ctx.stroke();
        }
        if (s >= 22) {
          ctx.fillStyle = k.ink; ctx.font = `600 ${Math.round(s * 0.24)}px system-ui, sans-serif`;
          ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(String(v), x + 3, y + s - 2);
        }
      }
      if (n > 1 && s >= 26) {
        ctx.fillStyle = k.robotInk; ctx.font = `600 ${Math.round(s * 0.26)}px system-ui, sans-serif`;
        ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.fillText("×" + n, x + s - 4, y + 3);
      }
      ctx.strokeStyle = k.grid; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }

    if (t.kind === "grid_distances") for (const [r, c] of t.chargers) drawBolt(ctx, k, ...center(r, c), s);
    else {
      const [gx, gy] = center(t.goal[0], t.goal[1]);
      ctx.strokeStyle = k.goal; ctx.lineWidth = Math.max(2, s * 0.08);
      ctx.beginPath(); ctx.arc(gx, gy, s * 0.3, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(gx, gy, s * 0.1, 0, Math.PI * 2); ctx.fillStyle = k.goal; ctx.fill();
    }

    if (f?.reading && f.reading.arg === 0) {
      const { i: r, j: c } = f.reading;
      ctx.strokeStyle = k.reading; ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.strokeRect(c * s + 2, r * s + 2, s - 4, s - 4);
    }

    // The answer, on the final frame: distances written on each cell.
    if (f?.phase === "done" && verdict?.labels) {
      ctx.font = `700 ${Math.round(s * 0.36)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      verdict.labels.forEach((row, r) => row.forEach((v, c) => {
        if (v < 0 || shelf(t.grid[r]![c]!) || (t.kind === "grid_distances" && v === 0 && t.chargers.some(([a, b]) => a === r && b === c))) return;
        ctx.fillStyle = k.ink; ctx.fillText(String(v), ...center(r, c));
      }));
    }
    if (f?.phase === "done" && verdict?.badCell) {
      const [r, c] = verdict.badCell;
      ctx.strokeStyle = k.crash; ctx.lineWidth = Math.max(3, s * 0.1);
      ctx.strokeRect(c * s + 2, r * s + 2, s - 4, s - 4);
    }

    if (f?.trail && f.trail.length > 1) {
      ctx.strokeStyle = k.trail; ctx.lineWidth = Math.max(3, s * 0.14); ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      f.trail.forEach(([r, c], i) => { const [x, y] = center(r, c); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke();
    }
    if (f?.crash) {
      const [cx, cy] = center(f.crash[0], f.crash[1]), d = s * 0.28;
      ctx.strokeStyle = k.crash; ctx.lineWidth = Math.max(3, s * 0.12); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d); ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d); ctx.stroke();
    }
    if (t.kind !== "grid_distances") drawRobot(ctx, k, f?.robot ?? t.start, s);
  }
};
