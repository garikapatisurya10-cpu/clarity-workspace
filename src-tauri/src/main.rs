#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, LogicalPosition, Manager, PhysicalPosition, WebviewWindow, WindowEvent,
};

static PANEL_VISIBLE: AtomicBool = AtomicBool::new(false);
static LAST_BLUR_HIDE_MS: AtomicU64 = AtomicU64::new(0);

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(target_os = "macos")]
mod macos_panel {
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject, Bool};
    use objc2::{define_class, msg_send, ClassType, MainThreadOnly};
    use objc2_app_kit::{
        NSColor, NSPanel, NSWindow, NSWindowCollectionBehavior, NSWindowStyleMask,
    };
    use objc2_foundation::{NSNumber, NSString};
    use tauri::WebviewWindow;

    const POPUP_MENU_WINDOW_LEVEL: isize = 101; // kCGPopUpMenuWindowLevel

    define_class!(
        #[unsafe(super(NSPanel))]
        #[thread_kind = MainThreadOnly]
        #[name = "ClarityMenuBarPanel"]
        struct ClarityMenuBarPanel;

        impl ClarityMenuBarPanel {
            #[unsafe(method(canBecomeKeyWindow))]
            fn can_become_key_window(&self) -> bool {
                true
            }

            #[unsafe(method(canBecomeMainWindow))]
            fn can_become_main_window(&self) -> bool {
                false
            }
        }
    );

    pub fn configure_menubar_panel(win: &WebviewWindow) {
        let Ok(raw_ns_win) = win.ns_window() else {
            return;
        };

        unsafe {
            let obj_ptr = raw_ns_win as *mut AnyObject;
            let panel_cls = ClarityMenuBarPanel::class();
            objc2::ffi::object_setClass(obj_ptr.cast(), (panel_cls as *const AnyClass).cast());

            let panel: &NSPanel = &*(raw_ns_win as *const NSPanel);

            // Non-activating floating panel: never activates NSApp, so menu bar expanders
            // (Ice / Hidden Bar / Bartender) never collapse and full-screen apps stay active.
            let current_mask = panel.styleMask();
            panel.setStyleMask(
                current_mask
                    | NSWindowStyleMask::NonactivatingPanel
                    | NSWindowStyleMask::FullSizeContentView,
            );
            panel.setFloatingPanel(true);
            panel.setBecomesKeyOnlyIfNeeded(false);
            panel.setHidesOnDeactivate(false);

            // Appear across all Spaces and over full-screen applications
            panel.setCollectionBehavior(
                NSWindowCollectionBehavior::CanJoinAllSpaces
                    | NSWindowCollectionBehavior::FullScreenAuxiliary
                    | NSWindowCollectionBehavior::IgnoresCycle,
            );

            // Float cleanly above full-screen windows & menu bar
            panel.setLevel(POPUP_MENU_WINDOW_LEVEL);

            // Fully transparent window surface so rounded card + spring animation never clip
            panel.setOpaque(false);
            let clear = NSColor::clearColor();
            panel.setBackgroundColor(Some(&clear));
            panel.setHasShadow(false);
            panel.setAlphaValue(0.0);
        }

        // Disable WKWebView back/forward swipe navigation & opaque background (no black space)
        let _ = win.with_webview(|webview| unsafe {
            let wk: *mut AnyObject = webview.inner().cast();
            let _: () = msg_send![wk, setAllowsBackForwardNavigationGestures: Bool::NO];
            let no_val: Retained<NSNumber> = NSNumber::new_bool(false);
            let key = NSString::from_str("drawsBackground");
            let _: () = msg_send![wk, setValue: &*no_val, forKey: &*key];
        });
    }

    pub fn show_panel_smoothly(win: &WebviewWindow) {
        let Ok(raw_ns_win) = win.ns_window() else {
            let _ = win.show();
            return;
        };
        unsafe {
            let ns_win: &NSWindow = &*(raw_ns_win as *const NSWindow);
            ns_win.setAlphaValue(0.0);
            // Order front without activating NSApp (preserves menu bar expander & full-screen space)
            ns_win.orderFrontRegardless();
            ns_win.makeKeyWindow();

            // Smooth native opacity fade-in synced with React spring entrance
            let _: () = msg_send![
                objc2::class!(NSAnimationContext),
                beginGrouping
            ];
            let ctx: *mut AnyObject = msg_send![
                objc2::class!(NSAnimationContext),
                currentContext
            ];
            let _: () = msg_send![ctx, setDuration: 0.16_f64];
            let animator: *mut AnyObject = msg_send![ns_win, animator];
            let _: () = msg_send![animator, setAlphaValue: 1.0_f64];
            let _: () = msg_send![
                objc2::class!(NSAnimationContext),
                endGrouping
            ];
        }
    }

    pub fn disable_back_forward_swipe(win: &WebviewWindow) {
        let _ = win.with_webview(|webview| unsafe {
            let wk: *mut AnyObject = webview.inner().cast();
            let _: () = msg_send![wk, setAllowsBackForwardNavigationGestures: Bool::NO];
        });
    }

    pub fn hide_panel_smoothly(win: &WebviewWindow) {
        let Ok(raw_ns_win) = win.ns_window() else {
            let _ = win.hide();
            return;
        };
        unsafe {
            let ns_win: &NSWindow = &*(raw_ns_win as *const NSWindow);
            ns_win.setAlphaValue(0.0);
            ns_win.orderOut(None);
        }
    }

    /// Positions the Menu Bar NSPanel strictly on the macOS screen containing the cursor
    /// (fixing multi-monitor jumps & 1x/2x DPI scaling mismatches between laptop and external displays).
    pub fn position_on_active_screen(
        app: &tauri::AppHandle,
        win: &WebviewWindow,
        has_click: bool,
    ) -> Option<f64> {
        use objc2_foundation::{NSArray, NSPoint, NSRect};

        let raw_ns_win = win.ns_window().ok()?;
        let win_w = 404.0_f64;
        let margin = 10.0_f64;

        unsafe {
            let event_cls = AnyClass::get(c"NSEvent")?;
            let screen_cls = AnyClass::get(c"NSScreen")?;
            let mouse: NSPoint = msg_send![event_cls, mouseLocation];
            let screens: Option<Retained<NSArray<AnyObject>>> = msg_send![screen_cls, screens];
            let screens = screens?;
            if screens.len() == 0 {
                return None;
            }

            // Primary screen (index 0 in NSScreen.screens) defines the Cocoa origin & Tauri top-left Y reference
            let primary_screen = screens.objectAtIndex(0);
            let primary_frame: NSRect = msg_send![&*primary_screen, frame];
            let primary_scale: f64 = msg_send![&*primary_screen, backingScaleFactor];
            let primary_h = primary_frame.size.height;

            // Find the exact NSScreen currently containing the mouse cursor
            let mut active_screen = primary_screen.clone();
            for s in screens.iter() {
                let f: NSRect = msg_send![&*s, frame];
                let in_x = mouse.x >= f.origin.x && mouse.x < f.origin.x + f.size.width;
                let in_y = mouse.y >= f.origin.y && mouse.y < f.origin.y + f.size.height;
                if in_x && in_y {
                    active_screen = s.clone();
                    break;
                }
            }

            let screen_frame: NSRect = msg_send![&*active_screen, frame];
            let visible_frame: NSRect = msg_send![&*active_screen, visibleFrame];
            let active_scale: f64 = msg_send![&*active_screen, backingScaleFactor];

            // Check if tray.rect() lies on this active screen (in logical points)
            let tray_x_on_active: Option<f64> = app
                .tray_by_id("clarity-tray")
                .and_then(|tray| tray.rect().ok().flatten())
                .and_then(|rect| {
                    let scale = if active_scale > 0.0 {
                        active_scale
                    } else if primary_scale > 0.0 {
                        primary_scale
                    } else {
                        2.0
                    };
                    let pos = rect.position.to_logical::<f64>(scale);
                    let size = rect.size.to_logical::<f64>(scale);
                    let cx = pos.x + size.width / 2.0;
                    let cy_cocoa = primary_h - (pos.y + size.height / 2.0);
                    let on_x = cx >= screen_frame.origin.x
                        && cx <= screen_frame.origin.x + screen_frame.size.width;
                    let on_y = cy_cocoa >= screen_frame.origin.y
                        && cy_cocoa <= screen_frame.origin.y + screen_frame.size.height;
                    if on_x && on_y {
                        Some(cx)
                    } else {
                        None
                    }
                });

            let anchor_x = if let Some(tx) = tray_x_on_active {
                // Dead-center on our tray icon on this screen
                tx
            } else if has_click {
                // Clicked on a secondary display where macOS didn't report tray.rect() for this screen:
                // anchor directly at the clicked mouse X on this screen!
                mouse.x
            } else {
                // Option+C pressed on a screen without our tray rect: neatly anchor top-right of active screen
                screen_frame.origin.x + screen_frame.size.width - (win_w / 2.0) - 16.0
            };

            let min_x = screen_frame.origin.x + margin;
            let max_x = screen_frame.origin.x + screen_frame.size.width - win_w - margin;
            let target_x = (anchor_x - win_w / 2.0).clamp(min_x, max_x.max(min_x));

            // Top Y in Cocoa coordinates: just below this screen's menu bar
            let screen_top = screen_frame.origin.y + screen_frame.size.height;
            let visible_top = visible_frame.origin.y + visible_frame.size.height;
            let top_y = if visible_top < screen_top - 4.0 {
                visible_top - 1.0
            } else {
                // Full-screen or auto-hidden menu bar fallback
                screen_top - 26.0
            };

            let ns_win: &NSWindow = &*(raw_ns_win as *const NSWindow);
            let _: () = msg_send![ns_win, setFrameTopLeftPoint: NSPoint::new(target_x, top_y)];

            let arrow_x = (anchor_x - target_x).clamp(32.0, win_w - 32.0);
            Some(arrow_x)
        }
    }
}

