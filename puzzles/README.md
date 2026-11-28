# Puzzles

Each puzzle is a folder with `puzzle.json` (the data the game loads) and `solutions/`. The game
picks up every folder here automatically and orders them by `order`.

## puzzle.json

| Field | Meaning |
|---|---|
| `id`, `order`, `title` | Folder name, position in the puzzle bar, display name |
| `kind` | What's asked for; see below. Decides the arguments, the judge and the view |
| `pattern`, `reveal` | The interview pattern, and the text shown after a solve ("You just used ...") |
| `keywords` | Lower-case words or phrases that show, in interview mode, that the player named the approach |
| `brief` | Markdown shown to the player |
| `entry`, `params`, `starter` | The function to write, its parameters, and the starter code |
| `limits` | `lines`: Python lines per test before the run is stopped. `seconds`: wall-clock limit per submission |
| `thresholds` | Medal thresholds (lower is better) for `reads`, `moves`, `lines`: `{ "gold": n, "silver": n }` |
| `tests` | Test cases; at least one has `"visible": true` (shown, and animated on Run) |

## Kinds

| Kind | Test format | Player gets | Judge checks |
|---|---|---|---|
| `grid_route` | `map`: `.` floor, `#` shelf, `S` robot, `G` goal | `grid` (0/1), `start`, `goal` | A legal route with the fewest moves, or `[]` if unreachable |
| `weighted_route` | `map`: `.` cost 1, `~` wet (cost 5), `1`–`9` that cost, `#` shelf, `S`, `G` | `grid` (costs, -1 shelf), `start`, `goal` | A legal route with the lowest total cost of cells driven onto |
| `grid_distances` | `map`: `.`, `#`, `C` charger | `grid` (0/1), `chargers` | Every cell's moves to the nearest charger; -1 for shelves and unreachable cells |
| `job_order` | `data`: `{ "jobs": n, "deps": [[a, b], ...] }` (a before b) | `n`, `deps` | Every job once, every dependency respected, or `[]` for a loop |
| `cart` | `data`: `{ "items": [[weight, value], ...], "capacity": n }` | `items`, `capacity` | Item indices that fit and have the best total value |

`grid`, `deps` and `items` are read-tracked: every read counts toward the score and is animated.
Route maps can set `"start"` or `"goal"` as `[row, col]` for cases a map can't draw. The loader
(`engine/src/puzzle/load.ts`) lists every problem in a file at once. To add a kind, add a module
in `engine/src/kinds/` and a view in `game/src/views/`.

## Solutions (checked by `engine/test/puzzles.test.ts`)

- `reference.py`: correct and efficient. Must earn **gold**.
- Any other name (`plain.py`, `slow.py`): correct but wasteful. Must pass, **below gold**.
- `wrong-*.py`: a plausible mistake. Must fail at least one test **with a wrong answer**.
- `too-slow-*.py`: the right idea at the wrong complexity. Must **run out of steps**.

Set thresholds from the measured totals: gold just above the reference, silver between the
reference and the wasteful versions.

**Spoiler warning:** `solutions/` folders contain answers.
