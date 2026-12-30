# Durniti Desktop

An **unofficial** desktop launcher for [Call of Durniti](https://callofdurniti.com/). This project is not affiliated with or endorsed by the game's creator, Ornob Barua. The MIT license covers the launcher only. The game stays on its own servers and requires internet access. The tile icon is drawn by icon.js.

## Run

Use Node.js 22 and npm on Windows, macOS or Linux. From the project root run `npm install`, `npm test`, then `npm start`. For an unsigned local package use `npm run package`. Builds go in dist/. For local Linux builds use Ubuntu 24.04 with `sudo apt install rpm`. Newer RPM build directory layouts can break the bundled FPM packager. The workflow builds for the runner architecture and never publishes releases.

## Install a workflow build

Download the appropriate artifact from a successful GitHub Actions run and extract the artifact ZIP. These builds are unsigned. Your OS may warn about them. For Linux, choose one format and run the command from the extracted folder containing that package.

| Platform | Artifact | Install or launch |
| --- | --- | --- |
| Debian / Ubuntu | `launcher-linux-deb` | `sudo apt install ./*.deb` |
| Fedora / compatible RPM systems | `launcher-linux-rpm` | `sudo dnf install ./*.rpm` |
| Linux AppImage | `launcher-ubuntu-24.04` | Ensure FUSE is installed, then run `chmod +x ./*.AppImage && ./*.AppImage` |
| Windows | `launcher-windows-latest` | Run the portable EXE. |
| macOS | `launcher-macos-latest` | Extract the inner ZIP and drag Durniti Desktop into Applications. |

After installing the DEB or RPM, open Durniti Desktop from the applications menu.

## Controls

- **F2** opens the menu and releases pointer lock. Choose F1–F9 in Settings. The selected key is reserved while the launcher is focused. Resume and click in the game to recapture. The game can also use its own software mouse fallback.
- **F11** toggles fullscreen. Drag the green chevrons to move them. Position and settings persist in the Electron user data directory. Green settings are on.
- Losing focus or leaving the window mutes game output and opens the menu by default. **Online matches continue.** Resume explicitly to unmute. A locked pointer cannot cross the edge, so use the release key. The optional desktop button appears while away. Drag its edge and click its center to return. Window managers can suppress always-on-top windows, particularly over exclusive fullscreen or on other macOS Spaces. Disabled in Wayland sessions because global positioning and stacking are unreliable.
- Invite a friend by entering the room code shown in the game. Copy link creates the game's own https://callofdurniti.com/?room=ABC123 format. No match state is read.

## Performance and boundaries

Electron keeps Chromium GPU acceleration enabled by default, requests the high-performance GPU and disables background throttling for the game. Drivers and OS power preferences decide GPU selection. Keeping the game active uses battery even when switched away. Potato mode requests a 75% desktop viewport on each axis at device scale 1 and upscales it. It can soften text or change responsive layout. Three.js adjusts pixel ratio independently, so actual resolution and speed vary. Compare the same scene with FPS enabled before and after. This counts animation callbacks in the game document, not GPU presents or server ticks.

During inspection [the Play site](https://play.callofdurniti.com/) linked to the apex domain for gameplay. The game boot page referenced callofdurniti-files.pages.dev. The game uses WebGL, pointer lock and Web Audio. The launcher leaves subresources and game networking alone. It loads only the game origin as the main remote page, routes other HTTP(S) pages to the system browser and blocks downloads and other protocols. The isolated game preload handles pointer release, edge detection and optional frame counting. The local controls run in a separate view. Permissions beyond pointer lock and fullscreen are denied, including microphone access, so voice input is unavailable.
