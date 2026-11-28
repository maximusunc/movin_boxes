# Plan: from Aisle Runner to a Steam puzzle game

Status: **approved; milestone 1 done** (see "Milestone 1 status" at the end). The original app now lives in `legacy/`, unchanged.

## 1. What's in the repo today

**Aisle Runner** is a static web app for interview practice. You write Python in the browser
and watch your algorithm drive a warehouse robot.

| Part | What it is |
|---|---|
| Stack | Plain HTML/CSS and native ES modules (no build step, no framework), canvas rendering, `localStorage` for progress |
| Python | [Brython](https://brython.info/) 3.14.3, loaded from jsDelivr at runtime. It runs in a Web Worker, falling back to the main thread |
| `harness.py` (~800 lines) | Runs inside Brython. Wraps inputs in instrumented `Grid`/`Row`/`Arr` classes that count every read, raises `StepLimit` past a read budget, and records an event log for replay. It finds `visited`, `queue` and `dist` by inspecting stack frames and matching variable names |
| `js/python.js` | Worker lifecycle: a 10 s wall-clock timeout, then kill and respawn |
| `js/problems/` | 117 problems, one JS module each. Each module is code, not data: `levels()`, `hidden()`, `check()`, `budget()` |
| `js/views/` | 8 canvas views (grid, belt, array, intervals, graph, tree, linked list, speed) |
| `js/interview.js` | 5 tiers (L1–L5), a timed mock interview that picks 2 problems and gives a Hire/No Hire signal, and tier unlocks |
| `tests/` | A Playwright runner that submits `tests/solutions/<id>.py` for every problem and checks that `<id>.slow.py` brute force gets flagged |

**What works** (full test suite: 117/117 problems pass, run locally with Brython from npm because the CDN is blocked here)
- The whole loop works in a browser: edit, Run (traces the first example), Submit (example plus
  hidden tests), scrubbable replay, and a verdict.
- The grid judge (`judgeGrid` in `js/views/grid.js`) already checks paths properly: the start
  cell, each step is one cell up/down/left/right, no shelves, the end cell, and the length
  against a reference BFS. Dijkstra (`wet`) also checks cost.
- Read counting and read budgets ("correct, but too slow for L3") already exist.
- Reference solutions and brute-force variants exist for every problem, so the test assets are
  valuable.

**Half-built or fragile, measured against the new goal**
- **Brython isn't CPython.** It's a JS reimplementation, so semantics, error messages and
  stdlib coverage differ, and it is slow. It's also loaded from a CDN, so the app breaks
  offline, which rules it out for a Steam build.
- **Problems are code, not data.** The test cases, the judge and the budget all live in JS
  functions.
- **Engine and UI are tangled.** The judge lives in a view file, and `main.js` evaluates
  results and writes to the DOM in the same functions.
- **Visualizing `visited`/`queue` depends on how you name variables.** That's fine for hints,
  but it's not a basis for scoring.
- **One metric.** Scoring uses only "reads". There's no robot-steps or instruction count, and
  no score thresholds or medals.
- **Replay** is recorded only for the first case, and only for display. It isn't a reproducible
  record of a run.
- **The main-thread fallback has no timeout**, so an infinite loop freezes the page.
- **The editor is a `<textarea>`** with a hand-rolled gutter.
- Minor: the README still refers to an `app.js` that no longer exists.

## 2. Keep, change, remove

**Keep (port into the new engine)**
- The shortest-path judge logic (step validation and the BFS/Dijkstra reference).
- The idea of an instrumented grid that counts reads.
- The worker, timeout and respawn pattern.
- `tests/solutions/*.py` and `*.slow.py`, which become reference and negative fixtures for puzzles.
- The warehouse theme, the playback/scrubber UX, and the light/dark theme tokens.
- The interview-mode ideas (timer, tiers, hire signal), reworked to match the new spec.

**Change**
- Brython → **Pyodide** (real CPython compiled to WebAssembly), bundled locally rather than
  loaded from a CDN.
- JS problem modules → **puzzle data files** plus named judge plugins in the engine.
- Variable-name heuristics → **explicit instrumentation** (reads go through the grid object; line
  events come from `sys.settrace`). The name heuristics can stay as optional visual hints.
- Plain JS without a build step → **TypeScript + Vite**. Bundling Pyodide and packaging for
  desktop need a build step anyway.
- `<textarea>` → **CodeMirror 6** (Python mode, works offline).
- `localStorage` → a storage interface, so a Steam Cloud save file can sit behind it.

**Remove (only after approval, and archive rather than delete)**
- Most of the 117 problems (linked lists, design classes, string parsing) don't fit "warehouse
  job" puzzles for v1. Proposal: keep the current app working on `master`. Once the slice
  works, move it to `legacy/` on this branch and reskin problems into puzzles one at a time.
- The CDN loading of Python.

## 3. Stack for Steam

What matters most is real Python that is offline, sandboxed and deterministic. Pyodide gives all
three inside any modern web engine, and its sandbox comes from WebAssembly plus a worker. That
points toward a web-based client.

| Option | Real Python | Steam integration | Notes |
|---|---|---|---|
| **Electron + Pyodide** (recommended) | Pyodide in a Worker, the same as the web version | `steamworks.js` (Node addon): achievements, Cloud, overlay | Ships its own Chromium, so it behaves the same on Windows, macOS, Linux and Steam Deck. Large download (~150 MB+), which is fine on Steam. Known issue: the Steam overlay inside Electron needs workarounds, so test it early. Reuses all current web code |
| Tauri + Pyodide | Same | Rust `steamworks` crate | Smaller, but uses the OS webview (WebView2 / WKWebView / WebKitGTK). WebKitGTK on Linux and Deck is the weak spot for WASM performance and consistency. A reasonable fallback if size matters |
| Godot 4 | No maintained embedded CPython for Godot 4. Options are a custom CPython GDExtension or a subprocess | GodotSteam (mature) | Great for game feel, but means a full rewrite plus building and sandboxing native CPython per platform |
| Unity | IronPython is not CPython. pythonnet or a subprocess gives real CPython but no sandbox | Steamworks.NET / Facepunch (mature) | Same rewrite and sandboxing problem as Godot |

**Recommendation:** stay on the web stack, add TypeScript and Vite, swap Brython for Pyodide, and
ship with Electron plus `steamworks.js`. The same engine package then runs in a browser
(for a web demo) and later on mobile (Capacitor), and headless in Node for tests and for
re-verifying leaderboard submissions on a server.

## 4. Running player Python safely and step by step

**Sandbox**
- Pyodide runs in a dedicated Web Worker: no DOM, a memory-only filesystem, and no Node in
  Electron (`contextIsolation`, `nodeIntegration: false`, `sandbox: true`, strict CSP, no
  remote content).
- Block escape hatches before user code runs: remove `js`, `pyodide.ffi`, `pyodide.http`
  and `micropip` from `sys.modules`, and add an import hook that allows only a list of stdlib
  modules (`collections`, `heapq`, `math`, `itertools`, `functools`, `bisect`, `typing`, ...).
- The threat model is mostly "don't hang or break the game" rather than "hostile code". This
  matters more once solutions are shared.

**Infinite loops: two layers**
1. A **deterministic step budget**. `sys.settrace` line events count the "instructions" run.
   Going over the puzzle's limit raises inside Python, so it fails the same way every time and
   shows the line it stopped on.
2. A **wall-clock watchdog** for what tracing can't see, such as one huge C-level operation
   like `10**10**7`. First use Pyodide's interrupt buffer (`setInterruptBuffer`, which needs
   `SharedArrayBuffer`; Electron can enable cross-origin isolation). If that doesn't stop it,
   `worker.terminate()` and switch to a **pre-warmed spare worker** so a restart is instant.

