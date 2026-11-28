// Runs in the sandboxed renderer before the page. Exposes exactly two calls to the game and
// nothing else: no Node, no ipcRenderer, no Electron objects.
// Sandboxed preloads must be CommonJS, hence require().
const { contextBridge, ipcRenderer } = require("electron") as typeof import("electron");

contextBridge.exposeInMainWorld("movinDesktop", {
  steamStatus: () => ipcRenderer.invoke("steam:status"),
  openSteamOverlay: () => ipcRenderer.invoke("steam:overlay")
});
