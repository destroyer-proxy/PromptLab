use std::{
    fs::File,
    io::{Read, Write},
};
use tauri::WebviewWindow;
use tauri_plugin_dialog::DialogExt;

const MAX_IMPORT_BYTES: u64 = 24 * 1024 * 1024;

#[tauri::command]
pub async fn pick_library_file(window: WebviewWindow) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = window
            .dialog()
            .file()
            .set_parent(&window)
            .add_filter("PromptLab JSON", &["json"])
            .blocking_pick_file()
        else {
            return Ok(None);
        };
        let path = path.into_path().map_err(|_| "Unsupported file location.")?;
        let metadata = path
            .metadata()
            .map_err(|_| "Could not inspect the selected file.")?;
        if !metadata.is_file() {
            return Err("Select a regular JSON file.".into());
        }
        if metadata.len() > MAX_IMPORT_BYTES {
            return Err("The import file exceeds 24 MiB.".into());
        }
        let file = File::open(path).map_err(|_| "Could not open the selected file.")?;
        let mut bytes = Vec::new();
        file.take(MAX_IMPORT_BYTES + 1)
            .read_to_end(&mut bytes)
            .map_err(|_| "Could not read the selected file.")?;
        if bytes.len() as u64 > MAX_IMPORT_BYTES {
            return Err("The import file exceeds 24 MiB.".into());
        }
        String::from_utf8(bytes)
            .map(Some)
            .map_err(|_| "The selected file is not UTF-8.".into())
    })
    .await
    .map_err(|_| "The file picker could not finish.")?
}

#[tauri::command]
pub async fn save_library_file(
    window: WebviewWindow,
    filename: String,
    contents: String,
) -> Result<bool, String> {
    let valid_name = filename.starts_with("promptlab-")
        && (filename.ends_with(".json") || filename.ends_with(".txt"))
        && filename.len() <= 80
        && filename
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-'));
    if !valid_name {
        return Err("Invalid suggested filename.".into());
    }
    let extension = if filename.ends_with(".json") {
        "json"
    } else {
        "txt"
    };
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = window
            .dialog()
            .file()
            .set_parent(&window)
            .set_file_name(filename)
            .add_filter("PromptLab data", &[extension])
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let path = path.into_path().map_err(|_| "Unsupported file location.")?;
        let parent = path.parent().ok_or("Invalid destination.")?;
        let mut temporary = tempfile::NamedTempFile::new_in(parent)
            .map_err(|_| "Could not create a temporary file at the selected destination.")?;
        temporary
            .write_all(contents.as_bytes())
            .and_then(|()| temporary.as_file().sync_all())
            .map_err(|_| "Could not write the file. Check available space and permissions.")?;
        temporary
            .persist(path)
            .map_err(|_| "Could not finish saving the file. The destination was not replaced.")?;
        Ok(true)
    })
    .await
    .map_err(|_| "The save dialog could not finish.")?
}
