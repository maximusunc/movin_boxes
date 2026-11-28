// Views for "answer" puzzles, each drawing the first read-tracked argument:
//   array: one box per item, with its index (and the returned index/indices marked)
//   intervals: one bar per [start, end) on a time axis
//   tree: a binary tree of crates, laid out by depth
//   network: an undirected graph of nodes 0..n-1 on a circle, one line per edge
import type { AnswerInput, Frame, Test, Verdict } from "@movin/engine";
import { readColors, swatch, type Colors, type View } from "./base.ts";

const tracked = (t: AnswerInput) => t.args.findIndex(a => !("value" in a));
const listOf = (t: AnswerInput) => (t.args[tracked(t)] as { list: unknown[] }).list;
const show = (v: unknown): string => (Array.isArray(v) ? "(" + v.map(show).join(", ") + ")" : v === null ? "None" : typeof v === "string" ? JSON.stringify(v) : String(v));

/** Read tint, "reading now" outline and the read count, shared by every box-like mark. */
function marks(ctx: CanvasRenderingContext2D, k: Colors, x: number, y: number, w: number, h: number, n: number, now: boolean, answer: boolean): void {
  if (n) {
    ctx.globalAlpha = Math.min(0.85, 0.28 + 0.13 * (n - 1));
    ctx.fillStyle = k.read; ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (now || answer) {
    ctx.strokeStyle = now ? k.reading : k.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 3); ctx.stroke();
  }
}

/* ---------- array ---------- */
const GAP = 6, BOX_H = 44, IDX_H = 16;
function boxWidth(items: unknown[]): number {
  const longest = Math.max(1, ...items.map(v => show(v).length));
  return Math.max(40, Math.min(160, longest * 9 + 18));
}
export const ArrayView: View = {
  legend: () => [swatch("read", "Read"), swatch("reading", "Reading now"), swatch("loaded", "Your answer")].join(""),
  size(test, width) {
    const items = listOf(test.input as AnswerInput), bw = boxWidth(items);
    const perRow = Math.max(1, Math.floor((width + GAP) / (bw + GAP))), rows = Math.max(1, Math.ceil(items.length / perRow));
    return [Math.max(240, Math.min(items.length, perRow) * (bw + GAP) - GAP), rows * (BOX_H + IDX_H + GAP)];
  },
  draw(ctx, test, f: Frame | null, verdict: Verdict | undefined, w) {
    const t = test.input as AnswerInput, k = readColors(ctx.canvas), arg = tracked(t), items = listOf(t), bw = boxWidth(items);
    const perRow = Math.max(1, Math.floor((w + GAP) / (bw + GAP))), reads = f?.reads[arg];
    const marked = new Set(f?.phase === "done" ? verdict?.highlight ?? [] : []);
    items.forEach((v, i) => {
      const x = (i % perRow) * (bw + GAP), y = Math.floor(i / perRow) * (BOX_H + IDX_H + GAP), n = reads ? reads[i]! : 0;
      ctx.fillStyle = k.muted; ctx.font = `500 11px ${k.monoFont}`; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(String(i) + (n > 1 ? " ×" + n : ""), x + bw / 2, y);
      const by = y + IDX_H;
      ctx.fillStyle = k.raised; ctx.strokeStyle = k.lineControl; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x + 0.5, by + 0.5, bw - 1, BOX_H - 1, 3); ctx.fill(); ctx.stroke();
      marks(ctx, k, x, by, bw, BOX_H, n, f?.reading?.arg === arg && f.reading.i === i, marked.has(i));
      ctx.fillStyle = k.ink; ctx.font = `700 15px ${k.monoFont}`; ctx.textBaseline = "middle";
      ctx.fillText(show(v), x + bw / 2, by + BOX_H / 2 + 1, bw - 8);
    });
  }
};

/* ---------- intervals ---------- */
const LANE = 26, AXIS = 26;
export const IntervalsView: View = {
  legend: () => [swatch("read", "Read"), swatch("reading", "Reading now")].join(""),
  size(test, width) { return [Math.max(260, Math.min(width, 760)), AXIS + listOf(test.input as AnswerInput).length * LANE + 6]; },
  draw(ctx, test, f: Frame | null, _v, w) {
    const t = test.input as AnswerInput, k = readColors(ctx.canvas), arg = tracked(t), items = listOf(t) as number[][], reads = f?.reads[arg];
    const lo = Math.min(0, ...items.map(p => p[0]!)), hi = Math.max(1, ...items.map(p => p[1]!));
    const L = 36, R = 10, X = (v: number) => L + ((v - lo) / (hi - lo || 1)) * (w - L - R);
    // axis
    ctx.strokeStyle = k.lineControl; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, AXIS - 6); ctx.lineTo(w - R, AXIS - 6); ctx.stroke();
    const step = Math.max(1, Math.ceil((hi - lo) / 10));
    ctx.fillStyle = k.muted; ctx.font = `500 11px ${k.monoFont}`; ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let v = lo; v <= hi; v += step) { ctx.fillText(String(v), X(v), 2); ctx.fillRect(X(v) - 0.5, AXIS - 9, 1, 6); }
    items.forEach(([a, b], i) => {
      const y = AXIS + i * LANE, n = reads ? reads[i]! : 0, x1 = X(a!), x2 = Math.max(X(b!), x1 + 4);
      ctx.fillStyle = k.muted; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(String(i), L - 8, y + LANE / 2);
      ctx.fillStyle = k.raised; ctx.strokeStyle = k.lineControl;
      ctx.beginPath(); ctx.roundRect(x1, y + 4, x2 - x1, LANE - 8, 3); ctx.fill(); ctx.stroke();
      marks(ctx, k, x1, y + 4, x2 - x1, LANE - 8, n, f?.reading?.arg === arg && f.reading.i === i, false);
    });
  }
};

