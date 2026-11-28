// Cart view for packing: one pallet per item (weight and value), tinted by how often it was
// read. The final frame frames the loaded items in ink with a check and fills the capacity bar.
import type { CartInput, Frame, Test, Verdict } from "@movin/engine";
import { readColors, swatch, type View } from "./base.ts";

const CARD_W = 96, CARD_H = 72, GAP = 10, BAR = 50;
const columns = (width: number) => Math.max(1, Math.floor((width + GAP) / (CARD_W + GAP)));

export const CartView: View = {
  legend: () => [swatch("read", "Item read"), swatch("reading", "Reading now"), swatch("loaded", "Loaded")].join(""),
  size(test, width) {
    const t = test.input as CartInput, cols = Math.min(columns(width), Math.max(1, t.items.length));
    const rows = Math.ceil(t.items.length / cols);
    return [Math.max(cols * (CARD_W + GAP) - GAP, 260), BAR + rows * (CARD_H + GAP)];
  },
  draw(ctx, test, f: Frame | null, verdict: Verdict | undefined, w) {
    const t = test.input as CartInput, k = readColors(ctx.canvas), reads = f?.reads[0];
    const cols = Math.min(columns(w), Math.max(1, t.items.length));
    const chosen = new Set(f?.phase === "done" ? verdict?.chosen ?? [] : []);
    const weight = [...chosen].reduce((a, i) => a + (t.items[i]?.[0] ?? 0), 0);
    const value = [...chosen].reduce((a, i) => a + (t.items[i]?.[1] ?? 0), 0);

    // Capacity bar.
    ctx.fillStyle = k.ink; ctx.font = `700 14px ${k.displayFont}`; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText((chosen.size ? `CART: WEIGHT ${weight} OF ${t.capacity} · VALUE ${value}` : `CART HOLDS WEIGHT ${t.capacity}`), 0, 0);
    const frac = Math.min(1, t.capacity ? weight / t.capacity : 0);
    ctx.fillStyle = k.floor; ctx.fillRect(0, 22, w, 12);
    ctx.fillStyle = weight > t.capacity ? k.crash : k.ink; ctx.fillRect(0, 22, w * frac, 12);
    ctx.strokeStyle = k.lineControl; ctx.lineWidth = 1; ctx.strokeRect(0.5, 22.5, w - 1, 11);

    t.items.forEach(([wt, val], i) => {
      const x = (i % cols) * (CARD_W + GAP), y = BAR + Math.floor(i / cols) * (CARD_H + GAP), n = reads ? reads[i]! : 0;
      ctx.fillStyle = k.raised; ctx.beginPath(); ctx.roundRect(x, y, CARD_W, CARD_H, 3); ctx.fill();
      if (n) { ctx.globalAlpha = Math.min(0.85, 0.22 + 0.12 * (n - 1)); ctx.fillStyle = k.read; ctx.beginPath(); ctx.roundRect(x, y, CARD_W, CARD_H, 3); ctx.fill(); ctx.globalAlpha = 1; }
      const now = f?.reading?.arg === 0 && f.reading.i === i, on = chosen.has(i);
      ctx.strokeStyle = now ? k.reading : on ? k.ink : k.lineControl; ctx.lineWidth = now || on ? 3 : 1;
      ctx.beginPath(); ctx.roundRect(x + (now || on ? 1.5 : 0.5), y + (now || on ? 1.5 : 0.5), CARD_W - (now || on ? 3 : 1), CARD_H - (now || on ? 3 : 1), 3); ctx.stroke();
      ctx.fillStyle = k.muted; ctx.font = `500 11px ${k.monoFont}`; ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText("ITEM " + i + (n > 1 ? "  ×" + n : ""), x + 8, y + 7);
      ctx.fillStyle = k.ink; ctx.font = `700 17px ${k.displayFont}`;
      ctx.fillText("WEIGHT " + wt, x + 8, y + 23);
      ctx.fillText("VALUE " + val, x + 8, y + 41);
      // Pallet slats.
      ctx.fillStyle = k.shelfEdge; ctx.fillRect(x + 4, y + CARD_H - 9, CARD_W - 8, 5);
      if (on) {
        ctx.fillStyle = k.ink; ctx.beginPath(); ctx.roundRect(x + CARD_W - 24, y + 6, 18, 18, 2); ctx.fill();
        ctx.strokeStyle = k.bg; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(x + CARD_W - 20, y + 15); ctx.lineTo(x + CARD_W - 16, y + 19); ctx.lineTo(x + CARD_W - 10, y + 11); ctx.stroke();
      }
    });
  }
};
