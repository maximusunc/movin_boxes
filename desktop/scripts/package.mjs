// Builds installers for this computer's platform (or the ones named), ready to hand to playtesters.
//   npm run package                  installers for this OS
//   npm run package -- --linux       a Linux AppImage (works from any OS with Docker-free tools)
//   npm run package -- --win --mac   cross-building only where electron-builder supports it
//
// Steps: build the game and the shell, stage a clean app folder (shell, game, icon, steamworks.js),
// then run electron-builder on it with the hardened settings below. Output: desktop/release/.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DESKTOP = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(DESKTOP, "..");
const STAGE = join(DESKTOP, ".stage");
const require = createRequire(import.meta.url);
const run = (cmd, args, cwd = ROOT) => execFileSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });

const pkg = JSON.parse(readFileSync(join(DESKTOP, "package.json"), "utf8"));
const electronVersion = JSON.parse(readFileSync(require.resolve("electron/package.json"), "utf8")).version;

console.log("Building the game and the shell…");
run("npm", ["--prefix", "game", "run", "build"]);
run("npx", ["tsc", "-p", "."], DESKTOP);

console.log("Staging the app…");
rmSync(STAGE, { recursive: true, force: true });
mkdirSync(STAGE, { recursive: true });
cpSync(join(DESKTOP, "dist"), join(STAGE, "dist"), { recursive: true, filter: f => !f.endsWith(".map") });
cpSync(join(DESKTOP, "assets"), join(STAGE, "assets"), { recursive: true });
cpSync(join(ROOT, "game", "dist"), join(STAGE, "game"), { recursive: true });
cpSync(dirname(require.resolve("steamworks.js/package.json")), join(STAGE, "node_modules", "steamworks.js"), { recursive: true });
writeFileSync(join(STAGE, "package.json"), JSON.stringify({
  name: "movin-boxes", productName: "Movin Boxes", version: pkg.version, description: "A programming puzzle game.",
  author: "Movin Boxes", desktopName: "movin-boxes.desktop", main: "dist/main.js", type: "module", dependencies: { "steamworks.js": pkg.dependencies["steamworks.js"] }
}, null, 2));

const config = {
  appId: "com.movinboxes.game",
  productName: "Movin Boxes",
  electronVersion,
  directories: { app: STAGE, output: join(DESKTOP, "release") },
  files: ["dist/**", "assets/**", "package.json", "node_modules/steamworks.js/**"],
  extraResources: [{ from: join(STAGE, "game"), to: "game" }],
  asarUnpack: ["node_modules/steamworks.js/**"],   // native module and libsteam_api must be real files
  npmRebuild: false,                                // steamworks.js ships prebuilt N-API binaries
  icon: join(DESKTOP, "assets", "icon.png"),
  artifactName: "Movin-Boxes-${version}-${os}-${arch}.${ext}",
  publish: [],                                      // playtest builds don't auto-update
  // Hardening: the packaged app can't be used as a plain Node runtime or have its code swapped.
  electronFuses: {
    runAsNode: false,
    enableCookieEncryption: true,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
    grantFileProtocolExtraPrivileges: false
  },
  linux: { target: ["AppImage"], category: "Game", syncDesktopName: true },
  win: { target: ["nsis"] },
  nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true },
  mac: { target: ["dmg"], category: "public.app-category.puzzle-games", identity: null }
};
writeFileSync(join(STAGE, "..", ".builder.json"), JSON.stringify(config, null, 2));

console.log("Building installers…");
const platforms = process.argv.slice(2).filter(a => ["--linux", "--win", "--mac"].includes(a));
run("npx", ["electron-builder", "--config", join(DESKTOP, ".builder.json"), "--publish", "never", ...platforms], DESKTOP);
console.log("Done: see desktop/release/");
