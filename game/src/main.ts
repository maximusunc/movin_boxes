// Game screen: puzzle bar, brief, editor, Run/Submit, animated view and results.
// Everything that decides what happened (running, judging, scoring, frames) is in @movin/engine;
// this file only wires it to the page.
import {
  buildRequest, buildTimeline, byOrder, evaluate, explain, finishInterview, loadPuzzle, MIN_WORDS, recordRun, startInterview, Supervisor, timeLeft, wordCount,
  type Evaluation, type InterviewReport, type InterviewState, type Medal, type Puzzle, type ScoredMetric, type Test, type TestOutcome, type Verdict
} from "@movin/engine";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import "./theme.css";
import "./components.css";
import "./styles.css";
import { createEditor } from "./editor.ts";
import { renderMarkdown } from "./markdown.ts";
import { Playback } from "./playback.ts";
import { webIsolate } from "./runner/web-isolate.ts";
import { store } from "./storage.ts";
import { Stage, VIEWS } from "./views/index.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const PLAY_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z"/></svg>';
const PAUSE_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z"/></svg>';

/* ---------- puzzles ---------- */
const files = import.meta.glob("../../puzzles/*/puzzle.json", { eager: true, import: "default" });
const PUZZLES: Puzzle[] = Object.values(files).map(loadPuzzle).sort(byOrder);
interface Best { reads: number; medal?: Medal }
const bestOf = (p: Puzzle) => store.get<Best | null>("best." + p.id, null);
let puzzle: Puzzle = PUZZLES.find(p => p.id === store.get("current", "")) ?? PUZZLES[0]!;

/* Interview mode: the session lives in storage, so a reload carries on with the clock running. */
let iv: InterviewState | null = store.get<InterviewState | null>("interview", null);
if (iv && !PUZZLES.some(p => p.id === iv!.puzzleId)) iv = null;
if (iv) puzzle = PUZZLES.find(p => p.id === iv!.puzzleId)!;
/** After an interview, the editor keeps showing the interview's code until you go back to practice. */
let reviewing = false;

function renderNav(): void {
  $("puzzles").innerHTML = "";
  PUZZLES.forEach((p, i) => {
    const b = document.createElement("button"), best = bestOf(p);
    b.type = "button";
    b.className = "mb-tab";
    b.setAttribute("aria-current", String(p === puzzle));
    const medal = best?.medal ? ` · <span class="medal mb-medal mb-medal--${best.medal}">${best.medal}</span>` : "";
    b.innerHTML = `<span class="mb-tab__bay">BAY ${String(i + 1).padStart(2, "0")}</span><span class="mb-tab__name">${esc(p.title)}</span><span class="mb-tab__sub">${best ? esc(p.pattern) + medal : "Unsolved"}</span>`;
    b.disabled = !!iv && p !== puzzle;
    b.onclick = () => { if (p !== puzzle && !iv) switchPuzzle(p); };
    $("puzzles").appendChild(b);
  });
}

