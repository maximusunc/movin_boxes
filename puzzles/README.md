# Puzzles

Each puzzle is a folder: `puzzle.json` (the data the game loads) and `solutions/`:

- `reference.py`: a correct, efficient solution. CI checks it passes every test.
- `slow.py`: correct but wasteful. It must pass, with a worse score.
- `wrong-*.py`: plausible mistakes. Each must fail, which checks the judge catches them.

Maps use `.` for open floor, `#` for a shelf, `S` for the robot and `G` for the goal. Set
`"start"` or `"goal"` as `[row, col]` for cases a map can't draw (start on the goal).
The loader (`engine/src/puzzle/load.ts`) lists every problem in a file at once.

**Spoiler warning:** `solutions/` folders contain answers.
