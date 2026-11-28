import { describe, expect, it } from "vitest";
import {
  bestValue, Cart, cheapestCost, GridDistances, JobOrder, WeightedRoute,
  type CartInput, type DistancesInput, type OrderInput, type WeightedInput
} from "../src/index.ts";
import { make } from "./support/make.ts";

describe("grid_distances", () => {
  const T = make<DistancesInput>("grid_distances", { map: ["C.#", "..#", "#.."] }).input;
  const right = [[0, 1, -1], [1, 2, -1], [-1, 3, 4]];

  it("parses chargers from the map", () => expect(T.chargers).toEqual([[0, 0]]));
  it("passes the right distances", () => expect(GridDistances.judge(T, right)).toMatchObject({ pass: true, labels: right }));
  it("names the first wrong cell and why", () => {
    expect(GridDistances.judge(T, [[0, 1, -1], [1, 2, -1], [-1, 3, 5]])).toMatchObject({ pass: false, badCell: [2, 2], text: "Cell (2, 2): you said 5, but the nearest charger is 4 moves away." });
    expect(GridDistances.judge(T, [[0, 1, 0], [1, 2, -1], [-1, 3, 4]]).text).toMatch(/it's a shelf, so it should be -1/);
    expect(GridDistances.judge(T, [[1, 1, -1], [1, 2, -1], [-1, 3, 4]]).text).toMatch(/it's a charger, so it should be 0/);
  });
  it("wants -1 where no charger reaches", () => {
    const walled = make<DistancesInput>("grid_distances", { map: ["C#."] }).input;
    expect(GridDistances.judge(walled, [[0, -1, 2]]).text).toMatch(/no charger can be reached/);
  });
  it("checks the shape", () => {
    expect(GridDistances.judge(T, [[0, 1]]).code).toBe("bad_return");
    expect(GridDistances.judge(T, [[0, 1, -1], [1, 2], [-1, 3, 4]]).text).toMatch(/^Row 1 is/);
    expect(GridDistances.judge(T, [[0, 1, -1], [1, 2.5, -1], [-1, 3, 4]]).text).toMatch(/^Cell \(1, 1\) is 2\.5/);
  });
});

describe("weighted_route", () => {
  // Straight across costs 5 + 5 + 1 = 11 in 3 moves; round the dry way costs 5 in 5 moves.
  const T = make<WeightedInput>("weighted_route", { map: ["S~~G", "...."] }).input;
  it("reads costs from the map", () => expect(T.grid).toEqual([[1, 5, 5, 1], [1, 1, 1, 1]]));
  it("finds the cheapest cost", () => expect(cheapestCost(T.grid, T.start, T.goal)).toBe(5));
  it("passes the cheapest route", () =>
    expect(WeightedRoute.judge(T, [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [0, 3]])).toMatchObject({ pass: true, cost: 5, moves: 5 }));
  it("fails a shorter but dearer route, and hints at BFS", () => {
    const v = WeightedRoute.judge(T, [[0, 0], [0, 1], [0, 2], [0, 3]]);
    expect(v).toMatchObject({ pass: false, code: "not_cheapest", cost: 11, cheapest: 5 });
    expect(v.text).toMatch(/fewest moves, which is what BFS finds/);
  });
  it("treats -1 as a shelf", () => {
    const S = make<WeightedInput>("weighted_route", { map: ["S#G"] }).input;
    expect(WeightedRoute.judge(S, [[0, 0], [0, 1], [0, 2]])).toMatchObject({ code: "shelf" });
    expect(WeightedRoute.judge(S, [])).toMatchObject({ pass: true });
  });
});

describe("job_order", () => {
  const T = make<OrderInput>("job_order", { data: { jobs: 4, deps: [[0, 1], [1, 3], [2, 3]] } }).input;
  it("passes any valid order", () => {
    expect(JobOrder.judge(T, [0, 1, 2, 3]).pass).toBe(true);
    expect(JobOrder.judge(T, [2, 0, 1, 3]).pass).toBe(true);
  });
  it.each([
    [[1, 0, 2, 3], "broken_dep", "Job 1 needs job 0 done first, but your order does 1 at position 0 and 0 later, at 1."],
    [[0, 1, 2], "missing", "The order leaves out job 3."],
    [[0, 1, 1, 2, 3], "repeat", "Job 1 appears twice, at positions 1 and 2."],
    [[0, 1, 2, 7], "bad_job", "Item 3 is job 7, but the jobs are numbered 0 to 3."],
    [[], "missed_order", "You returned [], but the jobs can be done, for example in the order [0, 2, 1, 3]."]
  ])("rejects %j as %s", (ret, code, text) => expect(JobOrder.judge(T, ret)).toMatchObject({ pass: false, code, text }));
  it("wants [] for a loop", () => {
    const L = make<OrderInput>("job_order", { data: { jobs: 2, deps: [[0, 1], [1, 0]] } }).input;
    expect(JobOrder.judge(L, []).pass).toBe(true);
    expect(JobOrder.judge(L, [0, 1]).code).toBe("should_be_empty");
  });
  it("rejects bad data in the file", () => {
    expect(() => make("job_order", { data: { jobs: 2, deps: [[0, 2]] } })).toThrow(/pairs in 0\.\.1/);
  });
});

describe("cart", () => {
  const T = make<CartInput>("cart", { data: { items: [[10, 60], [20, 100], [30, 120]], capacity: 50 } }).input;
  it("knows the best value", () => expect(bestValue(T)).toBe(220));
  it("passes the best load in any order", () => {
    expect(Cart.judge(T, [1, 2])).toMatchObject({ pass: true, chosen: [1, 2] });
    expect(Cart.judge(T, [2, 1]).pass).toBe(true);
  });
  it.each([
    [[0, 1], "not_best", "Your load is worth 160 (weight 30 of 50). The best load is worth 220."],
    [[0, 1, 2], "overweight", "Those items weigh 60, but the cart holds 50."],
    [[1, 1], "repeat", "Item 1 appears twice; each item can be loaded once."],
    [[3], "bad_item", "3 isn't an item index; the items are 0 to 2."],
    [220, "bad_return", "solve() returned 220. Return a list of item indices to load."]
  ])("rejects %j as %s", (ret, code, text) => expect(Cart.judge(T, ret)).toMatchObject({ pass: false, code, text }));
  it("passes [] when nothing fits", () => {
    const N = make<CartInput>("cart", { data: { items: [[5, 5]], capacity: 4 } }).input;
    expect(Cart.judge(N, []).pass).toBe(true);
  });
});