fn position_menubar_window(
    app: &tauri::AppHandle,
    win: &WebviewWindow,
    click_pos: Option<PhysicalPosition<f64>>,
) -> f64 {
    #[cfg(target_os = "macos")]
    {
        if let Some(arrow_x) =
            macos_panel::position_on_active_screen(app, win, click_pos.is_some())
        {
            return arrow_x;
        }
    }

    let scale = win.scale_factor().unwrap_or(2.0);
    let win_w = 404.0;
    let margin = 10.0;
    let mut arrow_x = win_w / 2.0;

    let tray_anchor: Option<(f64, f64)> = app
        .tray_by_id("clarity-tray")
        .and_then(|tray| tray.rect().ok().flatten())
        .map(|rect| {
            let pos = rect.position.to_logical::<f64>(scale);
            let size = rect.size.to_logical::<f64>(scale);
            (pos.x + size.width / 2.0, pos.y + size.height)
        });

    let anchor = tray_anchor.or_else(|| click_pos.map(|p| (p.x / scale, (p.y / scale).max(24.0))));

    if let Some((anchor_x, anchor_bottom_y)) = anchor {
        let mut target_x = anchor_x - (win_w / 2.0);
        let target_y = (anchor_bottom_y + 1.0).max(24.0);

        if let Ok(Some(monitor)) = win.current_monitor() {
            let m_pos = monitor.position();
            let m_size = monitor.size();
            let min_x = (m_pos.x as f64 / scale) + margin;
            let max_x = ((m_pos.x as f64 + m_size.width as f64) / scale) - win_w - margin;
            target_x = target_x.clamp(min_x, max_x.max(min_x));
        } else {
            target_x = target_x.max(margin);
        }

        arrow_x = (anchor_x - target_x).clamp(32.0, win_w - 32.0);
        let _ = win.set_position(LogicalPosition::new(target_x, target_y));
    }

    arrow_x
}

