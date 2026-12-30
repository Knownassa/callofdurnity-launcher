#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use tauri::{
    webview::{NewWindowResponse, PermissionKind, PermissionResponse},
    LogicalSize, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};

mod gpu;

const GAME: &str = "https://callofdurniti.com/";
fn game_url(url: &Url) -> bool {
    url.origin() == Url::parse(GAME).unwrap().origin()
        && url.username().is_empty()
        && url.password().is_none()
}

fn external(url: &Url) {
    if matches!(url.scheme(), "http" | "https")
        && url.username().is_empty()
        && url.password().is_none()
    {
        let _ = open::that_detached(url.as_str());
    }
}

fn wayland() -> bool {
    cfg!(target_os = "linux")
        && (std::env::var_os("WAYLAND_DISPLAY").is_some()
            || std::env::var("XDG_SESSION_TYPE").as_deref() == Ok("wayland"))
}

fn mute(window: &WebviewWindow, value: bool) -> bool {
    #[cfg(target_os = "linux")]
    {
        use webkit2gtk::WebViewExt;
        return window
            .with_webview(move |view| view.inner().set_is_muted(value))
            .is_ok();
    }
    #[cfg(windows)]
    {
        use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_8;
        use windows_core::Interface;
        let (tx, rx) = std::sync::mpsc::channel();
        let result = window.with_webview(move |view| {
            // WebView2 COM interfaces must stay on the UI thread.
            let ok = unsafe {
                view.controller()
                    .CoreWebView2()
                    .and_then(|core| core.cast::<ICoreWebView2_8>())
                    .and_then(|audio| audio.SetIsMuted(value))
                    .is_ok()
            };
            let _ = tx.send(ok);
        });
        return result.is_ok()
            && rx
                .recv_timeout(std::time::Duration::from_secs(2))
                .unwrap_or(false);
    }
    #[cfg(target_os = "macos")]
    {
        let _ = (window, value);
        false
    }
}

#[tauri::command]
async fn controls(window: WebviewWindow, action: String) -> Result<bool, String> {
    if window.label() != "game" || !window.url().is_ok_and(|u| game_url(&u)) {
        return Err("origin".into());
    }
    let status = window.get_webview_window("status").ok_or("status")?;
    let run = || -> tauri::Result<bool> {
        match action.as_str() {
            "ready" => {
                // The game loaded with the chosen graphics card.
                if let Some(dir) = gpu::dir() {
                    gpu::loaded(&dir);
                }
                status.hide()?;
                window.show()?;
                window.set_focus()?;
                return Ok(!wayland());
            }
            "mute" | "sound" => return Ok(mute(&window, action == "mute")),
            "pin" if !wayland() && !window.is_focused()? => {
                status.eval("document.body.className='pin'")?;
                status.set_fullscreen(false)?;
                status.set_size(LogicalSize::new(56., 56.))?;
                status.set_always_on_top(true)?;
                status.show()?;
            }
            "hide" => status.hide()?,
            "drag" if !window.is_fullscreen()? => window.start_dragging()?,
            "minimize" => window.minimize()?,
            "maximize" => {
                if window.is_fullscreen()? {
                    window.set_fullscreen(false)?;
                    window.maximize()?;
                } else if window.is_maximized()? {
                    window.unmaximize()?;
                } else {
                    window.maximize()?;
                }
            }
            "full" => window.set_fullscreen(true)?,
            "normal" | "small" => {
                window.set_fullscreen(false)?;
                if window.is_maximized()? {
                    window.unmaximize()?;
                }
                let size = if action == "small" {
                    (960., 540.)
                } else {
                    (1200., 760.)
                };
                window.set_size(LogicalSize::new(size.0, size.1))?;
                window.center()?;
            }
            "quit" => window.app_handle().exit(0),
            _ => return Ok(false),
        }
        Ok(true)
    };
    run().map_err(|e| e.to_string())
}

