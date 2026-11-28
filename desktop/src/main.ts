// Electron main process for the Steam build.
//
// Security model:
// - The game is served from app://game/ (a privileged custom scheme), never file://, with
//   cross-origin isolation and a strict CSP on every response (see files.ts).
// - Every renderer is sandboxed with context isolation and no Node, in pages and workers.
// - Any request that isn't app://game/ is cancelled, so the game works offline and can't
//   reach the network or the file system even if player code gets at Pyodide's JS bridge.
// - Navigation, new windows, <webview> and permission requests are all refused.
import { app, BrowserWindow, ipcMain, nativeTheme, protocol, session, type WebContents } from "electron";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HOST, isAllowedUrl, ORIGIN, resolveRequest, SCHEME, SECURITY_HEADERS, WINDOW_BG } from "./files.ts";
import { initSteam, openOverlay, steamStatus } from "./steam.ts";

const here = dirname(fileURLToPath(import.meta.url));
const DEV = !app.isPackaged;
const GAME_DIR = DEV ? join(here, "../../game/dist") : join(process.resourcesPath, "game");
// Steam: development builds use Valve's Spacewar test app (480). Packaged builds (playtests) start
// Steam only when MOVIN_STEAM_APP_ID is set, so testers who run Steam aren't shown "playing Spacewar".
const STEAM_APP_ID = process.env.MOVIN_STEAM_APP_ID ? Number(process.env.MOVIN_STEAM_APP_ID) : DEV ? 480 : null;

// Test hook, development builds only: serve an extra folder at app://game/__probe/ so the
// security tests can run their own pages under the same origin, headers and CSP as the game.
const PROBE_DIR = DEV ? process.env.MOVIN_PROBE_DIR : undefined;
const ROOTS: Array<readonly [string, string]> = [...(PROBE_DIR ? [["/__probe/", PROBE_DIR] as const] : []), ["/", GAME_DIR]];

/** Requests the shell refused, for tests and diagnostics. */
const blocked: string[] = [];
(globalThis as Record<string, unknown>).__movinBlocked = blocked;

// Must happen before "ready": a standard, secure scheme behaves like https for the web
// platform (origins, workers, fetch, SharedArrayBuffer with isolation headers).
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }
]);
// Sandbox every renderer process. The one exception is when the OS sandbox has been switched
// off on the command line (--no-sandbox, needed when running as root in containers and CI):
// enableSandbox() would force it back on for child processes and they would crash. Each window
// still sets sandbox: true, so renderers keep Electron's sandboxed preload and no Node.
if (!app.commandLine.hasSwitch("no-sandbox")) app.enableSandbox();
if (STEAM_APP_ID) initSteam(STEAM_APP_ID);  // before "ready": enabling the overlay adds Chromium switches

function serveGame(): void {
  protocol.handle(SCHEME, async request => {
    const r = resolveRequest(request.url, ROOTS);
    if (!r.ok) return new Response(null, { status: r.status, headers: SECURITY_HEADERS });
    try {
      const body = await readFile(r.file);
      return new Response(body, { status: 200, headers: { ...SECURITY_HEADERS, "Content-Type": r.contentType } });
    } catch {
      return new Response(null, { status: 404, headers: SECURITY_HEADERS });
    }
  });
}

function lockDownSession(): void {
  const ses = session.defaultSession;
  ses.webRequest.onBeforeRequest((details, callback) => {
    const ok = isAllowedUrl(details.url, DEV);
    if (!ok) blocked.push(details.url);
    callback({ cancel: !ok });
  });
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);
}

function lockDownContents(contents: WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-navigate", (event, url) => { if (!url.startsWith(ORIGIN + "/")) event.preventDefault(); });
  contents.on("will-redirect", (event, url) => { if (!url.startsWith(ORIGIN + "/")) event.preventDefault(); });
  contents.on("will-attach-webview", event => event.preventDefault());
}

/** IPC is answered only for the game's own top frame. */
function fromGame(event: Electron.IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url ?? "";
  return url.startsWith(ORIGIN + "/") && event.senderFrame === event.sender.mainFrame;
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 900, minHeight: 600,
    title: "Movin Boxes",
    // The theme's page background, so there's no flash before the game paints. Follows the
    // system setting like the game does: Night shift when dark, Day shift when light.
    backgroundColor: nativeTheme.shouldUseDarkColors ? WINDOW_BG.night : WINDOW_BG.day,
    icon: join(here, "../assets/icon.png"),
    show: false,
    webPreferences: {
      preload: join(here, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      spellcheck: false,
      devTools: DEV
    }
  });
  win.once("ready-to-show", () => win.show());
  void win.loadURL(`${ORIGIN}/${process.env.MOVIN_START_PATH ?? "index.html"}`);
  return win;
}

app.on("web-contents-created", (_e, contents) => lockDownContents(contents));

app.whenReady().then(() => {
  serveGame();
  lockDownSession();
  // No Steam status at all when Steam is off for this build, so the game hides the indicator.
  ipcMain.handle("steam:status", e => (fromGame(e) && STEAM_APP_ID ? steamStatus() : null));
  ipcMain.handle("steam:overlay", e => (fromGame(e) ? openOverlay() : false));
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on("window-all-closed", () => app.quit());

export { HOST };