/* ---------- editor ---------- */
let saveTimer = 0;
const codeKey = () => (iv || reviewing ? "iv.code." : "code.") + puzzle.id;
const editor = createEditor($("editor"), store.get(codeKey(), puzzle.starter), {
  onChange(code) { const key = codeKey(); clearTimeout(saveTimer); saveTimer = window.setTimeout(() => store.set(key, code), 300); },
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
  store.set(codeKey(), puzzle.starter);
};

/* ---------- view + playback ---------- */
const stage = new Stage($<HTMLCanvasElement>("floor"), $("floorWrap"));
let shownTest: Test = puzzle.tests.find(t => t.visible)!;
let shownVerdict: Verdict | undefined;
const view = () => VIEWS[puzzle.kind];
const scrub = $<HTMLInputElement>("scrub");
const playback = new Playback((f, tick, playing) => {
  stage.show(view(), shownTest, f, shownVerdict);
  scrub.max = String(Math.max(0, playback.length - 1));
  scrub.value = String(tick);
  $("sReads").textContent = String(f?.readCount ?? 0);
  $("sLine").textContent = f?.line ? String(f.line) : "–";
  editor.markRunning(f?.phase === "search" ? f.line ?? null : null);
  $("phase").textContent = !f ? "Ready" : f.phase === "search" ? "Replaying your reads" : f.phase === "drive" ? "Driving your route" : "Finished";
  const has = playback.length > 1;
  for (const id of ["bPlay", "bBack", "bFwd", "scrub"]) $<HTMLButtonElement>(id).disabled = !has;
  $("bPlay").innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
  $("bPlay").setAttribute("aria-label", playing ? "Pause" : "Play");
});
$("bPlay").onclick = () => (playback.isPlaying ? playback.pause() : playback.play());
$("bBack").onclick = () => { playback.pause(); playback.seek(playback.tick - 1); };
$("bFwd").onclick = () => { playback.pause(); playback.seek(playback.tick + 1); };
scrub.oninput = () => { const to = +scrub.value; playback.pause(); playback.seek(to); };  // pause() redraws the scrubber
const speed = $<HTMLSelectElement>("speed");
speed.value = String(store.get("speed", 15));
playback.speed = +speed.value;
speed.onchange = () => { playback.speed = +speed.value; store.set("speed", playback.speed); };

function switchPuzzle(p: Puzzle): void {
  if (running) return;
  store.set(codeKey(), editor.getCode());
  reviewing = false;
  puzzle = p;
  store.set("current", p.id);
  document.title = p.title + " · Movin Boxes";
  $("puzzleTitle").textContent = p.title;
  $("brief").innerHTML = renderMarkdown(p.brief);
  const chip = $("puzzlePattern");
  chip.textContent = p.pattern;
  chip.hidden = !bestOf(p) || !!iv;
  editor.setCode(store.get(codeKey(), p.starter));
  editor.markError(null);
  $("legend").innerHTML = view().legend(p.tests[0]!);
  $("result").hidden = true;
  shownTest = p.tests.find(t => t.visible)!;
  shownVerdict = undefined;
  $("testName").textContent = shownTest.name;
  playback.load(null, false);
  renderNav();
  syncInterview();
}

/* ---------- Python ---------- */
const sup = new Supervisor(webIsolate);
let running = false, runKind: "run" | "submit" = "run", pyReady = false;
function syncButtons(): void {
  const bRun = $<HTMLButtonElement>("bRun"), bSubmit = $<HTMLButtonElement>("bSubmit");
  bRun.textContent = running ? "Stop" : "Run";
  bRun.classList.toggle("mb-btn--danger", running);
  const explaining = iv?.phase === "explain";
  bRun.disabled = !pyReady || explaining;
  bSubmit.disabled = !pyReady || running || explaining;
  $<HTMLButtonElement>("bInterview").disabled = !!iv || running;
  bSubmit.textContent = running && runKind === "submit" ? "Testing…" : "Submit";
}
sup.ready.then(
  () => { pyReady = true; $("pyStatus").textContent = "Python ready"; $("pyStatus").classList.add("ready"); syncButtons(); },
  err => { $("pyStatus").textContent = "Python didn't load: " + (err instanceof Error ? err.message : err); $("pyStatus").classList.add("failed"); }
);

async function go(submit: boolean, endedBy: "submit" | "time" = "submit"): Promise<void> {
  if (running) { if (!submit) sup.stop(); return; }
  if (!pyReady || iv?.phase === "explain") return;
  if (iv && !submit) { iv = recordRun(iv); store.set("interview", iv); }
  running = true; runKind = submit ? "submit" : "run";
  syncButtons();
  editor.markError(null);
  playback.load(null, false);
  $("phase").textContent = submit ? "Running every test…" : "Running…";
  const p = puzzle;
  try {
    const { request, tests } = buildRequest(p, editor.getCode(), { tests: submit ? "all" : "visible" });
    const result = await sup.run(request, p.limits.seconds);
    const ev = evaluate(p, tests, result, { submit });
    if (iv && !submit) {
      // Interview Run: pass or fail on the example only. No animation, reads or score yet.
      showResult(p, ev, undefined, false, true);
      $("phase").textContent = "Animation hidden until you submit";
      return;
    }
    let report: InterviewReport | undefined;
    if (iv && submit) {
      report = finishInterview(iv, p, ev, Date.now(), endedBy);
      store.set("interviews", [...store.get<InterviewReport[]>("interviews", []), { ...report, at: Date.now() }].slice(-50));
      iv = null; reviewing = true;
      store.set("interview", null);
      syncInterview();
    }
    const traced = request.trace[0];
    const shown = traced !== undefined ? ev.outcomes[traced] : undefined;
    shownTest = tests[traced ?? 0] ?? shownTest;
    shownVerdict = shown?.verdict;
    $("testName").textContent = shownTest.name;
    showResult(p, ev, shown, submit);
    showReport(report);
    playback.load(shown ? buildTimeline(shownTest, shown.run, shown.verdict) : null, true);
    if (ev.status === "solved") saveBest(p, ev);
  } finally {
    running = false;
    syncButtons();
  }
}
$("bRun").onclick = () => void go(false);
$("bSubmit").onclick = () => void go(true);

/* ---------- results ---------- */
const esc = (s: string) => s.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
const isRoute = (p: Puzzle) => p.kind === "grid_route" || p.kind === "weighted_route";
const METRIC_NAMES: Record<ScoredMetric | "distinct", string> = { reads: "Reads", distinct: "Distinct reads", moves: "Robot moves", lines: "Lines run" };

function showResult(p: Puzzle, ev: Evaluation, shown: TestOutcome | undefined, submit: boolean, interviewRun = false): void {
  showReport(undefined);
  const box = $("result");
  box.hidden = false;
  // A run that's valid but not the best gets the warn style (and "!"), not a red cross.
  const partial = ev.status === "failed" && ev.outcomes.some(o => o.verdict?.code === "not_shortest" || o.verdict?.code === "not_cheapest" || o.verdict?.code === "not_best")
    && ev.outcomes.every(o => o.status === "pass" || o.status === "fail");
  box.className = "result " + (partial ? "warn" : ev.status);
  $("rIcon").textContent = ev.status === "solved" || ev.status === "passed" ? "✓" : partial ? "!" : "✗";
  $("rTitle").textContent = ev.title;
  $("rText").textContent = ev.text;
  editor.markError(ev.setupError?.line ?? ev.outcomes.find(o => o.run.error?.line)?.run.error?.line ?? null);

  const reveal = $("reveal");
  reveal.hidden = !ev.reveal;
  if (ev.reveal) {
    reveal.innerHTML = `<strong>You just used ${esc(p.pattern)}.</strong>${esc(ev.reveal.replace(/^You just used [^.]+\.\s*/, ""))}`;
    $("puzzlePattern").hidden = false;
  }

  const table = $("score");
  table.hidden = !ev.totals || interviewRun;
  if (ev.totals) {
    const keys = (["reads", "distinct", "moves", "lines"] as const).filter(k => k !== "moves" || isRoute(p));
    const rows = keys.map(k => {
      const medal: Medal | undefined = k === "distinct" ? undefined : ev.score?.medals[k];
      const th = k === "distinct" ? undefined : p.thresholds?.[k];
      const goal = th && submit ? `gold ≤ ${th.gold.toLocaleString("en-US")}` : "";
      return `<tr><th scope="row">${METRIC_NAMES[k]}</th><td class="n">${ev.totals![k].toLocaleString("en-US")}</td><td>${medal ? `<span class="medal mb-medal mb-medal--${medal}">${medal}</span>` : ""}</td><td class="why">${goal}</td></tr>`;
    }).join("");
    const head = ev.score ? `<caption>Overall: <span class="mb-medal mb-medal--${ev.score.overall}">${ev.score.overall}</span></caption>`
      : submit ? "" : `<caption class="why">This example only. Submit to be scored on every test.</caption>`;
    table.innerHTML = head + rows;
  }

  if (interviewRun) $("rText").textContent += " (In interview mode, Run shows only whether the example passes.)";
  $("tests").innerHTML = interviewRun ? "" : ev.outcomes.map(o => {
    const icon = o.status === "pass" ? "✓" : "✗";
    const why = o.status === "pass" ? "" : ` <span class="why">${esc(o.title)}</span>`;
    return `<li class="${o.status}"><span class="icon" aria-label="${o.status}">${icon}</span><span>${esc(o.test.name)}${o.test.visible ? "" : " (hidden)"}</span>${why}</li>`;
  }).join("");

  const out = $("stdout");
  const text = [...(shown?.run.warnings ?? []).map(w => "Warning: " + w), shown?.run.stdout ?? "", shown?.run.error?.traceback ? "Traceback:\n" + shown.run.error.traceback : ""].filter(Boolean).join("\n");
  out.hidden = !text;
  out.textContent = text;
}

function saveBest(p: Puzzle, ev: Evaluation): void {
  const prev = bestOf(p);
  if (!prev || ev.totals!.reads < prev.reads) store.set("best." + p.id, { ...ev.totals, medal: ev.score?.overall, at: Date.now() });
  renderNav();
}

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

/* ---------- interview mode ---------- */
const SIGNAL_CLASS: Record<string, string> = { "Strong hire": "good", Hire: "good", "Lean hire": "mid", "Lean no hire": "low", "No hire": "low" };
const SIGNAL_GLYPH: Record<string, string> = { good: "✓", mid: "~", low: "✗" };

function showReport(r: InterviewReport | undefined): void {
  const box = $("ivReport");
  box.hidden = !r;
  if (!r) return;
  const tone = SIGNAL_CLASS[r.signal]!;
  box.innerHTML = `<span class="signal mb-signal mb-signal--${tone}"><span aria-hidden="true">${SIGNAL_GLYPH[tone]}</span><span class="signal-text">${esc(r.signal)}</span></span>
<ul>${r.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>
<div class="why">Your explanation:</div><blockquote>${esc(r.explanation)}</blockquote>
<div class="why">${r.runs} run${r.runs === 1 ? "" : "s"} before submitting.</div>
<p><button id="bBackToPractice" class="mb-btn mb-btn--ghost" type="button">Back to my practice code</button></p>`;
  $("bBackToPractice").onclick = () => {
    reviewing = false;
    editor.setCode(store.get("code." + puzzle.id, puzzle.starter));
    box.hidden = true;
  };
}

function syncInterview(): void {
  const on = !!iv && iv.puzzleId === puzzle.id;
  $("ivBar").hidden = !on;
  $("explain").hidden = !(on && iv!.phase === "explain");
  editor.setReadOnly(on && iv!.phase === "explain");
  $("ivHint").textContent = !on ? "" : iv!.phase === "explain" ? "Explain your approach to unlock the editor." : "Run shows only pass or fail. Submit when you're done.";
  if (on && iv!.phase === "explain") {
    const t = $<HTMLTextAreaElement>("explainText");
    t.value = store.get("iv.draft", "");
    updateWordCount();
  }
  tickClock();
  renderNav();
  syncButtons();
}

function updateWordCount(): void {
  const n = wordCount($<HTMLTextAreaElement>("explainText").value);
  $("explainCount").textContent = `${n} word${n === 1 ? "" : "s"} (at least ${MIN_WORDS})`;
  $<HTMLButtonElement>("bExplain").disabled = n < MIN_WORDS;
}
$("explainText").oninput = () => { store.set("iv.draft", $<HTMLTextAreaElement>("explainText").value); updateWordCount(); };
$("bExplain").onclick = () => {
  if (!iv) return;
  const next = explain(iv, $<HTMLTextAreaElement>("explainText").value, Date.now());
  if ("error" in next) { $("explainCount").textContent = next.error; return; }
  iv = next;
  store.set("interview", iv);
  store.set("iv.draft", "");
  syncInterview();
  editor.view.focus();
};

function tickClock(): void {
  if (!iv) return;
  // Round up, like any countdown: 29:59.9 left shows as 30:00.
  const left = timeLeft(iv, Date.now()), total = Math.ceil(left / 1000), m = Math.floor(total / 60), sec = total % 60;
  const clock = $("ivClock");
  clock.textContent = `${m}:${String(sec).padStart(2, "0")} left`;
  clock.classList.toggle("mb-ivbar__clock--low", left < 2 * 60000);
  if (left === 0 && !running) void timeUp();
}
async function timeUp(): Promise<void> {
  if (!iv) return;
  if (iv.phase === "explain") {
    // Out of time before coding: submit the starter code with whatever was written.
    iv = { ...iv, phase: "code", explanation: $<HTMLTextAreaElement>("explainText").value.trim() };
    syncInterview();
  }
  await go(true, "time");
}
setInterval(tickClock, 1000);

const dialog = $<HTMLDialogElement>("ivDialog");
$("bInterview").onclick = () => dialog.showModal();
dialog.addEventListener("close", () => {
  if (dialog.returnValue !== "start" || iv || running) return;
  const minutes = Number((dialog.querySelector('input[name="ivMinutes"]:checked') as HTMLInputElement).value);
  store.set(codeKey(), editor.getCode());  // keep the practice code
  reviewing = false;
  iv = startInterview(puzzle.id, minutes, Date.now());
  store.set("interview", iv);
  store.set("iv.draft", "");
  editor.setCode(puzzle.starter);
  store.set(codeKey(), puzzle.starter);
  $("result").hidden = true;
  playback.load(null, false);
  $("puzzlePattern").hidden = true;
  syncInterview();
  $("explainText").focus();
});

let leaveArmed = 0;
$("bLeaveIv").onclick = () => {
  if (Date.now() - leaveArmed > 3000) {
    leaveArmed = Date.now();
    $("bLeaveIv").textContent = "Click again to leave without a report";
    setTimeout(() => { if (Date.now() - leaveArmed >= 3000) $("bLeaveIv").textContent = "Leave interview"; }, 3100);
    return;
  }
  leaveArmed = 0;
  $("bLeaveIv").textContent = "Leave interview";
  iv = null;
  store.set("interview", null);
  editor.setCode(store.get("code." + puzzle.id, puzzle.starter));
  $("result").hidden = true;
  syncInterview();
};

switchPuzzle(puzzle);
syncButtons();
