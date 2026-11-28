// job_order: jobs 0..n-1 and dependencies [a, b] (a before b). Return an order that does every
// job once and respects every dependency, or [] if the dependencies form a cycle.
import type { OrderInput } from "../puzzle/types.ts";
import type { KindSpec } from "./types.ts";
import { isInt, pyRepr } from "./util.ts";

/** Kahn's algorithm. Returns an order, or null if there's a cycle. */
export function topoOrder(input: OrderInput): number[] | null {
  const indeg = new Array<number>(input.jobs).fill(0), next: number[][] = Array.from({ length: input.jobs }, () => []);
  for (const [a, b] of input.deps) { next[a]!.push(b); indeg[b]!++; }
  const ready = indeg.flatMap((d, j) => (d === 0 ? [j] : [])), out: number[] = [];
  while (ready.length) { const j = ready.shift()!; out.push(j); for (const k of next[j]!) if (--indeg[k]! === 0) ready.push(k); }
  return out.length === input.jobs ? out : null;
}

export const JobOrder: KindSpec<OrderInput> = {
  kind: "job_order",
  parse(raw, where, problems) {
    const d = raw.data ?? {};
    const jobs = d.jobs, deps = d.deps;
    if (!isInt(jobs) || jobs < 0) { problems.push(`${where}.data.jobs must be a whole number`); return null; }
    if (!Array.isArray(deps) || !deps.every(x => Array.isArray(x) && x.length === 2 && x.every(v => isInt(v) && v >= 0 && v < jobs))) {
      problems.push(`${where}.data.deps must be a list of [before, after] job pairs in 0..${jobs - 1}`);
      return null;
    }
    return { kind: "job_order", jobs, deps: deps as Array<[number, number]> };
  },
  args: i => [{ kind: "value", value: i.jobs }, { kind: "list", items: i.deps }],
  shapes: i => [null, { kind: "list", length: i.deps.length }],
  judge(input, ret) {
    const ref = topoOrder(input);
    const fail = (code: string, title: string, text: string, extra = {}) => ({ pass: false, code, title, text, ...extra });
    if (!Array.isArray(ret) || !ret.every(isInt))
      return fail("bad_return", "Check the return value", `solve() returned ${pyRepr(ret)}. Return a list of job numbers, or [] if it can't be done.`);
    const order = ret as number[];
    if (!ref) {
      if (order.length === 0) return { pass: true, code: "pass", title: "Correct", text: "The dependencies form a loop, so no order works, and you returned [].", order };
      return fail("should_be_empty", "These jobs can't all be done", "Some jobs depend on each other in a loop, so no order works. Return [].", { order });
    }
    if (order.length === 0) return fail("missed_order", "No order returned", `You returned [], but the jobs can be done, for example in the order ${pyRepr(ref)}.`, { order });
    const pos = new Map<number, number>();
    for (let i = 0; i < order.length; i++) {
      const j = order[i]!;
      if (j < 0 || j >= input.jobs) return fail("bad_job", "No such job", `Item ${i} is job ${j}, but the jobs are numbered 0 to ${input.jobs - 1}.`, { order, badIndex: i });
      if (pos.has(j)) return fail("repeat", "Job done twice", `Job ${j} appears twice, at positions ${pos.get(j)} and ${i}.`, { order, badIndex: i });
      pos.set(j, i);
    }
    if (order.length < input.jobs) {
      const missing = Array.from({ length: input.jobs }, (_, j) => j).filter(j => !pos.has(j));
      return fail("missing", "Some jobs are missing", `The order leaves out job${missing.length > 1 ? "s" : ""} ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? ", ..." : ""}.`, { order });
    }
    for (const [a, b] of input.deps) if (pos.get(a)! > pos.get(b)!)
      return fail("broken_dep", "A job starts too early", `Job ${b} needs job ${a} done first, but your order does ${b} at position ${pos.get(b)} and ${a} later, at ${pos.get(a)}.`, { order, badIndex: pos.get(b) });
    return { pass: true, code: "pass", title: "Every job in a valid order", text: `All ${input.jobs} jobs are done, and all ${input.deps.length} dependencies are respected.`, order };
  }
};
