// The campaign: puzzles grouped into chapters (areas of the warehouse), played in order.
// Pure functions over plain data, so the game, tests and a future server agree on what's open.
//
// Rules:
// - The first chapter is open. Every bay in an open chapter is open: the order within a chapter
//   is a suggestion, so a player is never stuck behind one hard puzzle.
// - The next chapter opens once at least half (rounded up) of the current chapter is solved.
// - Bay numbers run through the whole campaign in order: BAY 01, BAY 02, ...
import type { Puzzle } from "../puzzle/types.ts";

export interface RawChapter { id: string; title: string; blurb: string; puzzles: string[] }
export interface RawCampaign { chapters: RawChapter[] }

export interface Chapter { id: string; title: string; blurb: string; puzzles: Puzzle[] }
export interface Campaign {
  chapters: Chapter[];
  /** Every puzzle in play order. */
  order: Puzzle[];
}

export interface PuzzleStatus { puzzle: Puzzle; bay: number; chapter: number; open: boolean; solved: boolean }
export interface ChapterStatus {
  chapter: Chapter;
  open: boolean;
  solved: number;
  /** Puzzles to solve here before the next chapter opens (0 once it's open). */
  toOpenNext: number;
}
export interface Progress {
  chapters: ChapterStatus[];
  puzzles: Map<string, PuzzleStatus>;
  /** The first open, unsolved puzzle in play order, if any. */
  next?: Puzzle;
}

export class CampaignError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super("Invalid campaign:\n- " + problems.join("\n- "));
    this.name = "CampaignError";
    this.problems = problems;
  }
}

/** Checks the campaign against the loaded puzzles: every puzzle exactly once, no unknown ids. */
export function loadCampaign(raw: unknown, puzzles: Puzzle[]): Campaign {
  const problems: string[] = [];
  const byId = new Map(puzzles.map(p => [p.id, p]));
  const seen = new Set<string>();
  const r = raw as Partial<RawCampaign>;
  if (!r || !Array.isArray(r.chapters) || !r.chapters.length) throw new CampaignError(["chapters must be a non-empty list"]);
  const chapters: Chapter[] = r.chapters.map((c, i) => {
    const where = `chapters[${i}]`;
    if (!c || typeof c.id !== "string" || typeof c.title !== "string" || typeof c.blurb !== "string" || !Array.isArray(c.puzzles))
      problems.push(`${where} needs id, title, blurb and puzzles`);
    const list = (c?.puzzles ?? []).flatMap(id => {
      if (seen.has(id)) { problems.push(`${where}: "${id}" appears more than once in the campaign`); return []; }
      seen.add(id);
      const p = byId.get(id);
      if (!p) { problems.push(`${where}: no puzzle "${id}"`); return []; }
      return [p];
    });
    if (!list.length) problems.push(`${where} has no puzzles`);
    return { id: c?.id ?? where, title: c?.title ?? "", blurb: c?.blurb ?? "", puzzles: list };
  });
  for (const p of puzzles) if (!seen.has(p.id)) problems.push(`puzzle "${p.id}" isn't in any chapter`);
  if (problems.length) throw new CampaignError(problems);
  return { chapters, order: chapters.flatMap(c => c.puzzles) };
}

export const needToOpenNext = (chapter: Chapter) => Math.ceil(chapter.puzzles.length / 2);

export function progress(campaign: Campaign, solved: ReadonlySet<string>, openAll = false): Progress {
  const puzzles = new Map<string, PuzzleStatus>();
  const chapters: ChapterStatus[] = [];
  let bay = 0, open = true;
  campaign.chapters.forEach((chapter, ci) => {
    const isOpen = open || openAll;
    const done = chapter.puzzles.filter(p => solved.has(p.id)).length;
    for (const p of chapter.puzzles) puzzles.set(p.id, { puzzle: p, bay: ++bay, chapter: ci, open: isOpen, solved: solved.has(p.id) });
    const toOpenNext = Math.max(0, needToOpenNext(chapter) - done);
    chapters.push({ chapter, open: isOpen, solved: done, toOpenNext });
    open = isOpen && toOpenNext === 0;
  });
  const next = campaign.order.find(p => puzzles.get(p.id)!.open && !solved.has(p.id));
  return { chapters, puzzles, ...(next ? { next } : {}) };
}
