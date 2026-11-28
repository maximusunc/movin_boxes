# Playtesting Movin Boxes

How to build installers, what to send testers, and how to collect what they find.

## Build the installers

**Easiest: on GitHub, no setup.**

1. Push the branch to GitHub.
2. Open the repo's **Actions** tab, then **Playtest installers**, then **Run workflow**, and pick the branch.
3. It takes about 15 minutes. When the run finishes, download the three artifacts from the run page:
   - `movin-boxes-windows`: an `.exe` installer;
   - `movin-boxes-macos`: a `.dmg`;
   - `movin-boxes-linux`: an `.AppImage`.

**On your own computer** (builds for that computer's OS):

```sh
npx npm@11 install
node node_modules/electron/install.js
npm run package
```

The installers land in `desktop/release/`.

## What testers need to know

The builds aren't code-signed, which costs money and needs a developer account. The operating system will warn the first time:

- **Windows:** "Windows protected your PC". Click **More info**, then **Run anyway**.
- **macOS:** "can't be opened because Apple cannot check it". Right-click the app in Applications, choose **Open**, then **Open** again. On recent macOS you may need System Settings, then Privacy & Security, then **Open Anyway**.
- **Linux:** make the AppImage executable (`chmod +x Movin-Boxes-*.AppImage`), then run it.

The game works offline. It doesn't need Steam, and doesn't start Steam even if it's installed.

## What to ask testers

Send them the installer and something like:

> Play for 30–60 minutes, as far as you get. Then open **Settings**, click **Copy progress report**, and paste it into your reply with answers to:
> 1. Would you pay for this on Steam? If so, roughly how much?
> 2. Where did you get stuck, bored, or confused?
> 3. Did the replay (watching your reads, then the robot) help you understand your code?
> 4. If you've done coding interviews: did this feel like useful practice? Did you try Interview mode?
> 5. Anything that looked broken.

The progress report lists each bay with the medal and read count, recent mock interviews, and whether they used the desktop app.

**Settings → Open every bay** unlocks the whole campaign. It's useful if you want testers to try later chapters without playing through.

## Go / no-go signals

Strong signals to go ahead:

- testers keep playing past chapter 2 without being asked;
- they replay puzzles for better medals;
- they say they'd pay.

Weak signals:

- people stop at the first hard puzzle;
- the replay doesn't register;
- the warehouse framing reads as a thin skin on homework.

## Known limits of these builds

- Saves are stored per computer, in the app's data folder; they don't move between computers.
- There's no auto-update: send a new installer for each round.
- Steam features (achievements, cloud saves, overlay) are off until there's a Steam app ID.
