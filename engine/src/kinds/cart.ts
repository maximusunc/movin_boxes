// cart: items are [weight, value]; choose items whose total weight fits the capacity and whose
// total value is as large as possible (0/1 knapsack). Return the chosen item indices.
import type { CartInput } from "../puzzle/types.ts";
import type { KindSpec } from "./types.ts";
import { isInt, pyRepr } from "./util.ts";

/** Best total value that fits, by dynamic programming over capacity. */
export function bestValue(input: CartInput): number {
  const best = new Array<number>(input.capacity + 1).fill(0);
  for (const [w, v] of input.items) for (let c = input.capacity; c >= w; c--) best[c] = Math.max(best[c]!, best[c - w]! + v);
  return best[input.capacity]!;
}

export const Cart: KindSpec<CartInput> = {
  kind: "cart",
  parse(raw, where, problems) {
    const d = raw.data ?? {};
    const items = d.items, capacity = d.capacity;
    if (!isInt(capacity) || capacity < 0) { problems.push(`${where}.data.capacity must be a whole number`); return null; }
    if (!Array.isArray(items) || !items.every(x => Array.isArray(x) && x.length === 2 && x.every(v => isInt(v) && v > 0))) {
      problems.push(`${where}.data.items must be a list of [weight, value] pairs of positive whole numbers`);
      return null;
    }
    return { kind: "cart", items: items as Array<[number, number]>, capacity };
  },
  args: i => [{ kind: "list", items: i.items }, { kind: "value", value: i.capacity }],
  shapes: i => [{ kind: "list", length: i.items.length }, null],
  judge(input, ret) {
    const fail = (code: string, title: string, text: string, extra = {}) => ({ pass: false, code, title, text, ...extra });
    if (!Array.isArray(ret) || !ret.every(isInt))
      return fail("bad_return", "Check the return value", `solve() returned ${pyRepr(ret)}. Return a list of item indices to load.`);
    const chosen = ret as number[], seen = new Set<number>();
    for (const i of chosen) {
      if (i < 0 || i >= input.items.length) return fail("bad_item", "No such item", `${i} isn't an item index; the items are 0 to ${input.items.length - 1}.`, { chosen });
      if (seen.has(i)) return fail("repeat", "Item loaded twice", `Item ${i} appears twice; each item can be loaded once.`, { chosen });
      seen.add(i);
    }
    const weight = chosen.reduce((a, i) => a + input.items[i]![0], 0), value = chosen.reduce((a, i) => a + input.items[i]![1], 0);
    if (weight > input.capacity)
      return fail("overweight", "The cart is overloaded", `Those items weigh ${weight}, but the cart holds ${input.capacity}.`, { chosen });
    const best = bestValue(input);
    if (value < best)
      return fail("not_best", "Fits, but not the most valuable", `Your load is worth ${value} (weight ${weight} of ${input.capacity}). The best load is worth ${best}.`, { chosen });
    return { pass: true, code: "pass", title: "Most valuable load", text: `Worth ${value}, weighing ${weight} of ${input.capacity}: the best possible.`, chosen };
  }
};