fn show_menubar(
    app: &tauri::AppHandle,
    win: &WebviewWindow,
    click_pos: Option<PhysicalPosition<f64>>,
) {
    let arrow_x = position_menubar_window(app, win, click_pos);
    PANEL_VISIBLE.store(true, Ordering::SeqCst);
    let _ = win.emit("menubar-open", serde_json::json!({ "arrowX": arrow_x }));

    #[cfg(target_os = "macos")]
    macos_panel::show_panel_smoothly(win);

    #[cfg(not(target_os = "macos"))]
    {
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn hide_menubar(win: &WebviewWindow) {
    PANEL_VISIBLE.store(false, Ordering::SeqCst);
    let _ = win.emit("menubar-close", ());

    #[cfg(target_os = "macos")]
    macos_panel::hide_panel_smoothly(win);

    #[cfg(not(target_os = "macos"))]
    {
        let _ = win.hide();
    }
}

fn toggle_menubar_window(app: &tauri::AppHandle, click_pos: Option<PhysicalPosition<f64>>) {
    if let Some(win) = app.get_webview_window("menubar") {
        // Avoid reopen race when clicking the tray icon blurs the open panel moments before Click fires
        let elapsed_since_blur = now_ms().saturating_sub(LAST_BLUR_HIDE_MS.load(Ordering::SeqCst));
        if elapsed_since_blur < 220 {
            return;
        }

        if PANEL_VISIBLE.load(Ordering::SeqCst) {
            hide_menubar(&win);
        } else {
            show_menubar(app, &win, click_pos);
        }
    }
}

#[tauri::command]
fn close_menubar(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("menubar") {
        hide_menubar(&win);
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct UpdateCheckResult {
    current_version: String,
    latest_version: String,
    has_update: bool,
    download_url: Option<String>,
    release_url: Option<String>,
    notes: String,
}

fn parse_semver(v: &str) -> (u64, u64, u64) {
    let clean = v.trim().trim_start_matches('v');
    let mut parts = clean.split('.').map(|p| p.parse::<u64>().unwrap_or(0));
    (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    )
}

#[tauri::command]
fn check_for_updates(app: tauri::AppHandle) -> Result<UpdateCheckResult, String> {
    let current_version = app.package_info().version.to_string();
    let api_url =
        "https://api.github.com/repos/garikapatisurya10-cpu/clarity-workspace/releases/latest";

    let output = std::process::Command::new("/usr/bin/curl")
        .args([
            "-fsSL",
            "-H",
            "Accept: application/vnd.github+json",
            "-H",
            "User-Agent: Clarity-Desktop-Updater",
            api_url,
        ])
        .output()
        .map_err(|e| format!("Failed to reach GitHub Releases: {e}"))?;

    if !output.status.success() {
        return Err("No published releases found yet. Push to main to publish the first release.".into());
    }

    let body: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Invalid release metadata: {e}"))?;

    let tag = body
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or(&current_version);
    let latest_version = tag.trim_start_matches('v').to_string();
    let release_url = body
        .get("html_url")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let notes = body
        .get("body")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let download_url = body
        .get("assets")
        .and_then(|a| a.as_array())
        .and_then(|assets| {
            assets.iter().find_map(|asset| {
                let name = asset.get("name")?.as_str()?;
                if name.ends_with(".tar.gz") {
                    asset.get("browser_download_url")?.as_str().map(|s| s.to_string())
                } else {
                    None
                }
            })
        });

    let has_update = parse_semver(&latest_version) > parse_semver(&current_version)
        && download_url.is_some();

    Ok(UpdateCheckResult {
        current_version,
        latest_version,
        has_update,
        download_url,
        release_url,
        notes,
    })
}

#[tauri::command]
fn install_update(app: tauri::AppHandle, download_url: String) -> Result<(), String> {
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, download_url);
        return Err("In-app update is currently supported on macOS.".into());
    }

    #[cfg(target_os = "macos")]
    {
        const ALLOWED_PREFIX: &str =
            "https://github.com/garikapatisurya10-cpu/clarity-workspace/releases/download/";
        if !download_url.starts_with(ALLOWED_PREFIX) || !download_url.ends_with(".tar.gz") {
            return Err("Untrusted update URL rejected.".into());
        }

        // Resolve the currently running Clarity.app bundle path
        let exe_path =
            std::env::current_exe().map_err(|e| format!("Cannot locate app binary: {e}"))?;
        let app_bundle = exe_path
            .parent() // MacOS
            .and_then(|p| p.parent()) // Contents
            .and_then(|p| p.parent()) // Clarity.app
            .ok_or_else(|| "Unable to locate Clarity.app bundle".to_string())?;

        if app_bundle.extension().and_then(|e| e.to_str()) != Some("app") {
            return Err(
                "In-app update only runs from an installed Clarity.app bundle.".into(),
            );
        }

        let tmp_dir = std::env::temp_dir().join("clarity-updater");
        let _ = std::fs::remove_dir_all(&tmp_dir);
        std::fs::create_dir_all(&tmp_dir)
            .map_err(|e| format!("Failed to create temp directory: {e}"))?;

        let archive_path = tmp_dir.join("Clarity-update.tar.gz");
        let dl = std::process::Command::new("/usr/bin/curl")
            .args([
                "-fsSL",
                "-o",
                archive_path.to_str().unwrap_or("/tmp/Clarity-update.tar.gz"),
                &download_url,
            ])
            .status()
            .map_err(|e| format!("Download failed: {e}"))?;
        if !dl.success() {
            return Err("Failed to download update archive.".into());
        }

        let extract = std::process::Command::new("/usr/bin/tar")
            .args([
                "-xzf",
                archive_path.to_str().unwrap_or(""),
                "-C",
                tmp_dir.to_str().unwrap_or(""),
            ])
            .status()
            .map_err(|e| format!("Extraction failed: {e}"))?;
        if !extract.success() {
            return Err("Failed to extract Clarity.app from archive.".into());
        }

        let new_app = tmp_dir.join("Clarity.app");
        if !new_app.exists() {
            return Err("Update archive did not contain Clarity.app.".into());
        }

        // Remove quarantine attribute so macOS launches the updated app smoothly
        let _ = std::process::Command::new("/usr/bin/xattr")
            .args(["-dr", "com.apple.quarantine", new_app.to_str().unwrap_or("")])
            .status();

        // Swap bundle and relaunch via a detached shell script after this process exits
        let target_str = app_bundle.to_string_lossy().replace('\'', "'\\''");
        let source_str = new_app.to_string_lossy().replace('\'', "'\\''");
        let tmp_str = tmp_dir.to_string_lossy().replace('\'', "'\\''");
        let pid = std::process::id();

        let script = format!(
            "while kill -0 {pid} 2>/dev/null; do sleep 0.15; done; \
             rm -rf '{target_str}' && mv '{source_str}' '{target_str}' && \
             rm -rf '{tmp_str}' && open -n '{target_str}'"
        );

        std::process::Command::new("/bin/sh")
            .args(["-c", &script])
            .spawn()
            .map_err(|e| format!("Failed to schedule relaunch: {e}"))?;

        app.exit(0);
        Ok(())
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalLlmStatus {
    available: bool,
    provider: String,
    endpoint: String,
    active_model: String,
    models: Vec<String>,
    message: String,
}

fn probe_openai_models(base_url: &str) -> Option<Vec<String>> {
    let models_url = format!("{}/v1/models", base_url.trim_end_matches('/'));
    let output = std::process::Command::new("/usr/bin/curl")
        .args(["-fsS", "--max-time", "2", &models_url])
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let parsed: serde_json::Value = serde_json::from_slice(&output.stdout).ok()?;
    let models: Vec<String> = parsed
        .get("data")
        .and_then(|d| d.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|m| m.get("id").and_then(|v| v.as_str()).map(|s| s.to_string()))
                .filter(|id| !id.to_lowercase().contains("embed"))
                .collect()
        })
        .unwrap_or_default();
    Some(models)
}

fn base_url_from_endpoint(endpoint: &str) -> Option<String> {
    let trimmed = endpoint.trim();
    if !trimmed.starts_with("http://127.0.0.1:") && !trimmed.starts_with("http://localhost:") {
        return None;
    }
    if let Some(idx) = trimmed.find("/v1/") {
        Some(trimmed[..idx].to_string())
    } else {
        Some(trimmed.trim_end_matches('/').to_string())
    }
}

#[tauri::command]
fn detect_local_llm(preferred_endpoint: String) -> LocalLlmStatus {
    let mut candidates: Vec<(&str, String)> = Vec::new();
    if let Some(base) = base_url_from_endpoint(&preferred_endpoint) {
        let provider = if base.contains(":11434") {
            "Ollama"
        } else if base.contains(":1234") {
            "LM Studio"
        } else {
            "Local LLM"
        };
        candidates.push((provider, base));
    }
    for (provider, base) in [
        ("LM Studio", "http://127.0.0.1:1234".to_string()),
        ("Ollama", "http://127.0.0.1:11434".to_string()),
    ] {
        if !candidates.iter().any(|(_, b)| b == &base) {
            candidates.push((provider, base));
        }
    }

    for (provider, base) in candidates {
        if let Some(models) = probe_openai_models(&base) {
            let active_model = models.first().cloned().unwrap_or_default();
            let endpoint = format!("{base}/v1/chat/completions");
            if active_model.is_empty() {
                return LocalLlmStatus {
                    available: false,
                    provider: provider.to_string(),
                    endpoint,
                    active_model: String::new(),
                    models,
                    message: format!(
                        "{provider} server is running, but no chat model is loaded. Load a model in {provider}."
                    ),
                };
            }
            return LocalLlmStatus {
                available: true,
                provider: provider.to_string(),
                endpoint,
                active_model: active_model.clone(),
                models,
                message: format!("Connected to {provider} ({active_model})"),
            };
        }
    }

    // Check if LM Studio or Ollama is installed on this laptop
    let home = std::env::var("HOME").unwrap_or_default();
    let has_lms = std::path::Path::new(&format!("{home}/.lmstudio/bin/lms")).exists()
        || std::path::Path::new("/Applications/LM Studio.app").exists();
    let has_ollama = std::path::Path::new("/opt/homebrew/bin/ollama").exists()
        || std::path::Path::new("/usr/local/bin/ollama").exists()
        || std::path::Path::new("/Applications/Ollama.app").exists();

    let message = if has_lms {
        "LM Studio is installed, but its local server is OFF. Open LM Studio → Developer → Start Server (or run `lms server start`).".to_string()
    } else if has_ollama {
        "Ollama is installed, but its server is not running. Open Ollama or run `ollama serve`.".to_string()
    } else {
        "No local LLM found on this laptop. Install LM Studio or Ollama to use offline Smart Notes AI.".to_string()
    };

    LocalLlmStatus {
        available: false,
        provider: "None".to_string(),
        endpoint: preferred_endpoint,
        active_model: String::new(),
        models: Vec::new(),
        message,
    }
}

#[tauri::command]
fn ask_local_llm(endpoint: String, model: String, prompt: String) -> Result<String, String> {
    let detected = detect_local_llm(endpoint.clone());
    if !detected.available {
        return Err(detected.message);
    }

    let resolved_endpoint = detected.endpoint;
    let resolved_model = if model.trim().is_empty() {
        detected.active_model
    } else {
        model.trim().to_string()
    };

    let mut payload = serde_json::json!({
        "messages": [
            {
                "role": "system",
                "content": "You are Clarity Smart Notes assistant. Reply with a concise, direct answer (1-2 short sentences max, plain text, no markdown)."
            },
            {
                "role": "user",
                "content": prompt
            }
        ],
        "temperature": 0.2,
        "max_tokens": 140
    });

    if !resolved_model.is_empty() {
        payload["model"] = serde_json::Value::String(resolved_model);
    }

    let body_str = serde_json::to_string(&payload)
        .map_err(|e| format!("Failed to encode LLM request: {e}"))?;

    let output = std::process::Command::new("/usr/bin/curl")
        .args([
            "-fsS",
            "--max-time",
            "25",
            "-X",
            "POST",
            "-H",
            "Content-Type: application/json",
            "-d",
            &body_str,
            &resolved_endpoint,
        ])
        .output()
        .map_err(|e| format!("Could not reach local LLM server: {e}"))?;

    if !output.status.success() {
        return Err(
            "Local LLM rejected the request. Make sure a chat model is loaded in LM Studio or Ollama."
                .into(),
        );
    }

    let parsed: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Invalid LLM response: {e}"))?;

    parsed
        .get("choices")
        .and_then(|c| c.as_array())
        .and_then(|arr| arr.first())
        .and_then(|first| first.get("message"))
        .and_then(|msg| msg.get("content"))
        .and_then(|content| content.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Empty response from local LLM.".into())
}

#[cfg(target_os = "macos")]
fn upscale_small_image_for_ocr(
    data: &objc2_foundation::NSData,
) -> Option<objc2::rc::Retained<objc2_foundation::NSData>> {
    use objc2::msg_send;
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2_foundation::{NSDictionary, NSPoint, NSRect, NSSize, NSString};

    unsafe {
        let img_cls = AnyClass::get(c"NSImage")?;
        let img_alloc: *mut AnyObject = msg_send![img_cls, alloc];
        let img_ptr: *mut AnyObject = msg_send![img_alloc, initWithData: data];
        let img = Retained::from_raw(img_ptr)?;
        let size: NSSize = msg_send![&*img, size];
        if size.width <= 0.0 || size.height <= 0.0 {
            return None;
        }
        // Only upscale small screenshots/snippets (< 900px wide or < 260px tall)
        if size.width >= 900.0 && size.height >= 260.0 {
            return None;
        }

        let scale = if size.height < 100.0 { 3.0_f64 } else { 2.0_f64 };
        let new_w = (size.width * scale).round().max(1.0);
        let new_h = (size.height * scale).round().max(1.0);
        let new_size = NSSize::new(new_w, new_h);

        let rep_cls = AnyClass::get(c"NSBitmapImageRep")?;
        let rep_alloc: *mut AnyObject = msg_send![rep_cls, alloc];
        let cs_name = NSString::from_str("NSCalibratedRGBColorSpace");
        let rep_ptr: *mut AnyObject = msg_send![
            rep_alloc,
            initWithBitmapDataPlanes: std::ptr::null_mut::<*mut u8>(),
            pixelsWide: new_w as isize,
            pixelsHigh: new_h as isize,
            bitsPerSample: 8_isize,
            samplesPerPixel: 4_isize,
            hasAlpha: objc2::runtime::Bool::YES,
            isPlanar: objc2::runtime::Bool::NO,
            colorSpaceName: &*cs_name,
            bytesPerRow: 0_isize,
            bitsPerPixel: 0_isize
        ];
        let rep = Retained::from_raw(rep_ptr)?;

        let ctx_cls = AnyClass::get(c"NSGraphicsContext")?;
        let _: () = msg_send![ctx_cls, saveGraphicsState];
        let ctx: Option<Retained<AnyObject>> =
            msg_send![ctx_cls, graphicsContextWithBitmapImageRep: &*rep];
        if let Some(ctx_obj) = ctx {
            let _: () = msg_send![ctx_cls, setCurrentContext: &*ctx_obj];
            // NSImageInterpolationHigh = 3
            let _: () = msg_send![&*ctx_obj, setImageInterpolation: 3_usize];
            let dst = NSRect::new(NSPoint::new(0.0, 0.0), new_size);
            let src = NSRect::new(NSPoint::new(0.0, 0.0), size);
            // NSCompositingOperationCopy = 1
            let _: () = msg_send![
                &*img,
                drawInRect: dst,
                fromRect: src,
                operation: 1_usize,
                fraction: 1.0_f64
            ];
            let _: () = msg_send![&*ctx_obj, flushGraphics];
        }
        let _: () = msg_send![ctx_cls, restoreGraphicsState];

        let empty_props: Retained<NSDictionary<NSString, AnyObject>> = NSDictionary::new();
        // NSBitmapImageFileTypePNG = 4
        let png_data: Option<Retained<objc2_foundation::NSData>> =
            msg_send![&*rep, representationUsingType: 4_usize, properties: &*empty_props];
        png_data
    }
}

#[cfg(target_os = "macos")]
fn vision_ocr_pass(
    handler: &objc2::runtime::AnyObject,
    req_cls: &objc2::runtime::AnyClass,
    recognition_level: isize,
) -> Result<Vec<String>, String> {
    use objc2::msg_send;
    use objc2::rc::Retained;
    use objc2::runtime::{AnyObject, Bool};
    use objc2_foundation::{NSArray, NSError, NSString};

    unsafe {
        let req_alloc: *mut AnyObject = msg_send![req_cls, alloc];
        let req_ptr: *mut AnyObject = msg_send![req_alloc, init];
        let req = Retained::from_raw(req_ptr)
            .ok_or_else(|| "Could not create OCR request.".to_string())?;

        // VNRecognizeTextRequestRevision3 = 3 (latest Neural Engine OCR model on macOS 13+)
        let _: () = msg_send![&*req, setRevision: 3_usize];
        // VNRequestTextRecognitionLevelAccurate = 0
        let _: () = msg_send![&*req, setRecognitionLevel: recognition_level];
        // Detect even small UI text cleanly
        let _: () = msg_send![&*req, setMinimumTextHeight: 0.0_f32];
        // Disable dictionary autocorrection so alphanumeric codes/version numbers stay exact
        let _: () = msg_send![&*req, setUsesLanguageCorrection: Bool::NO];
        let en_us = NSString::from_str("en-US");
        let langs = NSArray::from_slice(&[&*en_us]);
        let _: () = msg_send![&*req, setRecognitionLanguages: &*langs];

        let req_ref: &AnyObject = &req;
        let requests = NSArray::from_slice(&[req_ref]);

        let mut err_ptr: *mut NSError = std::ptr::null_mut();
        let ok: Bool = msg_send![handler, performRequests: &*requests, error: &mut err_ptr];
        if !ok.as_bool() {
            return Err("Apple Vision OCR failed to process the image.".into());
        }

        let results: Option<Retained<NSArray<AnyObject>>> = msg_send![&*req, results];
        let mut lines: Vec<String> = Vec::new();
        if let Some(obs_array) = results {
            for obs in obs_array.iter() {
                let cands: Option<Retained<NSArray<AnyObject>>> =
                    msg_send![&*obs, topCandidates: 1_usize];
                if let Some(cands_arr) = cands {
                    if let Some(first) = cands_arr.iter().next() {
                        let ns_str: Option<Retained<NSString>> = msg_send![&*first, string];
                        if let Some(s) = ns_str {
                            let txt = s.to_string();
                            if !txt.trim().is_empty() {
                                lines.push(txt);
                            }
                        }
                    }
                }
            }
        }
        Ok(lines)
    }
}

#[cfg(target_os = "macos")]
fn vision_ocr_nsdata(data: &objc2_foundation::NSData) -> Result<String, String> {
    use objc2::msg_send;
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2_foundation::{NSDictionary, NSString};

    let upscaled = upscale_small_image_for_ocr(data);
    let ocr_data: &objc2_foundation::NSData = upscaled.as_deref().unwrap_or(data);

    unsafe {
        let handler_cls = AnyClass::get(c"VNImageRequestHandler")
            .ok_or_else(|| "Vision framework unavailable on this macOS version.".to_string())?;
        let req_cls = AnyClass::get(c"VNRecognizeTextRequest")
            .ok_or_else(|| "VNRecognizeTextRequest unavailable.".to_string())?;

        let empty_opts: Retained<NSDictionary<NSString, AnyObject>> = NSDictionary::new();
        let handler_alloc: *mut AnyObject = msg_send![handler_cls, alloc];
        let handler_ptr: *mut AnyObject =
            msg_send![handler_alloc, initWithData: ocr_data, options: &*empty_opts];
        let handler = Retained::from_raw(handler_ptr)
            .ok_or_else(|| "Could not decode image data for OCR.".to_string())?;

        let lines = vision_ocr_pass(&handler, req_cls, 0_isize)?;

        let joined = lines.join("\n").trim().to_string();
        if joined.is_empty() {
            return Err("No text or numbers detected in the pasted image.".into());
        }
        Ok(joined)
    }
}

#[tauri::command]
async fn ocr_clipboard_image() -> Result<Option<String>, String> {
    #[cfg(not(target_os = "macos"))]
    {
        return Ok(None);
    }

    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            use objc2_app_kit::{NSPasteboard, NSPasteboardTypePNG, NSPasteboardTypeTIFF};

            let pb = NSPasteboard::generalPasteboard();
            let data = unsafe {
                pb.dataForType(NSPasteboardTypePNG)
                    .or_else(|| pb.dataForType(NSPasteboardTypeTIFF))
            };

            let Some(img_data) = data else {
                return Ok(None);
            };

            vision_ocr_nsdata(&img_data).map(Some)
        })
        .await
        .map_err(|e| format!("OCR task error: {e}"))?
    }
}