**Tracking reads**
- Player code receives a `Warehouse`/`Grid` object, not a raw list. Every `grid[r][c]` (and
  any helper such as `grid.neighbors(cell)`) appends `{"k":"read","cell":[r,c],"line":n}` to
  the log and counts toward the "cells read" metric. Reading through the object is the only way
  to get at the data, so the count can't be dodged.
- `sys.settrace` also attaches the current source line to each event, so the editor can
  highlight the running line in sync with the robot.

**Deterministic replay**
- A run produces an **event log**: reads, line markers, `print` output, optional `visited`/`queue`
  snapshots, the return value and the final metrics. The animation is a pure function of
  `(puzzle, log)`. Playback never re-runs the code, so what you watch is exactly what happened.
- To make runs reproducible, set `PYTHONHASHSEED=0`, seed `random` from the puzzle, and stub
  `time`. Then `(engine version, puzzle hash, code)` always produces the same log. That's also
  what later lets a leaderboard server re-run a submission and verify its score.
- Cap the log size. Trace the visible test in full, and count only metrics on hidden tests.

## 5. Engine/UI split and puzzle format

```
engine/            TypeScript, no DOM; runs in browser, worker and Node
  puzzles/         loader + schema validation
  runner/          Pyodide worker, Python harness (instrumented grid, tracer, budgets)
  judge/           plugins: shortest_path, multi_source, weighted, topo_order, knapsack...
  scorer/          correctness gate → reads → robot steps → instructions; medal thresholds
  sim/             (puzzle, log) → frames for animation
game/              Vite UI: editor, canvas renderer, playback, results, interview mode
desktop/           Electron shell (+ steamworks.js in milestone 2)
puzzles/*.json     data: grid, start, goal, rules, tests, judge, thresholds, reveal text
puzzles/solutions/ reference + slow + wrong solutions used by CI
```