/// Linux graphics settings: the cards, the saved choice and the flicker fix.
/// The last value is None on other systems.
#[tauri::command]
async fn graphics(
    window: WebviewWindow,
    choice: Option<String>,
    flicker: Option<bool>,
) -> Result<(Vec<(String, String)>, String, Option<bool>), String> {
    if window.label() != "game" || !window.url().is_ok_and(|u| game_url(&u)) {
        return Err("origin".into());
    }
    let Some(dir) = gpu::dir().filter(|_| cfg!(target_os = "linux")) else {
        return Ok((Vec::new(), gpu::AUTO.into(), None));
    };
    let cards = gpu::list(gpu::SYS.as_ref());
    if let Some(id) = choice {
        gpu::save(&dir, &id, &cards)?;
    }
    if let Some(on) = flicker {
        gpu::set_flicker_fix(&dir, on)?;
    }
    let names = cards.into_iter().map(|c| (c.id, c.name)).collect();
    Ok((names, gpu::choice(&dir), Some(gpu::flicker_fix(&dir))))
}

#[tauri::command]
async fn local(window: WebviewWindow, action: String) -> Result<(), String> {
    if window.label() != "status" {
        return Err("local".into());
    }
    let game = window.get_webview_window("game").ok_or("game")?;
    match action.as_str() {
        "retry" => game.navigate(Url::parse(GAME).unwrap()),
        "return" => window
            .hide()
            .and_then(|_| game.show())
            .and_then(|_| game.set_focus()),
        "drag" => window.start_dragging(),
        "quit" => {
            window.app_handle().exit(0);
            Ok(())
        }
        _ => return Err("action".into()),
    }
    .map_err(|e| e.to_string())
}

fn main() {
    #[cfg(target_os = "linux")]
    if let Some(dir) = gpu::dir() {
        if std::env::args().any(|a| a == "--gpu=auto") {
            gpu::reset(&dir);
        }
        // Set before GTK and WebKit start any threads or processes.
        for (name, value) in gpu::start(&dir, gpu::SYS.as_ref()) {
            std::env::set_var(name, value);
        }
        if gpu::flicker_fix(&dir) {
            std::env::set_var(gpu::NO_DMABUF.0, gpu::NO_DMABUF.1);
        }
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![controls, graphics, local])
        .setup(|app| {
            WebviewWindowBuilder::new(app, "status", WebviewUrl::App("index.html".into()))
                .title("Durniti Desktop")
                .inner_size(480., 320.)
                .center()
                .decorations(false)
                .on_navigation(|u| {
                    matches!(u.scheme(), "tauri") || u.host_str() == Some("tauri.localhost")
                })
                .on_new_window(|_, _| NewWindowResponse::Deny)
                .build()?;
            let game = WebviewWindowBuilder::new(app, "game", WebviewUrl::External(GAME.parse()?))
                .title("Durniti Desktop")
                .inner_size(1200., 760.)
                .decorations(false)
                .visible(false)
                .fullscreen(true)
                .devtools(false)
                .on_navigation(|u| {
                    if game_url(u) {
                        true
                    } else {
                        external(u);
                        false
                    }
                })
                .on_new_window(|u, _| {
                    external(&u);
                    NewWindowResponse::Deny
                })
                .on_download(|_, _| false)
                .on_permission_request(|_, kind| match kind {
                    PermissionKind::PointerLock => PermissionResponse::Allow,
                    _ => PermissionResponse::Deny,
                })
                .initialization_script(include_str!("overlay.js"))
                .build()?;
            let w = game.clone();
            game.on_window_event(move |event| {
                if let WindowEvent::Focused(focus) = event {
                    let _ = w.eval(if *focus {
                        "window.dispatchEvent(new Event('launcher-focus'))"
                    } else {
                        "window.dispatchEvent(new Event('launcher-blur'))"
                    });
                }
            });
            Ok(())
        })
        .on_window_event(|w, e| {
            if matches!(e, WindowEvent::CloseRequested { .. }) {
                w.app_handle().exit(0)
            }
        })
        .run(tauri::generate_context!())
        .expect("launcher startup");
}

#[test]
fn navigation() {
    assert!(game_url(
        &Url::parse("https://callofdurniti.com/?room=ABC").unwrap()
    ));
    for s in [
        "http://callofdurniti.com",
        "https://callofdurniti.com.evil.org",
        "https://user@callofdurniti.com",
        "https://callofdurniti.com:444",
        "file:///tmp/index.html",
    ] {
        assert!(!game_url(&Url::parse(s).unwrap()));
    }
}
