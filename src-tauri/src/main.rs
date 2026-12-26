#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, PhysicalPosition, WindowEvent,
};

fn toggle_menubar_window(app: &tauri::AppHandle, click_pos: Option<PhysicalPosition<f64>>) {
    if let Some(win) = app.get_webview_window("menubar") {
        if win.is_visible().unwrap_or(false) {
            let _ = win.hide();
        } else {
            if let Some(pos) = click_pos {
                let x = (pos.x - 190.0).max(12.0) as i32;
                let y = (pos.y + 8.0) as i32;
                let _ = win.set_position(PhysicalPosition::new(x, y));
            }
            let _ = win.show();
            let _ = win.set_focus();
        }
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let open_main = MenuItem::with_id(app, "open_main", "Open Clarity", true, None::<&str>)?;
            let toggle_widget =
                MenuItem::with_id(app, "toggle_widget", "Menu Bar Widget", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Clarity", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&toggle_widget, &open_main, &quit])?;

            let icon = Image::from_bytes(include_bytes!("../icons/icon.png"))?;

            TrayIconBuilder::new()
                .icon(icon)
                .menu(&menu)
                .show_menu_on_left_click(false)
                .tooltip("Clarity — Personal Workspace")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open_main" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "toggle_widget" => toggle_menubar_window(app, None),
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

            // Auto-hide the menu bar popover when clicking outside it
            if let Some(menubar_win) = app.get_webview_window("menubar") {
                let win_clone = menubar_win.clone();
                menubar_win.on_window_event(move |event| {
                    if let WindowEvent::Focused(false) = event {
                        let _ = win_clone.hide();
                    }
                });
            }

            // On macOS, closing the main window hides it so the Menu Bar widget stays alive
            if let Some(main_win) = app.get_webview_window("main") {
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
