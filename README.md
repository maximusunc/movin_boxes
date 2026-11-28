# Movin Boxes

A programming puzzle game where the puzzles are interview algorithms in disguise. You write
real Python to run a warehouse robot, the game runs it in a sandbox, animates every cell your
code reads and every move the robot makes, judges the result properly, and scores you on
how little work your code did. After a solve it tells you the pattern you just used
("You just used BFS").

Status: a 21-puzzle campaign in seven chapters, interview mode, and installers for playtesting.
The plan and the decisions behind it are in [`docs/PLAN.md`](docs/PLAN.md); how to build installers
and run a playtest is in [`docs/PLAYTEST.md`](docs/PLAYTEST.md).

| Chapter | Bays | Patterns |
|---|---|---|
| Receiving | Hello, robot · First route | a first loop, BFS |
| Aisles | Nearest charger · Pallet stacks · Biggest stack | multi-source BFS, flood fill |
| Loading dock | Pair of parcels · Find the SKU · Busiest stretch | two pointers, binary search, sliding window |
| Dispatch | Wet floors · Delivery windows · Docks needed · Heaviest parcels | Dijkstra, merging intervals, heaps |
| Back office | Org chart depth · Valid shelf labels · Common manager | tree recursion, BST bounds, LCA |
| Conveyor network | Job dependencies · Conveyor networks · Redundant belt | topological sort, union-find |
| Packing | Packing a cart · Pallet change · Rising stack | dynamic programming |

Every bay in an open chapter is playable; solving half a chapter opens the next. **Interview mode**
(any puzzle): pick 15, 30 or 45 minutes, explain your approach before the editor unlocks, code with
Run showing only pass or fail, then submit for the full replay, the score and a hire signal.

## Layout

| Folder | What it is |
|---|---|
| `engine/` | UI-free TypeScript engine: puzzle loader, puzzle kinds (arguments + judge), Python runner (Pyodide), scorer, animation timeline, interview sessions. No DOM, so it runs in the game, in a worker, and headless in Node |
| `engine/src/runner/harness.py` | Runs player code: instrumented grid, line budget, guard rails, JSON results |
| `game/` | The game UI (Vite): CodeMirror editor, a canvas view per puzzle kind, playback, results, interview mode |
| `design/` | The Floor Tape design tokens and the script that turns them into the game's CSS; see [`design/README.md`](design/README.md) |
| `puzzles/` | Puzzle data files plus reference, slow and wrong solutions; see [`puzzles/README.md`](puzzles/README.md) |
| `desktop/` | Electron shell for the Steam build: `app://` protocol, security lockdown, steamworks.js; see [`desktop/README.md`](desktop/README.md) |
| `legacy/` | The original Aisle Runner web app with 117 problems, kept working while its problems become puzzles |
| `docs/` | Plan and design notes |

## Develop

Use npm 11 (npm 10 fails to resolve this dependency tree):

```sh
npx npm@11 install
npx playwright install chromium   # once, for the end-to-end tests
npm run dev                       # the game at http://localhost:5173
node node_modules/electron/install.js   # once, for the desktop app
npm run desktop                   # the game in the Electron shell
npm test                          # engine tests, then a build and end-to-end tests
npm run test:desktop              # the Electron shell's tests
npm run typecheck
npm run build                     # game/dist, fully offline (Pyodide is bundled)
npm run package                   # installers for this OS in desktop/release/ (see docs/PLAYTEST.md)
npm run measure -- <puzzle-id>    # every solution file of a puzzle through the engine, with totals
```

`npm run test:engine` alone is fast (about 10 seconds) and covers the runner, judge, scorer,
timeline, and every puzzle's solution files.

**Spoiler warning:** `puzzles/*/solutions/` and `legacy/tests/solutions/` contain answers.
