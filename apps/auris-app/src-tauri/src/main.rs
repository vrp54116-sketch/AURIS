#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! Desktop entry (macOS). Mobile uses the library target (`lib.rs`
//! `run()` via `tauri::mobile_entry_point`); both share `app.rs`.

mod android_bridge;
mod app;
mod bridge;
#[cfg(target_os = "macos")]
mod hub;

fn main() {
    app::run();
}
