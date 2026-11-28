# Design: Floor Tape

The game's look is the **Floor Tape** design system. Its full reference (brand book, tokens for
both themes, components with live previews, the floor drawing rules, and the robot mark) is a
design-system artifact, linked from `docs/PLAN.md`. This folder holds the copy the game builds from.

- `tokens.json`: the design system's tokens, copied as published. When the system changes,
  copy its `tokens.json` here.
- `build-css.mjs`: turns the tokens into `game/src/theme.css` (`npm run design:css`).
  `npm test` runs it with `--check` and fails if the CSS is out of date.

The game also carries the system's component stylesheet as `game/src/components.css` (classes
prefixed `mb-`) and the robot mark as `game/src/assets/robot-mark.svg`.

Rules the code follows (details in the reference):

- Color means something: yellow = act or look here, blue = your reads, green and red = verdicts,
  gold/silver/bronze = medals, everything else grey.
- Two themes, Night shift (dark) and Day shift (light). The game follows the system setting;
  `<html data-theme="night|day">` forces one.
- Fonts are bundled (`@fontsource`), never loaded from the network: the Steam build is offline.
- The floor is drawn in a fixed order: labels, shelves with hazard stripes, costly floor, reads,
  chargers, reading now, the answer, goal, route, crash X, robot.