An example puzzle file:

```json
{
  "id": "bfs-01", "title": "First route", "pattern": "BFS",
  "reveal": "You just used breadth-first search.",
  "signature": "solve(grid, start, goal) -> list[tuple[int, int]]",
  "brief": "brief.md",
  "rules": {"moves": 4, "wall": 1},
  "judge": "shortest_path",
  "tests": [{"name": "Starter aisle", "visible": true, "map": ["S..#....", "...", "......#G"]},
            {"name": "Walled off", "map": ["..."]}],
  "limits": {"instructions": 200000, "seconds": 5},
  "thresholds": {"reads": {"gold": 60, "silver": 120}, "steps": {"gold": 13}},
  "reference": "solutions/bfs-01.py"
}
```

CI runs every puzzle's reference solution headless (Pyodide in Node). It must pass, and it
can set the default thresholds.

## 6. Milestone 1: vertical slice (one BFS puzzle)

Goal: in the browser (Electron shell included if time allows, no Steam yet), write `solve()` in
CodeMirror, press Run, watch the robot move with read cells highlighted, get a real verdict and a
score, and see "You just used BFS."

Small commits, in this order:
1. Scaffold `engine/` and `game/` with TypeScript, Vite and Vitest. The legacy app stays untouched.
2. Puzzle schema, loader and `puzzles/bfs-01.json` (ported from the current Starter aisle and
   hidden cases), plus reference, slow and wrong solutions.
3. Runner: a Pyodide worker bundled offline, the harness (instrumented grid and tracer), step
   budget, watchdog with a spare worker, and deterministic env. Node tests for: correct, infinite
   loop, exception, forbidden import, and same code giving an identical log.
4. Judge `shortest_path`: port `judgeGrid`, with unit tests for each failure (wrong start,
   diagonal, jump, wall, short, too long, unreachable).
5. Scorer: correctness gate, then reads, robot steps and instructions, mapped to medals.
6. Sim: log → frames (read flash, visited/queue overlay, robot drive) as pure functions with tests.
7. UI: editor, canvas grid renderer (port `drawGrid`), Run/Submit, playback and scrubber, results
   card with pattern reveal.
8. A Playwright end-to-end test of the slice. Optionally, a minimal Electron wrapper to prove
   Pyodide loads offline from disk.

**Done when:** the reference solution earns gold, the brute-force/DFS version passes with a worse
read score, a wrong path fails with a precise reason, and `while True: pass` stops cleanly within
the limit. All of it is covered by automated tests.

**Milestone 2 (sketch):** Electron + `steamworks.js` (achievements, Cloud saves), interview mode
(timer, animation hidden until submit, an "explain your approach" box), and puzzles 2–5 (multi-source
BFS, Dijkstra, topological sort, knapsack) as data files.

## Decisions (approved)
1. "Steps taken" means both robot moves and executed Python lines. Ranking: correctness, then
   reads, then robot moves, then lines executed.
2. "Cells read" counts every read for the score. Distinct cells are shown as an extra stat.
3. The current app moves to `legacy/` once the slice works. All 117 problems are meant to come
   over as puzzles over time. Most map directly to warehouse jobs. Linked lists, design classes
   and text parsing get a looser theme (conveyor chains, "build the warehouse system").
4. Desktop shell: Electron.

## Milestone 1 status

Done:
- Steps 1–8.
- 80 engine tests: runner, sandbox guard rails, watchdog with real worker threads, judge, scorer,
  timeline, and puzzle CI over every solution file.