#[tauri::command]
async fn ocr_image_base64(base64_image: String) -> Result<String, String> {
    #[cfg(not(target_os = "macos"))]
    {
        let _ = base64_image;
        return Err("Offline Vision OCR is currently supported on macOS.".into());
    }

    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            use objc2::rc::Retained;
            use objc2::runtime::AnyObject;
            use objc2::{msg_send, ClassType};
            use objc2_foundation::{NSData, NSString};

            let ns_b64 = NSString::from_str(base64_image.trim());
            let data: Option<Retained<NSData>> = unsafe {
                let alloc: *mut AnyObject = msg_send![NSData::class(), alloc];
                // NSDataBase64DecodingIgnoreUnknownCharacters = 1
                let ptr: *mut NSData =
                    msg_send![alloc, initWithBase64EncodedString: &*ns_b64, options: 1_usize];
                Retained::from_raw(ptr)
            };
            let data = data.ok_or_else(|| "Could not decode pasted image.".to_string())?;
            vision_ocr_nsdata(&data)
        })
        .await
        .map_err(|e| format!("OCR task error: {e}"))?
    }
}

fn expand_home_path(raw: &str) -> std::path::PathBuf {
    let trimmed = raw.trim();
    if let Some(rest) = trimmed.strip_prefix("~/") {
        if let Ok(home) = std::env::var("HOME") {
            return std::path::PathBuf::from(home).join(rest);
        }
    } else if trimmed == "~" {
        if let Ok(home) = std::env::var("HOME") {
            return std::path::PathBuf::from(home);
        }
    }
    std::path::PathBuf::from(trimmed)
}

