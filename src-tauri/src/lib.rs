//! Desktop shell for the simulator. The whole app is the static web build in
//! `../dist`; this crate only opens a window and handles file downloads
//! (CSV/JSON exports), which embedded webviews do not save on their own.

use std::path::PathBuf;

use tauri::webview::DownloadEvent;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

/// Picks a free path in `dir` for `name`, adding " (2)", " (3)"… if needed.
fn unique_path(dir: &PathBuf, name: &str) -> PathBuf {
    let candidate = dir.join(name);
    if !candidate.exists() {
        return candidate;
    }
    let (stem, ext) = match name.rfind('.') {
        Some(i) if i > 0 => (&name[..i], &name[i..]),
        _ => (name, ""),
    };
    (2..)
        .map(|n| dir.join(format!("{stem} ({n}){ext}")))
        .find(|p| !p.exists())
        .expect("unbounded range always yields a free name")
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let downloads = app
                .path()
                .download_dir()
                .or_else(|_| app.path().home_dir())
                .unwrap_or_else(|_| PathBuf::from("."));

            WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Simulador de Conducta · Samay")
                .inner_size(1280.0, 820.0)
                .min_inner_size(900.0, 600.0)
                .center()
                .on_download(move |_webview, event| {
                    if let DownloadEvent::Requested { destination, .. } = event {
                        // The webview proposes a file name (from the link's
                        // `download` attribute); save it in the Downloads folder.
                        let name = destination
                            .file_name()
                            .map(|n| n.to_string_lossy().into_owned())
                            .filter(|n| !n.is_empty())
                            .unwrap_or_else(|| "datos.csv".into());
                        let _ = std::fs::create_dir_all(&downloads);
                        *destination = unique_path(&downloads, &name);
                    }
                    true
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the desktop app");
}
