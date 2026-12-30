# Durniti Desktop · Tauri 2

An unofficial launcher for [Call of Durniti](https://callofdurniti.com/). Not affiliated with or endorsed by the game's creator, Ornob Barua. MIT covers the launcher only. The original chevron icon is in ui/icon.svg. No game code, assets or offline game are bundled.

## Install

Extract one GitHub Actions artifact for your OS. Packages are unsigned. Use only a build you trust.

- Windows x64 runs the NSIS setup EXE. Requires WebView2 Evergreen.
- macOS arm64 uses the inner ZIP. Extract and move `callofdurniti-launcher.app` to Applications. Gatekeeper may block unsigned apps.
- Debian/Ubuntu x64 uses `sudo apt install ./callofdurniti-launcher_*.deb` in the extracted folder.
- Fedora x64 uses `sudo dnf install ./callofdurniti-launcher-*.rpm`.
- Linux AppImage uses `chmod +x ./callofdurniti-launcher_*.AppImage && ./callofdurniti-launcher_*.AppImage`. FUSE may be required.

Run `callofdurniti-launcher` after installing the DEB or RPM. Installing the new DEB with apt replaces the old `durniti-desktop` package. The Windows executable is `callofdurniti-launcher.exe`. The window title stays **Durniti Desktop**. The application identifier and web storage key are unchanged. Keep your existing app data when upgrading.

## Use

Move the unlocked pointer to the top edge for the window bar. It stays visible in the launcher menu and hides when you move back into the game. In fullscreen, use F11 or the bar’s fullscreen control to return to a movable window. Drag the title to move, double-click to maximize or restore, or use the minimize, maximize, fullscreen and close buttons.

The popup scrolls independently and reopens at the top. With it closed the game receives the original wheel event. In supported game menus with a single overflowing list, scrolling over the adjacent static area also moves the list. This depends on the game’s page structure.

F2 releases standard pointer lock and opens the menu. Set F1–F9 in Settings. F11 toggles fullscreen. Resume and click in the game to recapture. Drag the button to reposition. Settings and position use the game origin's local storage. The optional desktop return button appears on focus loss where supported. Drag its edge. Always-on-top depends on the desktop and is disabled on Wayland.

Leaving the window or switching away opens the menu by default. Matches keep running. A captured cursor cannot cross the window edge. Copy an invite by entering the room code from the game. The link is selectable if clipboard access fails. The initial screen offers retry after 25 seconds or when offline.

## Graphics card (Linux)

The menu lists the detected cards under **Graphics card · next launch**. Automatic changes nothing. A chosen card is saved in `~/.config/callofdurniti-launcher/gpu` and applied on the next start with `DRI_PRIME` (Mesa) or NVIDIA PRIME render offload. WebKitGTK may still ignore it, and it hides the real renderer name, so the launcher cannot confirm which card draws the game. Compare FPS to check. If the game does not load, the next start goes back to Automatic. For a blank window, run `callofdurniti-launcher --gpu=auto`.

**Stop flickering · next launch** sets `WEBKIT_DISABLE_DMABUF_RENDERER=1`, which helps with some drivers, mostly NVIDIA, and may cost some performance. To try it once from a terminal: `WEBKIT_DISABLE_DMABUF_RENDERER=1 callofdurniti-launcher`.

## Differences from Electron

- Uses WebView2, WKWebView or WebKitGTK. System runtime versions, GPU choice, background throttling and WebGL availability vary. Smaller downloads do not prove higher FPS or lower memory use.
- Potato mode leaves fullscreen and requests a 960 × 540 logical window. This reduces viewport size on larger displays. DPI and the game's adaptive Three.js renderer determine the drawing buffer. No forced render scale or upscaling. FPS estimates animation callbacks, not GPU frames.
- WebKitGTK exposes pointer lock permission. WKWebView's pointer lock delegate is private. Capture can fail on Mac or some Linux desktops. The game may use its own fallback. F2 cannot undo a game-managed software capture. OS shortcuts can intercept keys.
- WebView2 and WebKitGTK support native output mute. WKWebView has no equivalent public mute here. Mac audio can continue. The menu reports missing mute. Voice input is denied.
- Linux can fall back to software rendering or lack WebGL2. For a blank NVIDIA window try launching from a terminal with `WEBKIT_DISABLE_DMABUF_RENDERER=1 ./your.AppImage` if your WebKit supports it. This workaround may cost performance. Update drivers and WebKitGTK first.
- The overlay uses a closed shadow root in the game page, not an isolated Electron view. Page changes or fullscreen elements may cover it. The game origin can invoke only fixed launcher controls, including quit. No filesystem or shell capability is granted. Other HTTP(S) pages open externally. Downloads and permission prompts other than pointer lock are denied. No gameplay or network interception.

## Develop

Install stable Rust, Node 24 for the build CLI and [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). See .github/workflows/desktop.yml for Ubuntu build packages. From the repository root run:

```sh
npx -y @tauri-apps/cli@2.13.1 icon ui/icon.svg
cargo test --locked --manifest-path src-tauri/Cargo.toml
npx -y @tauri-apps/cli@2.13.1 dev
```

For Linux packages run `npx -y @tauri-apps/cli@2.13.1 build --bundles deb,rpm,appimage -- --locked`. CI builds all three platforms without publishing.