fn is_safe_brief_filename(name: &str) -> bool {
    if name.contains('/') || name.contains('\\') || name.contains("..") {
        return false;
    }
    name.starts_with("morning-brief_") && name.ends_with(".html") && name.len() <= 64
}

fn extract_brief_data_json(html: &str) -> Result<String, String> {
    let marker = "id=\"brief-data\"";
    let start_idx = html
        .find(marker)
        .ok_or_else(|| "This HTML file does not contain a `brief-data` JSON block.".to_string())?;
    let after_marker = &html[start_idx + marker.len()..];
    let gt_idx = after_marker
        .find('>')
        .ok_or_else(|| "Malformed `brief-data` script tag.".to_string())?;
    let body = &after_marker[gt_idx + 1..];
    let end_idx = body
        .find("</script>")
        .ok_or_else(|| "Unterminated `brief-data` script tag.".to_string())?;
    let raw_json = body[..end_idx].trim().replace("<\\/", "</");
    Ok(raw_json)
}

#[tauri::command]
async fn list_morning_briefs(folder_path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = expand_home_path(&folder_path);
        if !dir.exists() || !dir.is_dir() {
            return Err(format!(
                "Morning Briefs folder not found at \"{}\". Update the folder path in Settings.",
                dir.display()
            ));
        }
        let manifest_path = dir.join("manifest.json");
        if !manifest_path.exists() {
            return Err(format!(
                "No manifest.json found in \"{}\". Make sure you selected the Morning Briefs folder.",
                dir.display()
            ));
        }
        std::fs::read_to_string(&manifest_path)
            .map_err(|e| format!("Could not read manifest.json: {e}"))
    })
    .await
    .map_err(|e| format!("Task error: {e}"))?
}

