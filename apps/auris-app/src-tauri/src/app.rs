//! Shared Tauri builder (desktop macOS + Android phone).
//!
//! - macOS: Keychain vault, bridge ZIP commands, Hub lifecycle
//!   (sidecar spawn/stop, Ollama probe/start, tray, LAN pairing,
//!   Launch-at-Login) — see `hub.rs`.
//! - Android: bridge ZIP commands are registered but unused by the
//!   phone UI; the phone commands (Keystore vault, pinned fetch,
//!   shared text) are the active surface — see `android_bridge.rs`.
//! Least privilege: capabilities grant only `core:default`.

#[cfg(not(target_os = "macos"))]
use crate::android_bridge;
use crate::bridge;

#[cfg(target_os = "macos")]
use crate::hub;

#[cfg(target_os = "macos")]
pub(crate) mod vault {
    use security_framework::passwords::{
        delete_generic_password, get_generic_password, set_generic_password,
    };

    #[cfg(test)]
    pub(crate) const SERVICE: &str = "in.auris.app.test.session-roundtrip";
    #[cfg(not(test))]
    pub(crate) const SERVICE: &str = if cfg!(feature = "smoke-vault") {
        "in.auris.app.smoke"
    } else if cfg!(debug_assertions) {
        "in.auris.app.dev"
    } else {
        "in.auris.app"
    };
    const ACCOUNT: &str = "hub-session-v1";
    const FAILURE: &str = "Mac Keychain unavailable.";

    #[tauri::command]
    pub fn read_session() -> Result<Option<String>, &'static str> {
        match get_generic_password(SERVICE, ACCOUNT) {
            Ok(bytes) => String::from_utf8(bytes).map(Some).map_err(|_| FAILURE),
            Err(e) if e.code() == -25300 => Ok(None), // errSecItemNotFound
            Err(_) => Err(FAILURE),
        }
    }

    #[test]
    #[ignore = "requires a logged-in Mac Keychain, uses a dedicated synthetic item"]
    fn keychain_roundtrip() {
        assert_eq!(read_session().unwrap(), None);
        let fixture = "x".repeat(43);
        save_session(Some(fixture.clone())).unwrap();
        let restored = read_session();
        save_session(None).unwrap();
        assert_eq!(restored.unwrap(), Some(fixture));
        assert_eq!(read_session().unwrap(), None);
    }

    #[tauri::command]
    pub fn save_session(token: Option<String>) -> Result<(), &'static str> {
        match token {
            Some(value) if value.len() == 43 => {
                set_generic_password(SERVICE, ACCOUNT, value.as_bytes()).map_err(|_| FAILURE)
            }
            Some(_) => Err(FAILURE),
            None => match delete_generic_password(SERVICE, ACCOUNT) {
                Ok(()) => Ok(()),
                Err(e) if e.code() == -25300 => Ok(()),
                Err(_) => Err(FAILURE),
            },
        }
    }
}

fn builder() -> tauri::Builder<tauri::Wry> {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.manage(hub::HubState::default());
    #[cfg(target_os = "macos")]
    let builder = builder.setup(move |app| {
        let handle = app.handle().clone();
        if hub::setup_tray(&handle).is_err() {
            eprintln!("AURIS menu bar unavailable. Use Connections to control the Hub.");
        }
        hub::supervise(handle.clone());
        {
            // Normal launch and opted-in Launch-at-Login both start
            // the bundled hub. Ollama detect/start/warm-up happens
            // inside the hub (loopback only, never installed/downloaded).
            let handle2 = handle.clone();
            std::thread::spawn(move || {
                let _ = hub::start_sidecar_pub(&handle2, None);
            });
        }
        Ok(())
    });
    #[cfg(target_os = "macos")]
    let builder = builder.invoke_handler(tauri::generate_handler![
        bridge::installed_platforms,
        vault::read_session,
        vault::save_session,
        bridge::detect_desktop_chrome,
        bridge::select_chrome_app_manually,
        bridge::inspect_extension_archive,
        bridge::save_extension_zip,
        bridge::extract_extension_zip,
        bridge::reveal_in_finder,
        bridge::open_chrome_extensions,
        hub::hub_get_status,
        hub::hub_start,
        hub::hub_restart,
        hub::hub_keep_running,
        hub::hub_stop,
        hub::hub_probe_ollama,
        hub::hub_start_ollama,
        hub::hub_list_lan_addresses,
        hub::hub_validate_lan_addr,
        hub::hub_get_login_item,
        hub::hub_set_login_item,
        hub::hub_lan_status,
        hub::hub_lan_pair_start,
        hub::hub_lan_pair_pending,
        hub::hub_lan_pair_confirm,
        hub::hub_lan_devices,
        hub::hub_lan_revoke_device,
        hub::hub_set_lan_enabled,
    ]);
    #[cfg(not(target_os = "macos"))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        bridge::detect_desktop_chrome,
        bridge::select_chrome_app_manually,
        bridge::inspect_extension_archive,
        bridge::save_extension_zip,
        bridge::extract_extension_zip,
        bridge::reveal_in_finder,
        bridge::open_chrome_extensions,
        android_bridge::installed_platforms,
        android_bridge::phone_vault_encrypt,
        android_bridge::phone_vault_decrypt,
        android_bridge::phone_fetch,
        android_bridge::phone_shared_text,
    ]);
    builder
}

pub fn run() {
    builder()
        .build(tauri::generate_context!())
        .expect("AURIS shell failed")
        .run(|handle, event| {
            #[cfg(target_os = "macos")]
            match event {
                tauri::RunEvent::WindowEvent { label, event: tauri::WindowEvent::CloseRequested { api, .. }, .. }
                    if hub::keep_running() && handle.tray_by_id("auris-hub").is_some() => {
                        use tauri::Manager;
                        if let Some(window) = handle.get_webview_window(&label) {
                            if window.hide().is_ok() { api.prevent_close(); }
                        }
                    }
                tauri::RunEvent::WindowEvent { event: tauri::WindowEvent::Destroyed, .. } => handle.exit(0),
                tauri::RunEvent::Exit => hub::stop_on_exit(handle),
                _ => {}
            }
        });
}