- 12 end-to-end tests in headless Chromium.
- Done criteria met: the reference earns gold; plain BFS earns silver (it re-reads shelves);
  wrong routes fail with the exact move or length; `while True: pass` stops on the line budget;
  a hang inside one C call is stopped by the watchdog, and the next run uses the warm spare.

Measured on `bfs-01` (all 10 tests):

| Solution | Reads | Distinct | Lines | Result |
|---|---|---|---|---|
| `reference.py` | 567 | 567 | 9,958 | gold |
| `plain.py` | 700 | 567 | 7,078 | silver |
| `slow.py` | 1,599 | 597 | 6,594 | bronze |

Not done yet, first in line for milestone 2:
- **Electron shell.** The optional step 8 item. Loading Pyodide from disk will need a custom
  `app://` protocol that sends the same COOP/COEP headers the Vite server does, because module
  workers and SharedArrayBuffer don't work from `file://`.
- **`visited`/`queue` overlay.** The legacy app guessed these from variable names. The runner
  could record them as optional snapshots in the event log without affecting scoring.
- **Known limits of the guard rails.** They're documented in `harness.py`. Ordering that depends
  on `id()` (sets of custom objects) isn't reproducible across sessions. Class attributes on
  stdlib classes can be monkeypatched within one session. `str.format` can read attributes for
  display. None of these affect grid reads or the judge.

## Milestone 1.5: Electron shell

Added at review, before more puzzle content, to retire the desktop risks early. Details are in
[`desktop/README.md`](../desktop/README.md).

| Requirement | Status |
|---|---|
| Custom protocol with isolation headers; SharedArrayBuffer and the interrupt work in Electron | Done and tested. `app://game/`, `crossOriginIsolated === true`, and Stop interrupts a regex blow-up in under 0.7 s without replacing the worker |
| contextIsolation, no nodeIntegration (including workers), sandbox, strict CSP | Done and tested. A probe runs Pyodide with no guard rails under the game's origin and CSP, and can't reach Node, Electron, the page, host files, host environment or the network |
| Pyodide bundled offline; cold-start time | Done. No request leaves `app://`. Median of 3 launches here: window 0.3 s, Python ready 2.6 s, first run judged 2.8 s (was 3.1 s / 3.2 s before deferring the spare worker) |
| steamworks.js with app ID 480; overlay | Wired up, and tested to degrade cleanly without Steam. **The overlay itself is unverified**: it needs a machine running the Steam client (manual steps in `desktop/README.md`) |

Container-only caveat: the tests here run Electron as root with `--no-sandbox`, because
Chromium won't start its OS sandbox as root. On a normal user account the OS sandbox stays on,
and `app.enableSandbox()` applies.

## Removing `legacy/`: the gate

`legacy/` can go once the new game covers what it does. Today it covers 1 of 117 problems and
none of the extra features, so this isn't proposed yet. Removal will be proposed when all of
these hold:

1. **Problems.** Every legacy problem is a puzzle file with its reference, slow and wrong
   solutions passing puzzle CI. Each legacy `tests/solutions/<id>.py` and `<id>.slow.py` is
   ported or deliberately retired, with the reason recorded.
2. **Views.** The new renderer handles every input kind the legacy views do: grid, belt,
   array, intervals, graph, tree, linked list and speed.
3. **Judges.** Every legacy `check()` has an engine judge with unit tests, including design
   problems (classes driven by a list of operations).
4. **Modes.** Tiers and unlocks, the timed mock interview with a hire signal (interview mode in
   the new spec), and the topic filter.
5. **Tools.** The floor/input editor for custom levels, or a decision to drop it.
6. **Brute-force detection.** Every problem where legacy flags a slow solution has thresholds
   that grade it below gold.

Then `legacy/` is deleted in one commit, and the history keeps it.

## Milestone 2: puzzles 2–5 and interview mode

Done:
- **Puzzle kinds.** The engine went from "grid in, route out" to kinds: `grid_route`,
  `weighted_route`, `grid_distances`, `job_order` and `cart`. Each is one module that parses
  tests, builds arguments and judges answers. The harness tracks reads of lists (`deps`, `items`)
  as well as grids, and the timeline and views are generic over tracked arguments.