/* ---------- tree ---------- */
interface TreeLayout { x: number[]; y: number[]; edges: Array<[number, number]>; vals: unknown[]; w: number; h: number; s: number }
function treeLayout(values: unknown[], width: number): TreeLayout {
  // Rebuild the shape exactly as the harness does: node i is the i-th non-null value.
  const ids: Array<number | null> = []; let next = 0;
  for (const v of values) ids.push(v === null ? null : next++);
  const kids: Array<[number | null, number | null]> = Array.from({ length: next }, () => [null, null]);
  let c = 1;
  for (const id of ids) {
    if (id === null) continue;
    kids[id] = [ids[c] ?? null, ids[c + 1] ?? null]; c += 2;
  }
  // x = in-order position, y = depth.
  const vals = values.filter(v => v !== null), depth: number[] = [], inorder: number[] = [];
  let pos = 0;
  const walk = (n: number | null, d: number) => { if (n === null) return; walk(kids[n]![0], d + 1); depth[n] = d; inorder[n] = pos++; walk(kids[n]![1], d + 1); };
  walk(next ? 0 : null, 0);
  const levels = Math.max(1, ...depth.map(d => d + 1));
  const s = Math.max(22, Math.min(40, Math.floor(width / Math.max(1, next) - 6)));
  const gapX = Math.max(s + 6, Math.min(70, (width - s) / Math.max(1, next - 1)));
  const w = Math.max(260, (next - 1) * gapX + s + 8), h = levels * (s + 30) + 10;
  const x = inorder.map(p => 4 + s / 2 + p * gapX), y = depth.map(d => 8 + s / 2 + d * (s + 30));
  const edges: Array<[number, number]> = [];
  kids.forEach(([l, r], p) => { if (l !== null) edges.push([p, l]); if (r !== null) edges.push([p, r]); });
  return { x, y, edges, vals, w, h, s };
}
export const TreeView: View = {
  legend: () => [swatch("read", "Node read"), swatch("reading", "Reading now"), swatch("job", "Node")].join(""),
  size(test, width) {
    const t = test.input as AnswerInput, L = treeLayout((t.args[tracked(t)] as { tree: unknown[] }).tree, Math.min(width, 900));
    return [L.w, Math.max(80, L.h)];
  },
  draw(ctx, test, f: Frame | null, _v, w) {
    const t = test.input as AnswerInput, k = readColors(ctx.canvas), arg = tracked(t);
    const L = treeLayout((t.args[arg] as { tree: unknown[] }).tree, w), reads = f?.reads[arg], s = L.s;
    if (!L.vals.length) { ctx.fillStyle = k.muted; ctx.font = `500 13px ${k.monoFont}`; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText("Empty tree (root is None)", 4, 8); return; }
    ctx.strokeStyle = k.lineControl; ctx.lineWidth = 1.5;
    for (const [a, b] of L.edges) { ctx.beginPath(); ctx.moveTo(L.x[a]!, L.y[a]! + s / 2); ctx.lineTo(L.x[b]!, L.y[b]! - s / 2); ctx.stroke(); }
    L.vals.forEach((v, i) => {
      const x = L.x[i]! - s / 2, y = L.y[i]! - s / 2, n = reads ? reads[i]! : 0;
      ctx.fillStyle = k.raised; ctx.strokeStyle = k.lineControl; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(x, y, s, s, 3); ctx.fill(); ctx.stroke();
      marks(ctx, k, x, y, s, s, n, f?.reading?.arg === arg && f.reading.i === i, false);
      ctx.fillStyle = k.ink; ctx.font = `700 ${Math.round(s * 0.42)}px ${k.monoFont}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(show(v), L.x[i]!, L.y[i]! + 1, s - 4);
      if (n > 1) { ctx.fillStyle = k.muted; ctx.font = `500 10px ${k.monoFont}`; ctx.fillText("×" + n, L.x[i]!, y + s + 8); }
    });
  }
};

/* ---------- network ---------- */
export const NetworkView: View = {
  legend: () => [swatch("read", "Connection read"), swatch("reading", "Reading now"), swatch("job", "Station")].join(""),
  size(_test, width) { const d = Math.max(240, Math.min(width, 460)); return [d, d]; },
  draw(ctx, test, f: Frame | null, _v, w) {
    const t = test.input as AnswerInput, k = readColors(ctx.canvas), arg = tracked(t), edges = listOf(t) as number[][], reads = f?.reads[arg];
    const given = t.args.find(a => "value" in a && Number.isInteger(a.value)) as { value: number } | undefined;
    const n = Math.max(given?.value ?? 0, ...edges.flat().map(v => v + 1), 1);
    const r = Math.max(10, Math.min(18, w / (n * 1.4))), R = w / 2 - r - 4;
    const px = (i: number) => w / 2 + R * Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / n), py = (i: number) => w / 2 + R * Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / n);
    edges.forEach(([a, b], i) => {
      const m = reads ? reads[i]! : 0, now = f?.reading?.arg === arg && f.reading.i === i;
      ctx.strokeStyle = now ? k.reading : m ? k.read : k.lineControl; ctx.lineWidth = now ? 4 : m ? Math.min(6, 2 + m) : 1.5;
      ctx.beginPath(); ctx.moveTo(px(a!), py(a!)); ctx.lineTo(px(b!), py(b!)); ctx.stroke();
    });
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = k.raised; ctx.strokeStyle = k.lineControl; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(px(i) - r, py(i) - r, 2 * r, 2 * r, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = k.ink; ctx.font = `700 ${Math.round(r * 0.9)}px ${k.monoFont}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(i), px(i), py(i) + 1);
    }
  }
};