#[tauri::command]
async fn read_morning_brief(folder_path: String, file_name: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if !is_safe_brief_filename(&file_name) {
            return Err("Invalid brief filename.".into());
        }
        let dir = expand_home_path(&folder_path);
        let file_path = dir.join(&file_name);
        if !file_path.exists() {
            return Err(format!("Brief file \"{file_name}\" was not found in the folder."));
        }
        let html = std::fs::read_to_string(&file_path)
            .map_err(|e| format!("Could not read {file_name}: {e}"))?;
        extract_brief_data_json(&html)
    })
    .await
    .map_err(|e| format!("Task error: {e}"))?
}

#[tauri::command]
async fn pick_morning_briefs_folder() -> Result<Option<String>, String> {
    #[cfg(not(target_os = "macos"))]
    {
        return Err("Folder picker is available in the macOS desktop app.".into());
    }

    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let output = std::process::Command::new("/usr/bin/osascript")
                .args([
                    "-e",
                    "POSIX path of (choose folder with prompt \"Select your Morning Briefs folder\")",
                ])
                .output()
                .map_err(|e| format!("Could not open folder picker: {e}"))?;
            if !output.status.success() {
                // User cancelled dialog
                return Ok(None);
            }
            let path = String::from_utf8_lossy(&output.stdout)
                .trim()
                .trim_end_matches('/')
                .to_string();
            if path.is_empty() {
                Ok(None)
            } else {
                Ok(Some(path))
            }
        })
        .await
        .map_err(|e| format!("Folder picker error: {e}"))?
    }
}

