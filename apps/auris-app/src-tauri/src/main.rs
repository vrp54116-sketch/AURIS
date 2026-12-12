#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;

#[cfg(target_os = "macos")]
mod vault {
    use security_framework::passwords::{
        delete_generic_password, get_generic_password, set_generic_password,
    };

    #[cfg(test)]
    const SERVICE: &str = "in.auris.app.test.session-roundtrip";
    #[cfg(not(test))]
    const SERVICE: &str = if cfg!(debug_assertions) {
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

fn main() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.invoke_handler(tauri::generate_handler![
        vault::read_session,
        vault::save_session,
        bridge::detect_desktop_chrome,
        bridge::select_chrome_app_manually,
        bridge::inspect_extension_archive,
        bridge::save_extension_zip,
        bridge::extract_extension_zip,
        bridge::reveal_in_finder,
        bridge::open_chrome_extensions
    ]);
    #[cfg(not(target_os = "macos"))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        bridge::detect_desktop_chrome,
        bridge::select_chrome_app_manually,
        bridge::inspect_extension_archive,
        bridge::save_extension_zip,
        bridge::extract_extension_zip,
        bridge::reveal_in_finder,
        bridge::open_chrome_extensions
    ]);
    builder
        .run(tauri::generate_context!())
        .expect("AURIS shell failed");
}
