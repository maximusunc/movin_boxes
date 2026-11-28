// Graph view for job dependencies: jobs as nodes in layers (each job to the right of everything
// it depends on), dependencies as arrows. Reading deps[i] lights up arrow i. The final frame
// numbers each job by its place in the returned order.
import type { Frame, OrderInput, Test, Verdict } from "@movin/engine";
import { readColors, swatch, type View } from "./base.ts";

interface Layout { x: number[]; y: number[]; r: number; w: number; h: number }
const cache = new WeakMap<OrderInput, Map<number, Layout>>();

function layout(t: OrderInput, width: number): Layout {
  const hit = cache.get(t)?.get(width);
  if (hit) return hit;
  // Layer = length of the longest dependency chain ending at the job. Jobs stuck in a loop go last.
  const n = t.jobs, indeg = new Array<number>(n).fill(0), next: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of t.deps) { next[a]!.push(b); indeg[b]!++; }
  const layer = new Array<number>(n).fill(-1), queue = indeg.flatMap((d, j) => (d === 0 ? [j] : []));
  queue.forEach(j => { layer[j] = 0; });
  for (let h = 0; h < queue.length; h++) {
    const j = queue[h]!;
    for (const k of next[j]!) { layer[k] = Math.max(layer[k]!, layer[j]! + 1); if (--indeg[k]! === 0) queue.push(k); }
  }
  const maxLayer = Math.max(0, ...layer);
  for (let j = 0; j < n; j++) if (indeg[j]! > 0) layer[j] = maxLayer + 1;
  const layers = Math.max(...layer, 0) + 1, cols: number[][] = Array.from({ length: layers }, () => []);
  for (let j = 0; j < n; j++) cols[layer[j]!]!.push(j);
  const tallest = Math.max(1, ...cols.map(c => c.length));
  const r = Math.max(11, Math.min(20, Math.floor(width / layers / 4)));
  const gapX = layers > 1 ? (width - 4 * r) / (layers - 1) : 0, gapY = Math.max(3 * r, 46);
  const h = Math.max(160, tallest * gapY + 2 * r);
  const out: Layout = { x: [], y: [], r, w: width, h };
  cols.forEach((col, li) => col.forEach((j, k) => {
    out.x[j] = layers > 1 ? 2 * r + li * gapX : width / 2;
    out.y[j] = h / 2 + (k - (col.length - 1) / 2) * gapY;
  }));
  if (!cache.has(t)) cache.set(t, new Map());
  cache.get(t)!.set(width, out);
  return out;
}

function arrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, r: number): void {
  const a = Math.atan2(y2 - y1, x2 - x1), sx = x1 + Math.cos(a) * r, sy = y1 + Math.sin(a) * r;
  const ex = x2 - Math.cos(a) * (r + 2), ey = y2 - Math.sin(a) * (r + 2), hl = 9;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - hl * Math.cos(a - 0.45), ey - hl * Math.sin(a - 0.45));
  ctx.lineTo(ex - hl * Math.cos(a + 0.45), ey - hl * Math.sin(a + 0.45));
  ctx.closePath(); ctx.fill();
}

export const GraphView: View = {
  legend: () => [swatch("read", "Dependency read"), swatch("reading", "Reading now"), swatch("node", "Job")].join(""),
  size(test, width) {
    const L = layout(test.input as OrderInput, Math.min(width, 760));
    return [L.w, L.h];
  },
  draw(ctx, test, f: Frame | null, verdict: Verdict | undefined, w) {
    const t = test.input as OrderInput, k = readColors(ctx.canvas), L = layout(t, w), reads = f?.reads[1];
    const order = f?.phase === "done" ? verdict?.order : undefined;
    const pos = new Map<number, number>();
    order?.forEach((j, i) => { if (!pos.has(j)) pos.set(j, i); });
    t.deps.forEach(([a, b], i) => {
      const n = reads ? reads[i]! : 0, now = f?.reading?.arg === 1 && f.reading.i === i;
      const broken = order && pos.has(a) && pos.has(b) && pos.get(a)! > pos.get(b)!;
      ctx.strokeStyle = ctx.fillStyle = now ? k.reading : broken ? k.crash : n ? k.read : k.grid;
      ctx.globalAlpha = now || broken ? 1 : n ? Math.min(1, 0.45 + 0.2 * n) : 1;
      ctx.lineWidth = now ? 4 : n ? Math.min(6, 1.5 + n) : 1.5;
      arrow(ctx, L.x[a]!, L.y[a]!, L.x[b]!, L.y[b]!, L.r);
      ctx.globalAlpha = 1;
    });
    for (let j = 0; j < t.jobs; j++) {
      const x = L.x[j]!, y = L.y[j]!, placed = pos.get(j);
      ctx.fillStyle = verdict?.pass && order ? k.goal : k.node;
      ctx.beginPath(); ctx.arc(x, y, L.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = k.robotInk; ctx.font = `700 ${Math.round(L.r * 0.9)}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(j), x, y + 1);
      if (placed !== undefined) {
        const bx = x + L.r * 0.8, by = y - L.r * 0.8;
        ctx.fillStyle = k.robot; ctx.beginPath(); ctx.arc(bx, by, L.r * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = k.robotInk; ctx.font = `700 ${Math.round(L.r * 0.6)}px system-ui, sans-serif`;
        ctx.fillText(String(placed + 1), bx, by + 1);
      }
    }
  }
};