fn open_menubar_smart_notes(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("menubar") {
        let _ = win.emit("menubar-open-smart-notes", ());
        if !PANEL_VISIBLE.load(Ordering::SeqCst) {
            show_menubar(app, &win, None);
        } else {
            let arrow_x = position_menubar_window(app, &win, None);
            let _ = win.emit("menubar-open", serde_json::json!({ "arrowX": arrow_x }));
            #[cfg(target_os = "macos")]
            macos_panel::show_panel_smoothly(&win);
        }
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            close_menubar,
            check_for_updates,
            install_update,
            detect_local_llm,
            ask_local_llm,
            ocr_clipboard_image,
            ocr_image_base64,
            list_morning_briefs,
            read_morning_brief,
            pick_morning_briefs_folder
        ])
        .setup(|app| {
            // Register global shortcut Option+C (Alt+C) to open Menu Bar directly to Smart Notes
            {
                use tauri_plugin_global_shortcut::{
                    Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState,
                };
                let alt_c = Shortcut::new(Some(Modifiers::ALT), Code::KeyC);
                app.handle().plugin(
                    tauri_plugin_global_shortcut::Builder::new()
                        .with_handler(move |app, shortcut, event| {
                            if shortcut == &alt_c && event.state() == ShortcutState::Pressed {
                                open_menubar_smart_notes(app);
                            }
                        })
                        .build(),
                )?;
                let _ = app.global_shortcut().register(alt_c);
            }

            let open_main = MenuItem::with_id(app, "open_main", "Open Clarity", true, None::<&str>)?;
            let toggle_widget =
                MenuItem::with_id(app, "toggle_widget", "Menu Bar Widget", true, None::<&str>)?;
            let smart_notes = MenuItem::with_id(
                app,
                "open_smart_notes",
                "Smart Notes (⌥C)",
                true,
                None::<&str>,
            )?;
            let quit = MenuItem::with_id(app, "quit", "Quit Clarity", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&toggle_widget, &smart_notes, &open_main, &quit])?;

            let tray_icon = Image::from_bytes(include_bytes!("../icons/tray-icon.png"))?;

            TrayIconBuilder::with_id("clarity-tray")
                .icon(tray_icon)
                .icon_as_template(true)
                .menu(&menu)
                .show_menu_on_left_click(false)
                .tooltip("Clarity — Quick Workspace")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open_main" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "toggle_widget" => toggle_menubar_window(app, None),
                    "open_smart_notes" => open_menubar_smart_notes(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        position,
                        ..
                    } = event
                    {
                        toggle_menubar_window(tray.app_handle(), Some(position));
                    }
                })
                .build(app)?;

            // Configure Menu Bar window as a non-activating floating NSPanel on macOS
            if let Some(menubar_win) = app.get_webview_window("menubar") {
                #[cfg(target_os = "macos")]
                macos_panel::configure_menubar_panel(&menubar_win);

                let win_clone = menubar_win.clone();
                menubar_win.on_window_event(move |event| {
                    if let WindowEvent::Focused(false) = event {
                        if PANEL_VISIBLE.load(Ordering::SeqCst) {
                            LAST_BLUR_HIDE_MS.store(now_ms(), Ordering::SeqCst);
                            hide_menubar(&win_clone);
                        }
                    }
                });
            }

            // On macOS, disable WKWebView back/forward swipe overscroll on main window
            // and hide on close so the Menu Bar widget stays alive
            if let Some(main_win) = app.get_webview_window("main") {
                #[cfg(target_os = "macos")]
                macos_panel::disable_back_forward_swipe(&main_win);

                let win_clone = main_win.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Clarity");
}
