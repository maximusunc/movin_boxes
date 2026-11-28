# Movin Boxes

A programming puzzle game where the puzzles are interview algorithms in disguise. You write
real Python to run a warehouse robot, the game runs it in a sandbox, animates every cell your
code reads and every move the robot makes, judges the result properly, and scores you on
how little work your code did. After a solve it tells you the pattern you just used
("You just used BFS").

Status: milestone 1, a vertical slice with one BFS puzzle playable end to end. The plan and the
decisions behind it are in [`docs/PLAN.md`](docs/PLAN.md).

## Layout

| Folder | What it is |
|---|---|
| `engine/` | UI-free TypeScript engine: puzzle loader, Python runner (Pyodide), judge, scorer, animation timeline. No DOM, so it runs in the game, in a worker, and headless in Node |
| `engine/src/runner/harness.py` | Runs player code: instrumented grid, line budget, guard rails, JSON results |
| `game/` | The game UI (Vite): CodeMirror editor, canvas floor, playback, results |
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
```

`npm run test:engine` alone is fast (about 10 seconds) and covers the runner, judge, scorer,
timeline, and every puzzle's solution files.

**Spoiler warning:** `puzzles/*/solutions/` and `legacy/tests/solutions/` contain answers.
