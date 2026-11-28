// Game screen for one puzzle: brief, editor, Run/Submit, animated floor and results.
// Everything that decides what happened (running, judging, scoring, frames) is in @movin/engine;
// this file only wires it to the page.
import {
  buildRequest, buildTimeline, evaluate, loadPuzzle, Supervisor,
  type Evaluation, type GridTest, type Medal, type Puzzle, type ScoredMetric, type TestOutcome
} from "@movin/engine";
import rawPuzzle from "../../puzzles/bfs-01/puzzle.json";
import { createEditor } from "./editor.ts";
import { FloorView } from "./floor.ts";
import { renderMarkdown } from "./markdown.ts";
import { Playback } from "./playback.ts";
import { webIsolate } from "./runner/web-isolate.ts";
import { store } from "./storage.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const puzzle: Puzzle = loadPuzzle(rawPuzzle);
const codeKey = "code." + puzzle.id, bestKey = "best." + puzzle.id;

/* ---------- static content ---------- */
document.title = puzzle.title + " · Movin Boxes";
$("puzzleTitle").textContent = puzzle.title;
$("brief").innerHTML = renderMarkdown(puzzle.brief);
const showPattern = () => { const el = $("puzzlePattern"); el.textContent = puzzle.pattern; el.hidden = false; };
if (store.get(bestKey, null)) showPattern();

/* ---------- editor ---------- */
let saveTimer = 0;
const editor = createEditor($("editor"), store.get(codeKey, puzzle.starter), {
  onChange(code) { clearTimeout(saveTimer); saveTimer = window.setTimeout(() => store.set(codeKey, code), 300); },
  onRun: () => void go(false)
});
let resetArmed = 0;
$("bReset").onclick = () => {
  if (editor.getCode() !== puzzle.starter && Date.now() - resetArmed > 3000) {
    resetArmed = Date.now();
    $("bReset").textContent = "Click again to replace your code";
    setTimeout(() => { if (Date.now() - resetArmed >= 3000) $("bReset").textContent = "Reset code"; }, 3100);
    return;
  }
  resetArmed = 0;
  $("bReset").textContent = "Reset code";
  editor.setCode(puzzle.starter);
  store.set(codeKey, puzzle.starter);
};

/* ---------- floor + playback ---------- */
const floor = new FloorView($<HTMLCanvasElement>("floor"), $("floorWrap"));
let shownTest: GridTest = puzzle.tests.find(t => t.visible)!;
const scrub = $<HTMLInputElement>("scrub");
const playback = new Playback((f, tick, playing) => {
  floor.show(shownTest, f);
  scrub.max = String(Math.max(0, playback.length - 1));
  scrub.value = String(tick);
  $("sReads").textContent = String(f?.readCount ?? 0);
  $("sLine").textContent = f?.line ? String(f.line) : "–";
  editor.markRunning(f?.phase === "search" ? f.line ?? null : null);
  $("phase").textContent = !f ? "Ready" : f.phase === "search" ? "Searching: replaying your reads" : f.phase === "drive" ? "Driving your route" : "Finished";
  const has = playback.length > 1;
  for (const id of ["bPlay", "bBack", "bFwd", "scrub"]) $<HTMLButtonElement>(id).disabled = !has;
  $("bPlay").textContent = playing ? "⏸" : "▶";
  $("bPlay").setAttribute("aria-label", playing ? "Pause" : "Play");
});
$("testName").textContent = shownTest.name;
playback.load(null, false);
$("bPlay").onclick = () => (playback.isPlaying ? playback.pause() : playback.play());
$("bBack").onclick = () => { playback.pause(); playback.seek(playback.tick - 1); };
$("bFwd").onclick = () => { playback.pause(); playback.seek(playback.tick + 1); };
scrub.oninput = () => { const to = +scrub.value; playback.pause(); playback.seek(to); };  // pause() redraws the scrubber
const speed = $<HTMLSelectElement>("speed");
speed.value = String(store.get("speed", 15));
playback.speed = +speed.value;
speed.onchange = () => { playback.speed = +speed.value; store.set("speed", playback.speed); };

/* ---------- Python ---------- */
const sup = new Supervisor(webIsolate);
let running = false, runKind: "run" | "submit" = "run";
function syncButtons(): void {
  const bRun = $<HTMLButtonElement>("bRun"), bSubmit = $<HTMLButtonElement>("bSubmit");
  bRun.textContent = running ? "Stop" : "Run";
  bRun.classList.toggle("stop", running);
  bRun.disabled = !pyReady;
  bSubmit.disabled = !pyReady || running;
  bSubmit.textContent = running && runKind === "submit" ? "Testing…" : "Submit";
}
let pyReady = false;
sup.ready.then(
  () => { pyReady = true; $("pyStatus").textContent = "Python ready"; syncButtons(); },
  err => { $("pyStatus").textContent = "Python didn't load: " + (err instanceof Error ? err.message : err); $("pyStatus").classList.add("failed"); }
);

