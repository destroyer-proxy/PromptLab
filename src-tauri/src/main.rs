#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod library_files;

use tauri::{Manager, WebviewWindow, WindowEvent};

#[tauri::command]
fn finish_window_close(window: WebviewWindow) -> Result<(), String> {
    window.destroy().map_err(|error| error.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            finish_window_close,
            library_files::pick_library_file,
            library_files::save_library_file
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if let Some(webview) = window.get_webview_window(window.label()) {
                    // Dispatch synchronously so the editor can veto this request.
                    if webview
                        .eval(
                            "if (window.dispatchEvent(new Event('promptlab:close-request', { cancelable: true }))) {
                                window.__TAURI__.core.invoke('finish_window_close');
                            }",
                        )
                        .is_ok()
                    {
                        api.prevent_close();
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("failed to run PromptLab");
}
