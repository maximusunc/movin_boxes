// Generates game/src/theme.css from design/tokens.json (the Floor Tape design system's tokens).
//   node design/build-css.mjs          write the file
//   node design/build-css.mjs --check  fail if the file is out of date (run by npm test)
//
// The game follows the system setting: Night shift (dark) unless the OS prefers light, and
// <html data-theme="night|day"> forces one.
import { readFileSync, writeFileSync } from "node:fs";

const ROOT = new URL("..", import.meta.url);
const OUT = new URL("game/src/theme.css", ROOT);
const t = JSON.parse(readFileSync(new URL("design/tokens.json", ROOT), "utf8"));

const value = v => (/^\{[^}]+\}$/.test(v) ? `var(--${v.slice(1, -1)})` : v);
const colors = theme => t.color.tokens.map(k => `  --${k.name}: ${value(k.value[theme] ?? k.value.night)};`).join("\n");
const other = ["spacing", "radius", "size"].flatMap(f => t[f].tokens.map(k => `  --${k.name}: ${k.value};`)).join("\n");
const fonts = Object.entries(t.type.families).map(([k, v]) => `  --font-${k}: ${v};`).join("\n");

const css = `/* Floor Tape — generated from design/tokens.json by design/build-css.mjs. Don't edit by hand. */

:root, :root[data-theme="night"] {
${colors("night")}
  color-scheme: dark;
}
@media (prefers-color-scheme: light) {
  :root:not([data-theme="night"]) {
${colors("day").replace(/^/gm, "  ")}
    color-scheme: light;
  }
}
:root[data-theme="day"] {
${colors("day")}
  color-scheme: light;
}
:root {
${other}
${fonts}
}
`;

if (process.argv.includes("--check")) {
  let current = "";
  try { current = readFileSync(OUT, "utf8"); } catch {}
  if (current !== css) { console.error("game/src/theme.css is out of date: run node design/build-css.mjs"); process.exit(1); }
  console.log("theme.css is up to date");
} else {
  writeFileSync(OUT, css);
  console.log("wrote game/src/theme.css");
}
