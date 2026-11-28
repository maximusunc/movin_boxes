// Steam integration through steamworks.js. Optional: if Steam isn't running (or the native
// module can't load), the game still runs and reports why.
import { createRequire } from "node:module";

export interface SteamStatus {
  connected: boolean;
  appId?: number;
  playerName?: string;
  onSteamDeck?: boolean;
  /** Why Steam isn't connected. */
  reason?: string;
}

type Steamworks = typeof import("steamworks.js");
type SteamClient = ReturnType<Steamworks["init"]>;

let client: SteamClient | null = null;
let status: SteamStatus = { connected: false, reason: "Steam hasn't been started yet." };

/**
 * Connects to the running Steam client. Must be called before the app is ready, because
 * enabling the overlay adds Chromium switches (in-process GPU, no direct composition) and a
 * per-frame repaint so the overlay can draw over the window.
 */
export function initSteam(appId: number): SteamStatus {
  try {
    const steamworks = createRequire(import.meta.url)("steamworks.js") as Steamworks;
    client = steamworks.init(appId);
    steamworks.electronEnableSteamOverlay();
    status = {
      connected: true,
      appId: client.utils.getAppId(),
      playerName: client.localplayer.getName(),
      onSteamDeck: client.utils.isSteamRunningOnSteamDeck()
    };
  } catch (err) {
    client = null;
    const msg = err instanceof Error ? err.message : String(err);
    status = { connected: false, reason: "Steam isn't running or didn't accept the app ID (" + msg + ")." };
  }
  return status;
}

export function steamStatus(): SteamStatus {
  return status;
}

/** Opens the Steam overlay on the achievements page. Returns false if Steam isn't connected. */
export function openOverlay(): boolean {
  if (!client) return false;
  client.overlay.activateDialog(6 /* overlay.Dialog.Achievements */);
  return true;
}
