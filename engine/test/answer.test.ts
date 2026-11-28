import { beforeAll, describe, expect, it } from "vitest";
import { Answer, buildTimeline, matches, type AnswerInput, type RunRequest, type Runtime } from "../src/index.ts";
import { make } from "./support/make.ts";
import { nodeRuntime } from "./support/node-runtime.ts";

const mk = (data: Record<string, unknown>, answer: Record<string, unknown> = { compare: "exact", view: "array" }) =>
  make<AnswerInput>("answer", { data }, { answer: answer as never }).input;

describe("answer kind: parsing", () => {
  it("reads args, expect and settings", () => {
    const t = mk({ args: [{ list: [3, 1, 2] }, { value: 2 }], expect: 1 }, { compare: "exact", view: "array", show: "index" });
    expect(t).toMatchObject({ kind: "answer", compare: "exact", view: "array", show: "index", expect: 1 });
    expect(Answer.args(t)).toEqual([{ kind: "list", items: [3, 1, 2] }, { kind: "value", value: 2 }]);
    expect(Answer.shapes(t)).toEqual([{ kind: "list", length: 3 }, null]);
  });

  it("turns a map into a grid and sizes trees by their nodes", () => {
    const g = mk({ args: [{ grid: ["#.", ".#"] }], expect: 2 }, { compare: "exact", view: "floor" });
    expect(Answer.args(g)).toEqual([{ kind: "grid", rows: [[1, 0], [0, 1]] }]);
    const t = mk({ args: [{ tree: [1, null, 2, 3] }], expect: 3 }, { compare: "exact", view: "tree" });
    expect(Answer.shapes(t)).toEqual([{ kind: "list", length: 3 }]);
  });

  it.each([
    [{ args: [{ list: [1] }] }, /exactly one of "expect" or a non-empty "expectAny"/],
    [{ args: [{ value: 1 }], expect: 1 }, /needs a list, tree or grid argument/],
    [{ args: [{ bogus: 1 }], expect: 1 }, /must be one of/],
    [{ args: [{ tree: [null] }], expect: 0 }, /an empty tree is \[\]/]
  ])("rejects %j", (data, msg) => expect(() => mk(data)).toThrow(msg));

  it("checks the view fits the data", () => {
    expect(() => mk({ args: [{ list: [1] }], expect: 1 }, { compare: "exact", view: "tree" })).toThrow(/view "tree" draws a tree/);
    expect(() => mk({ args: [{ list: [1] }], expect: 1 }, { compare: "loose", view: "array" })).toThrow(/answer needs compare/);
  });
});

describe("answer kind: judging", () => {
  it.each([
    ["exact", [1, 2], [1, 2], true],
    ["exact", [2, 1], [1, 2], false],
    ["unordered", [2, 1, 1], [1, 1, 2], true],
    ["unordered", [2, 1], [1, 1, 2], false],
    ["unordered-groups", [["b", "a"], ["c"]], [["c"], ["a", "b"]], true],
    ["float", 0.30000000000000004, 0.3, true],
    ["float", 0.31, 0.3, false],
    ["exact", { __set: [1] }, [1], true],
    ["exact", { __int: "5" }, 5, true]
  ] as const)("%s: %j vs %j -> %s", (compare, got, want, ok) => expect(matches(compare, got, want)).toBe(ok));

  it("explains the first difference in a list", () => {
    const t = mk({ args: [{ list: [1, 2, 3] }], expect: [1, 2, 3] });
    expect(Answer.judge(t, [1, 5, 3]).text).toBe("Item 1 is 5, but should be 2. Expected [1, 2, 3].");
    expect(Answer.judge(t, [1, 2]).text).toBe("solve() returned 2 items; the answer has 3. Expected [1, 2, 3].");
    expect(Answer.judge(t, [1, 2, 3])).toMatchObject({ pass: true, title: "Correct" });
  });

  it("accepts any of several answers", () => {
    const t = mk({ args: [{ list: [1, 1] }], expectAny: [0, 1] });
    expect(Answer.judge(t, 1).pass).toBe(true);
    expect(Answer.judge(t, 2).text).toBe("solve() returned 2, which isn't a right answer. One right answer is 0.");
  });

  it("marks the returned index or indices for the array view", () => {
    expect(Answer.judge(mk({ args: [{ list: [5, 6] }], expect: 1 }, { compare: "exact", view: "array", show: "index" }), 1).highlight).toEqual([1]);
    expect(Answer.judge(mk({ args: [{ list: [5, 6] }], expect: [0, 1] }, { compare: "unordered", view: "array", show: "indices" }), [1, 0]).highlight).toEqual([1, 0]);
  });
});

describe("tree inputs in Python", () => {
  let rt: Runtime;
  beforeAll(async () => { rt = await nodeRuntime(); });
  const run = (body: string, values: unknown[]) => {
    const req: RunRequest = {
      code: "def solve(root):\n" + body.split("\n").map(l => "    " + l).join("\n") + "\n",
      entry: "solve", params: ["root"], trace: [0], limits: { lines: 10000 }, seed: 1,
      tests: [{ args: [{ kind: "tree", values }] }]
    };
    return rt.run(req).tests![0]!;
  };

  it("builds the tree from level order and counts each attribute read as a read of that node", () => {
    const r = run("def depth(n):\n    return 0 if n is None else 1 + max(depth(n.left), depth(n.right))\nreturn [depth(root), root.val, root.right.left.val]", [1, null, 2, 3]);
    expect(r.ret).toEqual([3, 1, 3]);
    // depth: 2 reads per node (left, right) = 6; then root.val, root.right, right.left, left.val = 4
    expect(r.metrics).toMatchObject({ reads: 10, distinct: 3 });
    expect(r.events![0]).toEqual([0, 0, -1, 3]);
  });

  it("passes None for an empty tree and keeps nodes read-only", () => {
    expect(run("return root is None", []).ret).toBe(true);
    expect(run("root.val = 5\nreturn 0", [1]).error?.message).toMatch(/read-only/);
    expect(run("return root", [7]).ret).toEqual({ __repr: "a tree node (7)" });
  });

  it("feeds the timeline one slot per node", () => {
    const t = make<AnswerInput>("answer", { data: { args: [{ tree: [1, null, 2] }], expect: 2 } }, { answer: { compare: "exact", view: "tree" } });
    const r = run("return root.right.val", [1, null, 2]);
    const tl = buildTimeline(t, r);
    expect([...tl.frame(tl.length - 1).reads[0]!]).toEqual([1, 1]);
  });
});
