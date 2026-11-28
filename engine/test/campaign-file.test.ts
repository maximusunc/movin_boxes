// The shipped campaign: every puzzle in puzzles/ appears in exactly one chapter.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCampaign, progress } from "../src/index.ts";
import { PUZZLES, puzzle } from "./support/puzzles.ts";

describe("puzzles/campaign.json", () => {
  const ids = readdirSync(PUZZLES, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== "tools").map(d => d.name);
  const all = ids.map(puzzle);
  const campaign = loadCampaign(JSON.parse(readFileSync(join(PUZZLES, "campaign.json"), "utf8")), all);

  it("covers every puzzle exactly once", () => expect(campaign.order.map(p => p.id).sort()).toEqual([...ids].sort()));

  it("starts with the opening puzzle", () => expect(progress(campaign, new Set()).next?.id).toBe("intro-01"));
});
