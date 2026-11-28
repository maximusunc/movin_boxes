# Desktop shell (Electron)

The Steam build: Electron 45 hosting the game from `game/dist`, plus Steam through
[steamworks.js](https://github.com/ceifa/steamworks.js).

```sh
npx npm@11 install
node node_modules/electron/install.js   # once: downloads the Electron binary (from GitHub)
npm run desktop                         # builds the game and the shell, then opens the app
npm run test:desktop                    # builds, then runs the shell's tests (about 2 minutes)
```

On Linux without a display the tests start Xvfb themselves. If you run as root (containers, CI),
they pass `--no-sandbox`, because Chromium won't start its OS sandbox as root.

## How it's put together

| File | Role |
|---|---|
| `src/main.ts` | Main process: the `app://` protocol, session lockdown, window, IPC, Steam start-up |
| `src/files.ts` | Maps `app://game/...` to files and sets the headers (no Electron imports, unit-tested) |
| `src/preload.cts` | Sandboxed preload. Exposes `movinDesktop.steamStatus()` and `movinDesktop.openSteamOverlay()`, nothing else |
| `src/steam.ts` | steamworks.js: init with the app ID, overlay, status |
| `test/electron.test.ts` | End-to-end tests of the real app (Playwright) |
| `test/probe/` | Test-only page that loads Pyodide *without* the game's guard rails and tries to escape |
| `test/coldstart.test.ts` | Launches the app three times and reports start-up timings |

## Security model

- **Custom protocol, not `file://`.** The game is served from `app://game/` (a standard, secure
  scheme), so module workers, `fetch` and cross-origin isolation behave as on the web.
- **Headers on every response.** COOP `same-origin` and COEP `require-corp`, so
  `SharedArrayBuffer` exists and Stop can interrupt Python without killing the worker. A strict
  CSP: `default-src 'none'`, scripts and workers from `'self'` only, `'wasm-unsafe-eval'` but no
  `eval`, and `connect-src 'self'`. The one loosening is `style-src 'unsafe-inline'`, because
  CodeMirror injects `<style>` elements.
- **Renderer.** `contextIsolation`, `sandbox`, no `nodeIntegration` (including workers and
  subframes), `webSecurity` on, devtools only in development. `app.enableSandbox()` sandboxes
  every renderer, unless the OS sandbox was switched off with `--no-sandbox`.
- **Session.** Every request that isn't `app://game/` is cancelled and logged. Permission
  requests are refused. Navigation away, new windows and `<webview>` are refused.
- **IPC.** Answered only for the game's own top frame.
- **What the tests prove** (`test/electron.test.ts`). With Pyodide's JavaScript bridge fully
  open (the probe skips the game's Python guard rails), Python can't reach `require`, `process`,
  `Buffer`, Electron, the preload API, or the page. `eval` and `Function` are blocked by the CSP.
  The file system is Pyodide's in-memory one (no host files or environment variables). `fetch`
  reaches only the game's own files. The shell's own network filter is tested separately, from
  the main process.

Still to do when packaging (not in this milestone): Electron fuses (`RunAsNode` off,
`EnableNodeOptionsEnvironmentVariable` off, `OnlyLoadAppFromAsar` on, ASAR integrity), code
signing, and `steam_appid.txt` / `restartAppIfNecessary` for the real app ID.

## Steam

The shell calls `init(480)` (Valve's Spacewar test app; override with `MOVIN_STEAM_APP_ID`) and,
if that succeeds, `electronEnableSteamOverlay()`. That adds Chromium switches (in-process GPU,
no direct composition) and a per-frame repaint so the overlay can draw over the window. Without
Steam, the game runs normally and the header says "Steam: not running".

### Checking the overlay (manual)

This can't be automated: it needs the Steam client, and steamworks.js has no "overlay opened"
event.

1. Install Steam, log in, and leave it running.
2. `npm run desktop`. The header should say **Steam: <your name>**. If it says "not running",
   hover over it for the reason.
3. Press **Shift+Tab**, or click **Steam overlay** in the header. The Steam overlay should open
   (the button opens the achievements page for Spacewar).
4. On Linux, and if the overlay doesn't appear elsewhere, add the Electron binary as a
   non-Steam game in your library and launch it from Steam. Steam injects the overlay into games
   it launches.
