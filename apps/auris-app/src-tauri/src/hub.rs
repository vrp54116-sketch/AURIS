//! AURIS Hub lifecycle (Stage 11): starts/stops the bundled Python
//! sidecar, probes readiness, manages Ollama detect/start (never
//! install/download), the opted-in LAN listener address, and
//! Launch-at-Login (explicit consent only). No privileged access.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpStream, ToSocketAddrs};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::Manager;

pub const HUB_PORT: u16 = 48731;
pub const LAN_PORT: u16 = 48732;

#[derive(Default)]
pub struct HubState {
    pub child: Mutex<Option<Child>>,
    pub started_at: Mutex<Option<Instant>>,
    pub lan_addr: Mutex<Option<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HubStatus {
    pub running: bool,
    pub pid: Option<u32>,
    pub port: u16,
    pub health: Option<String>,
    pub sidecar_path: Option<String>,
    pub lan_enabled: bool,
    pub lan_addr: Option<String>,
    pub ollama_version: Option<String>,
    pub ollama_state: String,
    pub model_status: String,
    pub started_at_epoch_ms: Option<u128>,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OllamaProbe {
    pub found: bool,
    pub binary_path: Option<String>,
    pub version: Option<String>,
    pub running: bool,
    pub state: String,
    pub detail: String,
}

fn hub_data_dir() -> PathBuf {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("~"));
    home.join("Library/Application Support/AURIS/Hub")
}

fn tcp_reachable(host: &str, port: u16, timeout: Duration) -> bool {
    let addr = format!("{host}:{port}");
    let mut addrs = match addr.to_socket_addrs() {
        Ok(a) => a,
        Err(_) => return false,
    };
    match addrs.next() {
        Some(socket_addr) => TcpStream::connect_timeout(&socket_addr, timeout).is_ok(),
        None => false,
    }
}

/// Minimal HTTP GET against the loopback hub (no external crates).
fn http_get_loopback(path: &str, timeout: Duration) -> Result<String, String> {
    let mut stream = TcpStream::connect_timeout(
        &"127.0.0.1:48731".parse().map_err(|e: std::net::AddrParseError| e.to_string())?,
        timeout,
    )
    .map_err(|e| format!("Hub not reachable: {e}"))?;
    stream.set_read_timeout(Some(timeout)).ok();
    stream.set_write_timeout(Some(timeout)).ok();
    let req = format!(
        "GET {path} HTTP/1.1\r\nHost: 127.0.0.1:48731\r\nConnection: close\r\nAccept: application/json\r\n\r\n"
    );
    stream
        .write_all(req.as_bytes())
        .map_err(|e| format!("Hub request failed: {e}"))?;
    let mut buf = String::new();
    stream
        .read_to_string(&mut buf)
        .map_err(|e| format!("Hub response read failed: {e}"))?;
    let body = buf
        .split("\r\n\r\n")
        .nth(1)
        .unwrap_or("")
        .to_string();
    Ok(body)
}

fn http_get_ollama(path: &str, timeout: Duration) -> Result<String, String> {
    let mut stream = TcpStream::connect_timeout(
        &"127.0.0.1:11434".parse().map_err(|e: std::net::AddrParseError| e.to_string())?,
        timeout,
    )
    .map_err(|e| format!("Ollama not reachable: {e}"))?;
    stream.set_read_timeout(Some(timeout)).ok();
    let req = format!(
        "GET {path} HTTP/1.1\r\nHost: 127.0.0.1:11434\r\nConnection: close\r\nAccept: application/json\r\n\r\n"
    );
    stream
        .write_all(req.as_bytes())
        .map_err(|e| format!("Ollama request failed: {e}"))?;
    let mut buf = String::new();
    stream
        .read_to_string(&mut buf)
        .map_err(|e| format!("Ollama response read failed: {e}"))?;
    Ok(buf.split("\r\n\r\n").nth(1).unwrap_or("").to_string())
}

fn sidecar_candidates(app: &tauri::AppHandle) -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Ok(res) = app.path().resource_dir() {
        out.push(res.join("auris-hub"));
        out.push(res.join("binaries/auris-hub"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            out.push(dir.join("auris-hub"));
            out.push(dir.join("../Resources/auris-hub"));
        }
    }
    // Dev fallback: the PyInstaller output in the workspace.
    if let Some(proj) = std::env::var_os("AURIS_REPO") {
        out.push(PathBuf::from(proj).join("backend/dist-sidecar/auris-hub/auris-hub"));
    }
    if let Ok(manifest) = std::env::var("CARGO_MANIFEST_DIR") {
        let m = PathBuf::from(manifest);
        out.push(m.join("binaries/auris-hub-aarch64-apple-darwin"));
        out.push(m.join("../../backend/dist-sidecar/auris-hub/auris-hub"));
    }
    out
}

fn find_sidecar(app: &tauri::AppHandle) -> Option<PathBuf> {
    sidecar_candidates(app).into_iter().find(|p| p.is_file())
}

fn probe_ollama() -> OllamaProbe {
    // Detect the user-installed Ollama. Never install or download.
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(path_var) = std::env::var("PATH") {
        for dir in path_var.split(':') {
            if !dir.is_empty() {
                let p = PathBuf::from(dir).join("ollama");
                if p.is_file() {
                    candidates.push(p);
                }
            }
        }
    }
    for p in [
        "/Applications/Ollama.app/Contents/Resources/ollama",
        "/usr/local/bin/ollama",
        "/opt/homebrew/bin/ollama",
    ] {
        let pb = PathBuf::from(p);
        if pb.is_file() && !candidates.contains(&pb) {
            candidates.push(pb);
        }
    }
    let binary = candidates.first().cloned();
    let Some(binary) = binary else {
        return OllamaProbe {
            found: false,
            binary_path: None,
            version: None,
            running: false,
            state: "not_found".into(),
            detail: "Ollama is not installed. Install Ollama from ollama.com yourself; AURIS never downloads it.".into(),
        };
    };
    let version = Command::new(&binary)
        .arg("--version")
        .output()
        .ok()
        .and_then(|o| {
            let s = String::from_utf8_lossy(&o.stdout).trim().to_string();
            if s.is_empty() { None } else { Some(s) }
        });
    let running = tcp_reachable("127.0.0.1", 11434, Duration::from_millis(400));
    OllamaProbe {
        found: true,
        binary_path: Some(binary.to_string_lossy().into_owned()),
        version,
        running,
        state: if running { "running".into() } else { "not_running".into() },
        detail: if running {
            "Ollama is running on loopback.".into()
        } else {
            "Ollama is installed but not running. Use Start Ollama; AURIS will not install it.".into()
        },
    }
}

fn is_private_ipv4(s: &str) -> bool {
    let parts: Vec<&str> = s.split('.').collect();
    if parts.len() != 4 {
        return false;
    }
    let nums: Vec<u8> = match parts.iter().map(|p| p.parse::<u8>()).collect::<Result<Vec<u8>, _>>() {
        Ok(n) => n,
        Err(_) => return false,
    };
    let (a, b) = (nums[0], nums[1]);
    a == 10 || (a == 172 && (16..=31).contains(&b)) || (a == 192 && b == 168)
}

pub fn hub_status(app: tauri::AppHandle) -> HubStatus {
    let state = app.state::<HubState>();
    let mut child_guard = state.child.lock().unwrap();
    let running = match child_guard.as_mut() {
        Some(c) => {
            match c.try_wait() {
                Ok(Some(_status)) => {
                    *child_guard = None;
                    false
                }
                Ok(None) => true,
                Err(_) => false,
            }
        }
        None => false,
    };
    let pid = child_guard.as_ref().map(|c| c.id());
    let sidecar = find_sidecar(&app);
    let health = if running && tcp_reachable("127.0.0.1", HUB_PORT, Duration::from_millis(300)) {
        http_get_loopback("/health", Duration::from_secs(2)).ok()
    } else {
        None
    };
    let probe = probe_ollama();
    // Model state via the hub's own /v1/model is student-authenticated;
    // from the shell we report the Ollama-side registration instead
    // (loopback, no credentials needed): /api/tags.
    let model_status = if probe.running {
        match http_get_ollama("/api/tags", Duration::from_secs(2)) {
            Ok(body) => {
                if body.contains("auris-qwen") {
                    "registered".to_string()
                } else {
                    "not_registered".to_string()
                }
            }
            Err(_) => "unknown".to_string(),
        }
    } else if probe.found {
        "not_running".to_string()
    } else {
        "not_found".to_string()
    };
    let started = *state.started_at.lock().unwrap();
    let lan_addr = state.lan_addr.lock().unwrap().clone();
    HubStatus {
        running: running && health.is_some(),
        pid,
        port: HUB_PORT,
        health,
        sidecar_path: sidecar.map(|p| p.to_string_lossy().into_owned()),
        lan_enabled: lan_addr.is_some(),
        lan_addr,
        ollama_version: probe.version,
        ollama_state: probe.state,
        model_status,
        started_at_epoch_ms: started.map(|i| {
            let elapsed = Instant::now().duration_since(i);
            let now_ms = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis();
            now_ms.saturating_sub(elapsed.as_millis())
        }),
        last_error: None,
    }
}

fn start_sidecar(app: &tauri::AppHandle, lan_addr: Option<String>) -> Result<HubStatus, String> {
    let state = app.state::<HubState>();
    {
        let mut guard = state.child.lock().unwrap();
        if let Some(c) = guard.as_mut() {
            match c.try_wait() {
                Ok(None) => {
                    return Err("Hub is already running.".to_string())
                }
                _ => {
                    *guard = None;
                }
            }
        }
    }
    // Port-collision preflight: never kill a stranger process.
    if tcp_reachable("127.0.0.1", HUB_PORT, Duration::from_millis(200)) {
        return Err(
            "Port 48731 is already in use. Another AURIS Hub may be running; stop it first."
                .to_string(),
        );
    }
    if let Some(addr) = &lan_addr {
        if tcp_reachable(addr, LAN_PORT, Duration::from_millis(200)) {
            return Err(format!(
                "Port {LAN_PORT} is already in use on {addr}. Stop the other listener first."
            ));
        }
    }
    let sidecar = find_sidecar(app)
        .ok_or_else(|| "Bundled Hub sidecar not found. Rebuild with `pnpm sidecar`.".to_string())?;
    let data_dir = hub_data_dir();
    std::fs::create_dir_all(&data_dir)
        .map_err(|e| format!("Could not create Hub data directory: {e}"))?;
    let _ = std::fs::File::create(data_dir.join("hub.log"));

    let mut envs: HashMap<String, String> = std::env::vars().collect();
    envs.insert("AURIS_HUB_HOME".into(), data_dir.to_string_lossy().into_owned());
    if let Some(addr) = &lan_addr {
        envs.insert("AURIS_LAN_ADDR".into(), addr.clone());
    } else {
        envs.remove("AURIS_LAN_ADDR");
    }
    // Portable model discovery (no hardcoded developer paths).
    if std::env::var_os("AURIS_MODEL_DIR").is_none() {
        if let Ok(res) = app.path().resource_dir() {
            let candidate = res.join("models");
            if candidate.is_dir() {
                envs.insert("AURIS_MODEL_DIR".into(), candidate.to_string_lossy().into_owned());
            }
        }
    }

    let stdout = std::fs::OpenOptions::new()
        .create(true).append(true)
        .open(data_dir.join("hub.log"))
        .map_err(|e| format!("Could not open Hub log: {e}"))?;
    let stderr = stdout.try_clone().map_err(|e| format!("Could not open Hub log: {e}"))?;
    let mut cmd = Command::new(&sidecar);
    cmd.current_dir(&data_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::from(stdout))
        .stderr(Stdio::from(stderr))
        .envs(&envs);
    if lan_addr.is_none() {
        cmd.env_remove("AURIS_LAN_ADDR");
    }
    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Could not start the Hub: {e}"))?;

    // Bounded readiness wait (loopback health only).
    let deadline = Instant::now() + Duration::from_secs(20);
    let mut healthy = false;
    while Instant::now() < deadline {
        match child.try_wait() {
            Ok(Some(status)) => {
                return Err(format!(
                    "Hub exited during startup (code {}). See the Hub log in ~/Library/Application Support/AURIS/Hub/hub.log.",
                    status.code().map(|c| c.to_string()).unwrap_or_else(|| "signal".into())
                ));
            }
            Ok(None) => {}
            Err(e) => return Err(format!("Hub process check failed: {e}")),
        }
        if tcp_reachable("127.0.0.1", HUB_PORT, Duration::from_millis(200)) {
            if http_get_loopback("/health", Duration::from_secs(2)).is_ok() {
                healthy = true;
                break;
            }
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    if !healthy {
        let _ = child.kill();
        let _ = child.wait();
        return Err("Hub did not become ready within 20 seconds. It was stopped; nothing else was changed.".to_string());
    }
    *state.child.lock().unwrap() = Some(child);
    *state.started_at.lock().unwrap() = Some(Instant::now());
    *state.lan_addr.lock().unwrap() = lan_addr;
    Ok(hub_status(app.clone()))
}

fn stop_sidecar(app: &tauri::AppHandle) -> Result<HubStatus, String> {
    let state = app.state::<HubState>();
    let mut guard = state.child.lock().unwrap();
    if let Some(mut child) = guard.take() {
        // Ask the hub's owner-only control port to exit cleanly first.
        let _ = stop_via_socket();
        let deadline = Instant::now() + Duration::from_secs(5);
        loop {
            match child.try_wait() {
                Ok(Some(_)) => break,
                Ok(None) => {
                    if Instant::now() >= deadline {
                        let _ = child.kill();
                        let _ = child.wait();
                        break;
                    }
                    std::thread::sleep(Duration::from_millis(150));
                }
                Err(_) => break,
            }
        }
    }
    *state.started_at.lock().unwrap() = None;
    *state.lan_addr.lock().unwrap() = None;
    drop(guard);
    Ok(hub_status(app.clone()))
}

fn stop_via_socket() -> Result<(), String> {
    use std::os::unix::net::UnixStream;
    let sock = hub_data_dir().join("control.sock");
    let mut stream = UnixStream::connect(&sock)
        .map_err(|e| format!("Could not reach Hub control socket: {e}"))?;
    stream.write_all(b"stop\n").map_err(|e| e.to_string())?;
    Ok(())
}

const PLIST_LABEL: &str = "in.auris.app.hub";

fn launch_agent_path() -> Option<PathBuf> {
    dirs::home_dir().map(|h| h.join("Library/LaunchAgents").join(format!("{PLIST_LABEL}.plist")))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginItemStatus {
    pub enabled: bool,
    pub path: Option<String>,
    pub detail: String,
}

fn login_item_status() -> LoginItemStatus {
    match launch_agent_path() {
        Some(p) if p.is_file() => LoginItemStatus {
            enabled: true,
            path: Some(p.to_string_lossy().into_owned()),
            detail: "AURIS Hub starts at login (LaunchAgent you approved). Remove it any time below.".into(),
        },
        Some(p) => LoginItemStatus {
            enabled: false,
            path: Some(p.to_string_lossy().into_owned()),
            detail: "Not set to start at login.".into(),
        },
        None => LoginItemStatus {
            enabled: false,
            path: None,
            detail: "Home directory unavailable.".into(),
        },
    }
}

fn set_login_item(app: &tauri::AppHandle, enable: bool) -> Result<LoginItemStatus, String> {
    let Some(plist) = launch_agent_path() else {
        return Err("Home directory unavailable.".to_string());
    };
    if enable {
        // Only ever called after explicit user consent in the UI.
        let exe = std::env::current_exe()
            .map_err(|e| format!("Could not locate AURIS.app: {e}"))?;
        // Walk up to the .app bundle when running packaged.
        let mut program = exe.clone();
        if let Ok(res) = app.path().resource_dir() {
            // resource_dir is .../Contents/Resources; bundle is two levels up.
            if let Some(contents) = res.parent() {
                if let Some(bundle) = contents.parent() {
                    let cand = bundle.join("Contents/MacOS/auris-app");
                    if cand.is_file() {
                        program = cand;
                    }
                }
            }
        }
        let body = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
             <!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n\
             <plist version=\"1.0\"><dict>\n\
             <key>Label</key><string>{PLIST_LABEL}</string>\n\
             <key>ProgramArguments</key><array><string>{}</string><string>--autostart-hub</string></array>\n\
             <key>RunAtLoad</key><true/>\n\
             <key>KeepAlive</key><false/>\n\
             </dict></plist>\n",
            xml_escape(&program.to_string_lossy())
        );
        if let Some(parent) = plist.parent() {
            std::fs::create_dir_all(parent).map_err(|e| format!("Could not create LaunchAgents folder: {e}"))?;
        }
        std::fs::write(&plist, body).map_err(|e| format!("Could not write LaunchAgent: {e}"))?;
        // Load it now so the setting takes effect without a reboot.
        let _ = Command::new("/bin/launchctl")
            .args(["load", &plist.to_string_lossy()])
            .status();
    } else {
        let _ = Command::new("/bin/launchctl")
            .args(["unload", &plist.to_string_lossy()])
            .status();
        if plist.exists() {
            std::fs::remove_file(&plist).map_err(|e| format!("Could not remove LaunchAgent: {e}"))?;
        }
    }
    Ok(login_item_status())
}

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

#[tauri::command]
pub fn hub_get_status(app: tauri::AppHandle) -> Result<HubStatus, String> {
    Ok(hub_status(app))
}

#[tauri::command]
pub fn hub_start(app: tauri::AppHandle, lan_addr: Option<String>) -> Result<HubStatus, String> {
    start_sidecar(&app, lan_addr)
}

#[tauri::command]
pub fn hub_stop(app: tauri::AppHandle) -> Result<HubStatus, String> {
    stop_sidecar(&app)
}

/// Used by the Launch-at-Login boot path in main.rs.
pub fn start_sidecar_pub(app: &tauri::AppHandle, lan_addr: Option<String>) -> Result<HubStatus, String> {
    start_sidecar(app, lan_addr)
}

#[tauri::command]
pub fn hub_probe_ollama() -> Result<OllamaProbe, String> {
    Ok(probe_ollama())
}

#[tauri::command]
pub fn hub_start_ollama() -> Result<OllamaProbe, String> {
    let probe = probe_ollama();
    if !probe.found {
        return Err("Ollama is not installed. Install it yourself from ollama.com; AURIS never downloads it.".to_string());
    }
    if probe.running {
        return Ok(probe);
    }
    let binary = probe.binary_path.clone().unwrap_or_default();
    if binary.is_empty() {
        return Err("Ollama binary not found.".to_string());
    }
    // Start the user-installed service only; no install, no elevation.
    let child = Command::new(&binary)
        .arg("serve")
        .env("OLLAMA_HOST", "127.0.0.1:11434")
        .env("OLLAMA_NO_CLOUD", "1")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Could not start Ollama: {e}"))?;
    // Detach: Ollama outlives this request; the hub manages readiness.
    std::mem::forget(child);
    let deadline = Instant::now() + Duration::from_secs(10);
    while Instant::now() < deadline {
        if tcp_reachable("127.0.0.1", 11434, Duration::from_millis(300)) {
            break;
        }
        std::thread::sleep(Duration::from_millis(300));
    }
    Ok(probe_ollama())
}

#[tauri::command]
pub fn hub_list_lan_addresses() -> Vec<String> {
    // Private IPv4 candidates via the routing-table trick (no crates).
    let mut out = std::collections::BTreeSet::new();
    if let Ok(udp) = std::net::UdpSocket::bind("0.0.0.0:0") {
        let _ = udp.set_read_timeout(Some(Duration::from_millis(400)));
        if udp.connect("192.168.0.1:80").is_ok() {
            if let Ok(local) = udp.local_addr() {
                let ip = local.ip().to_string();
                if is_private_ipv4(&ip) {
                    out.insert(ip);
                }
            }
        }
    }
    out.into_iter().collect()
}

#[tauri::command]
pub fn hub_validate_lan_addr(addr: String) -> Result<String, String> {
    if is_private_ipv4(&addr) && addr != "127.0.0.1" {
        Ok(addr)
    } else {
        Err(format!("{addr} is not a private LAN address. Choose an address like 192.168.x.x on your own network."))
    }
}

#[tauri::command]
pub fn hub_get_login_item() -> Result<LoginItemStatus, String> {
    Ok(login_item_status())
}

#[tauri::command]
pub fn hub_set_login_item(app: tauri::AppHandle, enabled: bool) -> Result<LoginItemStatus, String> {
    set_login_item(&app, enabled)
}

// ---------------------------------------------------------------------------
// Menu-bar tray (status + start/stop) and LAN control surface.
// LAN control commands proxy the loopback hub's /v1/lan/* routes with the
// hub's bearer token kept only in Rust memory (never exposed to the webview
// beyond the signed-in session the user already holds).
// ---------------------------------------------------------------------------

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanStatusView {
    pub enabled: bool,
    pub host: String,
    pub port: u16,
    pub fingerprint: Option<String>,
    pub addresses: Vec<String>,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanPairStartView {
    pub challenge: String,
    pub fingerprint: String,
    pub host: String,
    pub port: u16,
    pub expires_in_seconds: u64,
    pub qr_payload: String,
}

fn lan_bearer() -> Result<String, String> {
    // The user's hub session lives in the Keychain (vault); reuse it for
    // loopback control calls so credentials never touch the webview JS.
    #[cfg(target_os = "macos")]
    {
        use security_framework::passwords::get_generic_password;
        let service = if cfg!(debug_assertions) {
            "in.auris.app.dev"
        } else {
            "in.auris.app"
        };
        match get_generic_password(service, "hub-session-v1") {
            Ok(bytes) => String::from_utf8(bytes).map_err(|_| "Stored session unreadable.".to_string()),
            Err(_) => Err("Sign in on this Mac first, then manage phone pairing.".to_string()),
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("LAN pairing is managed on macOS.".to_string())
    }
}

fn loopback_json(
    method: &str,
    path: &str,
    bearer: &str,
    body: Option<&str>,
) -> Result<String, String> {
    let mut stream = TcpStream::connect_timeout(
        &"127.0.0.1:48731".parse().map_err(|e: std::net::AddrParseError| e.to_string())?,
        Duration::from_secs(3),
    )
    .map_err(|e| format!("Hub not reachable: {e}"))?;
    stream.set_read_timeout(Some(Duration::from_secs(5))).ok();
    stream.set_write_timeout(Some(Duration::from_secs(5))).ok();
    let body_str = body.unwrap_or("");
    let req = format!(
        "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:48731\r\nOrigin: tauri://localhost\r\nAuthorization: Bearer {bearer}\r\n\
         Content-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body_str}",
        body_str.len()
    );
    stream.write_all(req.as_bytes()).map_err(|e| e.to_string())?;
    let mut buf = String::new();
    stream.read_to_string(&mut buf).map_err(|e| e.to_string())?;
    let status: u16 = buf
        .split_whitespace()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(0);
    let payload = buf.split("\r\n\r\n").nth(1).unwrap_or("").to_string();
    if (200..300).contains(&status) {
        Ok(payload)
    } else if status == 0 {
        Err("Hub returned an unreadable response.".to_string())
    } else {
        Err(format!("Hub error ({status}): {payload}"))
    }
}

#[tauri::command]
pub fn hub_lan_status() -> Result<LanStatusView, String> {
    let bearer = lan_bearer()?;
    let raw = loopback_json("GET", "/v1/lan/status", &bearer, None)?;
    serde_json::from_str(&raw).map_err(|e| format!("Unreadable LAN status: {e}"))
}

#[tauri::command]
pub fn hub_lan_pair_start() -> Result<LanPairStartView, String> {
    let bearer = lan_bearer()?;
    let raw = loopback_json("POST", "/v1/lan/pair/start", &bearer, Some("{}"))?;
    #[derive(Deserialize)]
    struct StartResp {
        challenge: String,
        fingerprint: String,
        host: String,
        port: u16,
        #[serde(default = "default_exp")]
        expires_in_seconds: u64,
    }
    fn default_exp() -> u64 {
        300
    }
    let resp: StartResp =
        serde_json::from_str(&raw).map_err(|e| format!("Unreadable pairing start: {e}"))?;
    // QR payload the phone scans: host, port, pin fingerprint, challenge.
    // The challenge is a bearer secret for 5 minutes; it only ever
    // travels Mac-screen -> phone-camera, never the network.
    let payload = format!(
        "AURIS-PAIR:v1 host={} port={} pin={} challenge={}",
        resp.host, resp.port, resp.fingerprint, resp.challenge
    );
    Ok(LanPairStartView {
        challenge: resp.challenge,
        fingerprint: resp.fingerprint,
        host: resp.host,
        port: resp.port,
        expires_in_seconds: resp.expires_in_seconds,
        qr_payload: payload,
    })
}

#[tauri::command]
pub fn hub_lan_pair_pending() -> Result<serde_json::Value, String> {
    let bearer = lan_bearer()?;
    let raw = loopback_json("GET", "/v1/lan/pair/pending", &bearer, None)?;
    serde_json::from_str(&raw).map_err(|e| format!("Unreadable pending pairing: {e}"))
}

#[tauri::command]
pub fn hub_lan_pair_confirm() -> Result<(), String> {
    let bearer = lan_bearer()?;
    loopback_json("POST", "/v1/lan/pair/confirm", &bearer, Some("{}"))?;
    Ok(())
}

#[tauri::command]
pub fn hub_lan_devices() -> Result<Vec<serde_json::Value>, String> {
    let bearer = lan_bearer()?;
    let raw = loopback_json("GET", "/v1/lan/devices", &bearer, None)?;
    serde_json::from_str(&raw).map_err(|e| format!("Unreadable device list: {e}"))
}

#[tauri::command]
pub fn hub_lan_revoke_device(app: tauri::AppHandle, device_id: String) -> Result<(), String> {
    let _ = &app;
    let bearer = lan_bearer()?;
    loopback_json(
        "DELETE",
        &format!("/v1/lan/devices/{device_id}"),
        &bearer,
        None,
    )?;
    Ok(())
}

/// Persisted LAN opt-in: enabling restarts the sidecar on the chosen
/// private address; disabling restarts loopback-only. The sidecar is
/// stopped/started cleanly (control socket), never killed mid-write.
#[tauri::command]
pub fn hub_set_lan_enabled(
    app: tauri::AppHandle,
    enabled: bool,
    addr: Option<String>,
) -> Result<HubStatus, String> {
    if enabled {
        let addr = addr.ok_or_else(|| "Choose a LAN address first.".to_string())?;
        let validated = hub_validate_lan_addr(addr)?;
        stop_sidecar(&app)?;
        start_sidecar(&app, Some(validated))
    } else {
        stop_sidecar(&app)?;
        start_sidecar(&app, None)
    }
}

pub fn setup_tray(app: &tauri::AppHandle) -> Result<(), String> {
    let status_item = MenuItem::with_id(app, "status", "AURIS Hub: starting…", false, None::<&str>)
        .map_err(|e| e.to_string())?;
    let toggle_item = MenuItem::with_id(app, "toggle", "Stop Hub", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let open_item = MenuItem::with_id(app, "open", "Open AURIS", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit AURIS (stops Hub)", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let menu = Menu::with_items(
        app,
        &[&status_item, &toggle_item, &open_item, &quit_item],
    )
    .map_err(|e| e.to_string())?;

    let tray = TrayIconBuilder::with_id("auris-hub")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => {
                use tauri::Manager;
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
            "toggle" => {
                let handle = app.clone();
                std::thread::spawn(move || {
                    let st = hub_status(handle.clone());
                    if st.running {
                        let _ = stop_sidecar(&handle);
                    } else {
                        let _ = start_sidecar(&handle, None);
                    }
                    refresh_tray(&handle);
                });
            }
            "quit" => {
                let handle = app.clone();
                std::thread::spawn(move || {
                    let _ = stop_sidecar(&handle);
                    std::process::exit(0);
                });
            }
            _ => {}
        })
        .build(app)
        .map_err(|e| e.to_string())?;
    let _ = tray;
    // Poll status into the tray label every few seconds.
    let handle = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(4));
        refresh_tray(&handle);
    });
    Ok(())
}

fn refresh_tray(app: &tauri::AppHandle) {
    use tauri::Manager;
    let st = hub_status(app.clone());
    let label = if st.running {
        let model = match st.model_status.as_str() {
            "registered" => "model ready",
            "unknown" => "model…",
            other => other,
        };
        format!(
            "AURIS Hub: running · Ollama {} · {}",
            st.ollama_state.replace('_', " "),
            model
        )
    } else if st.ollama_state == "not_found" {
        "AURIS Hub: stopped · Ollama not installed".to_string()
    } else {
        "AURIS Hub: stopped".to_string()
    };
    if let Some(tray) = app.tray_by_id("auris-hub") {
        let _ = tray.set_title(Some(&label));
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn private_ipv4_detection() {
        use super::is_private_ipv4;
        assert!(is_private_ipv4("192.168.1.20"));
        assert!(is_private_ipv4("10.0.0.5"));
        assert!(is_private_ipv4("172.16.0.9"));
        assert!(!is_private_ipv4("172.32.0.9"));
        assert!(!is_private_ipv4("8.8.8.8"));
        assert!(!is_private_ipv4("not-an-ip"));
        assert!(!is_private_ipv4("192.168.1"));
    }
}
