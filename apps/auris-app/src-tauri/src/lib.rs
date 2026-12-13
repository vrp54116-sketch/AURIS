//! AURIS Tauri library target — required by `tauri android build`
//! (`cargo build --lib`). Desktop entry stays in `main.rs`.

mod android_bridge;
mod app;
mod bridge;
#[cfg(target_os = "macos")]
mod hub;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    app::run();
}