async function go(submit: boolean): Promise<void> {
  if (running) { if (!submit) sup.stop(); return; }
  if (!pyReady) return;
  running = true; runKind = submit ? "submit" : "run";
  syncButtons();

/* ---------- desktop shell (Electron) ---------- */
interface DesktopSteamStatus { connected: boolean; playerName?: string; reason?: string }
interface DesktopBridge { steamStatus(): Promise<DesktopSteamStatus | null>; openSteamOverlay(): Promise<boolean> }
const desktop = (window as unknown as { movinDesktop?: DesktopBridge }).movinDesktop;
if (desktop) {
  void desktop.steamStatus().then(s => {
    if (!s) return;
    const box = $("steam");
    box.hidden = false;
    box.classList.toggle("on", s.connected);
    $("steamText").textContent = s.connected ? "Steam: " + (s.playerName ?? "connected") : "Steam: not running";
    box.title = s.connected ? "" : s.reason ?? "";
    $("bOverlay").hidden = !s.connected;
    $("bOverlay").onclick = () => void desktop.openSteamOverlay();
  });
}
  editor.markError(null);
  playback.load(null, false);
  $("phase").textContent = submit ? "Running every test…" : "Running…";
  try {
    const { request, tests } = buildRequest(puzzle, editor.getCode(), { tests: submit ? "all" : "visible" });
    const result = await sup.run(request, puzzle.limits.seconds);
    const ev = evaluate(puzzle, tests, result, { submit });
    const traced = request.trace[0];
    const shown = traced !== undefined ? ev.outcomes[traced] : undefined;
    shownTest = tests[traced ?? 0] ?? shownTest;
    $("testName").textContent = shownTest.name;
    showResult(ev, shown, submit);
    playback.load(shown ? buildTimeline(shownTest, shown.run, shown.verdict) : null, true);
    if (ev.status === "solved") saveBest(ev);
  } finally {
    running = false;
    syncButtons();
  }
}
$("bRun").onclick = () => void go(false);
$("bSubmit").onclick = () => void go(true);

/* ---------- results ---------- */
const METRIC_NAMES: Record<ScoredMetric | "distinct", string> = { reads: "Cells read", distinct: "Distinct cells", moves: "Robot moves", lines: "Lines run" };
const esc = (s: string) => s.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

function showResult(ev: Evaluation, shown: TestOutcome | undefined, submit: boolean): void {
  const box = $("result");
  box.hidden = false;
  box.className = "result " + ev.status;
  $("rTitle").textContent = ev.title;
  $("rText").textContent = ev.text;
  editor.markError(ev.setupError?.line ?? ev.outcomes.find(o => o.run.error?.line)?.run.error?.line ?? null);

  const reveal = $("reveal");
  reveal.hidden = !ev.reveal;
  if (ev.reveal) {
    reveal.innerHTML = `<strong>You just used ${esc(puzzle.pattern)}.</strong>${esc(ev.reveal.replace(/^You just used [^.]+\.\s*/, ""))}`;
    showPattern();
  }

  const table = $("score");
  table.hidden = !ev.totals;
  if (ev.totals) {
    const rows = (["reads", "distinct", "moves", "lines"] as const).map(k => {
      const medal: Medal | undefined = k === "distinct" ? undefined : ev.score?.medals[k];
      const th = k === "distinct" ? undefined : puzzle.thresholds?.[k];
      const goal = th && submit ? `gold ≤ ${th.gold.toLocaleString("en-US")}` : "";
      return `<tr><th scope="row">${METRIC_NAMES[k]}</th><td>${ev.totals![k].toLocaleString("en-US")}</td><td>${medal ? `<span class="medal ${medal}">${medal}</span>` : ""}</td><td class="why">${goal}</td></tr>`;
    }).join("");
    const head = ev.score ? `<caption class="medal ${ev.score.overall}">Overall: ${ev.score.overall}</caption>`
      : submit ? "" : `<caption class="why">This floor only. Submit to be scored on every test.</caption>`;
    table.innerHTML = head + rows;
  }

  $("tests").innerHTML = ev.outcomes.map(o => {
    const icon = o.status === "pass" ? "✓" : "✗";
    const why = o.status === "pass" ? "" : ` <span class="why">${esc(o.title)}</span>`;
    return `<li class="${o.status}"><span class="icon" aria-label="${o.status}">${icon}</span><span>${esc(o.test.name)}${o.test.visible ? "" : " (hidden)"}</span>${why}</li>`;
  }).join("");

  const out = $("stdout");
  const text = [...(shown?.run.warnings ?? []).map(w => "Warning: " + w), shown?.run.stdout ?? "", shown?.run.error?.traceback ? "Traceback:\n" + shown.run.error.traceback : ""].filter(Boolean).join("\n");
  out.hidden = !text;
  out.textContent = text;
}

function saveBest(ev: Evaluation): void {
  const prev = store.get<{ reads: number } | null>(bestKey, null);
  if (!prev || ev.totals!.reads < prev.reads) store.set(bestKey, { ...ev.totals, medal: ev.score?.overall, at: Date.now() });
}

syncButtons();
