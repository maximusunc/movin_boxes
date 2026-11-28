// Cart view for packing: one card per item (weight and value), tinted by how often it was read.
// The final frame outlines the items you loaded and fills the cart's capacity bar.
import type { CartInput, Frame, Test, Verdict } from "@movin/engine";
import { readColors, swatch, type View } from "./base.ts";

const CARD_W = 96, CARD_H = 62, GAP = 10, BAR = 46;
const columns = (width: number) => Math.max(1, Math.floor((width + GAP) / (CARD_W + GAP)));

export const CartView: View = {
  legend: () => [swatch("read", "Item read"), swatch("reading", "Reading now"), swatch("loaded", "Loaded")].join(""),
  size(test, width) {
    const t = test.input as CartInput, cols = Math.min(columns(width), Math.max(1, t.items.length));
    const rows = Math.ceil(t.items.length / cols);
    return [Math.max(cols * (CARD_W + GAP) - GAP, 240), BAR + rows * (CARD_H + GAP)];
  },
  draw(ctx, test, f: Frame | null, verdict: Verdict | undefined, w) {
    const t = test.input as CartInput, k = readColors(ctx.canvas), reads = f?.reads[0];
    const cols = Math.min(columns(w), Math.max(1, t.items.length));
    const chosen = new Set(f?.phase === "done" ? verdict?.chosen ?? [] : []);
    const weight = [...chosen].reduce((a, i) => a + (t.items[i]?.[0] ?? 0), 0);
    const value = [...chosen].reduce((a, i) => a + (t.items[i]?.[1] ?? 0), 0);

    // Capacity bar.
    const bw = w, frac = Math.min(1, t.capacity ? weight / t.capacity : 0);
    ctx.fillStyle = k.bg; ctx.beginPath(); ctx.roundRect(0, 8, bw, 18, 6); ctx.fill();
    ctx.fillStyle = weight > t.capacity ? k.crash : k.goal; ctx.beginPath(); ctx.roundRect(0, 8, Math.max(0, bw * frac), 18, 6); ctx.fill();
    ctx.fillStyle = k.ink; ctx.font = "600 12px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(chosen.size ? `Cart: weight ${weight} of ${t.capacity}, value ${value}` : `Cart holds weight ${t.capacity}`, 0, 30);

    t.items.forEach(([wt, val], i) => {
      const x = (i % cols) * (CARD_W + GAP), y = BAR + Math.floor(i / cols) * (CARD_H + GAP), n = reads ? reads[i]! : 0;
      ctx.fillStyle = k.bg; ctx.beginPath(); ctx.roundRect(x, y, CARD_W, CARD_H, 8); ctx.fill();
      if (n) { ctx.globalAlpha = Math.min(0.85, 0.25 + 0.1 * n); ctx.fillStyle = k.read; ctx.beginPath(); ctx.roundRect(x, y, CARD_W, CARD_H, 8); ctx.fill(); ctx.globalAlpha = 1; }
      const now = f?.reading?.arg === 0 && f.reading.i === i;
      if (now || chosen.has(i)) {
        ctx.strokeStyle = now ? k.reading : k.robot; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, CARD_W - 3, CARD_H - 3, 7); ctx.stroke();
      }
      ctx.fillStyle = k.muted; ctx.font = "600 11px system-ui, sans-serif"; ctx.fillText("item " + i, x + 8, y + 6);
      if (n > 1) { ctx.textAlign = "right"; ctx.fillText("×" + n, x + CARD_W - 8, y + 6); ctx.textAlign = "left"; }
      ctx.fillStyle = k.ink; ctx.font = "600 14px system-ui, sans-serif";
      ctx.fillText("weight " + wt, x + 8, y + 22);
      ctx.fillText("value " + val, x + 8, y + 40);
    });
  }
};