- **Four new puzzles**, each with reference, plain, slow and wrong solutions, data generated and
  cross-checked in plain CPython, and thresholds set from measured totals:

  | Puzzle | Reads: reference / plain / slow | What the wrong solutions do |
  |---|---|---|
  | Nearest charger (multi-source BFS) | 461 / 1,201 / 1,898 | BFS from the first charger only; Manhattan distance |
  | Wet floors (Dijkstra) | 319 / 1,535 / 12,117 | Plain BFS (fewest moves); greedy cheapest-step walk |
  | Job dependencies (topological sort) | 144 / 288 / 11,266 | Returns a partial order for a loop; number order |
  | Packing a cart (0/1 knapsack) | 62 / 7,173 / 4,436 | Greedy by value per weight; reuses items. Brute force runs out of steps |

- **Interview mode** (`engine/src/interview/session.ts` plus the game UI): time limit, explain
  first (12+ words; the editor is locked until then), Run shows pass or fail only, Submit or
  timeout gives a report: a hire signal from correctness, medal, whether the explanation named
  the approach (the puzzle's `keywords`), and time. Sessions survive a reload. Past reports are
  kept in local storage (`interviews`).

Tests: 156 engine (including puzzle CI over all five puzzles), 28 browser end-to-end, 21 Electron.

Notes:
- The keyword check is deliberately simple (whole-word matches against a list). It rewards
  naming the approach; it doesn't judge whether the explanation is right.
- One planned "wrong" solution for Wet floors, stopping when the goal is first pushed rather
  than popped, turned out to be correct here, because cost is paid for entering a cell. It was
  replaced by a greedy walk.

## Design system: Floor Tape

Chosen after two review rounds: https://claude.ai/artifact/ANX3pJP1qjivznUeheyVBt (directions) and the
system itself at https://claude.ai/artifact/SVpe1EDKmboYcor1jQ9yD1 (both private to the owner unless shared).

- Direction: Floor Tape (warehouse floor markings) with Control Room's rule that color only
  appears when it means something.
- Picks: hazard-stripe shelves, an orange route, the robot with eyes (also the Steam icon), and
  the theme following the system setting (Night shift dark, Day shift light).
- Safeguards that came with the picks: the route and crash red differ by about 2:1 in lightness,
  so a crash always draws its X; below 24px cells, shelves use denser stripes.
- Applied to the game and the desktop shell: tokens generated into `game/src/theme.css`,
  bundled fonts, the design system's components, and all three views redrawn to its floor rules.

## Milestone 3: campaign, new puzzle types, playtest builds

- **New puzzle kind, `answer`:** each test stores its inputs and the expected output, which
  `puzzles/tools/fill_expect.py` computes by running the reference solution. Answers are compared
  exact, unordered, as unordered groups, or as floats, with `expectAny` for ties. Inputs can be
  read-tracked lists, trees (reading `node.val/left/right` counts) or grids. Views: array (can mark
  the returned index), intervals, tree, network, and the floor.
- **21 puzzles in seven chapters** (`puzzles/campaign.json`). Six were written to prove each new
  view; ten more were written in parallel by helper agents and then checked: puzzle CI, stored
  answers against the reference, and a read of every brief.
- **Campaign rules:** every bay in an open chapter is open, and half a chapter opens the next.
  There's a warehouse map, and settings for theme, Open every bay (playtests), Copy progress report
  (for tester feedback) and Reset progress.
- **Installers:** `npm run package` and the "Playtest installers" GitHub workflow (Windows NSIS,
  macOS DMG, Linux AppImage). Electron fuses are on (no run-as-node, no NODE_OPTIONS or inspector
  flags, ASAR integrity, load only from ASAR). Packaged builds start Steam only with
  `MOVIN_STEAM_APP_ID`. The Linux AppImage was built and launched here: Python ready in 3.2 s, and
  the binary refuses to run as Node.

Known limits:
- **Medals can't separate some complexities at these sizes.** In Heaviest parcels, a solution that
  sorts everything earns gold too, because a sort reads each weight once and Python's built-in
  sort runs no counted lines.
- **On a few puzzles, plain solutions get silver on reads alone,** because their line counts are
  close to the reference's.
- **The installer tooling has a moderate advisory** (`minimatch` denial of service, via
  electron-builder). It's build-time only, on our own files, and doesn't ship to players.
- **Installers are unsigned;** testers see an OS warning the first time (`docs/PLAYTEST.md`).
