fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "finish_window_close",
            "pick_library_file",
            "save_library_file",
        ]),
    ))
    .expect("failed to build PromptLab");
}
