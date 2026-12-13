use flate2::read::DeflateDecoder;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChromeDetection {
    pub status: String,
    pub browser_name: String,
    pub version: Option<String>,
    pub app_path: Option<String>,
    pub method: String,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveManifest {
    pub filename: String,
    pub version: String,
    pub extension_id: String,
    pub sha256: String,
    pub bytes: usize,
    pub files: usize,
    pub commit: String,
    pub dirty: bool,
    pub manifest_root: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveZipResult {
    pub saved_path: String,
    pub folder_path: String,
    pub version: String,
    pub sha256: String,
    pub bytes: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractZipResult {
    pub extracted_dir: String,
    pub manifest_path: String,
    pub version: String,
    pub sha256: String,
    pub file_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenChromeResult {
    pub opened: bool,
    pub url: String,
    pub reason: String,
}

#[derive(Debug)]
struct ZipEntry {
    name: String,
    method: u16,
    crc32: u32,
    compressed_size: usize,
    uncompressed_size: usize,
    local_header_offset: usize,
    is_dir: bool,
}

fn read_u16_le(data: &[u8], offset: usize) -> Result<u16, String> {
    let slice = data
        .get(offset..offset + 2)
        .ok_or_else(|| "Unexpected end of ZIP archive.".to_string())?;
    Ok(u16::from_le_bytes([slice[0], slice[1]]))
}

fn read_u32_le(data: &[u8], offset: usize) -> Result<u32, String> {
    let slice = data
        .get(offset..offset + 4)
        .ok_or_else(|| "Unexpected end of ZIP archive.".to_string())?;
    Ok(u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]))
}

fn validate_entry_path(name: &str) -> Result<(), String> {
    if name.is_empty()
        || name.starts_with('/')
        || name.starts_with('\\')
        || name.contains('\\')
        || name.contains('\0')
        || name.contains(':')
    {
        return Err(format!("Unsafe archive path rejected: {name}"));
    }
    let trimmed = name.trim_end_matches('/');
    if trimmed.is_empty() {
        return Err("Empty archive path rejected.".to_string());
    }
    for part in trimmed.split('/') {
        if part.is_empty() || part == "." || part == ".." {
            return Err(format!("Zip-slip path component rejected: {name}"));
        }
        if part.starts_with("._") || part == ".DS_Store" {
            return Err(format!("OS metadata entry rejected: {name}"));
        }
    }
    if Path::new(trimmed)
        .components()
        .any(|c| !matches!(c, Component::Normal(_)))
    {
        return Err(format!("Non-normal archive path rejected: {name}"));
    }
    if trimmed.ends_with(".map") {
        return Err(format!("Source map entry forbidden in archive: {name}"));
    }
    Ok(())
}

fn parse_zip_entries(data: &[u8]) -> Result<Vec<ZipEntry>, String> {
    if data.len() < 22 || &data[0..2] != b"PK" {
        return Err("Invalid ZIP file signature.".to_string());
    }
    let min_offset = data.len().saturating_sub(65_557);
    let mut eocd_offset = None;
    for idx in (min_offset..=data.len() - 22).rev() {
        if data.get(idx..idx + 4) == Some(b"PK\x05\x06") {
            let comment_len = read_u16_le(data, idx + 20)? as usize;
            if idx + 22 + comment_len == data.len() {
                eocd_offset = Some(idx);
                break;
            }
        }
    }
    let eocd = eocd_offset.ok_or_else(|| "ZIP central directory header not found.".to_string())?;
    let total_entries = read_u16_le(data, eocd + 10)? as usize;
    let cd_size = read_u32_le(data, eocd + 12)? as usize;
    let cd_offset = read_u32_le(data, eocd + 16)? as usize;
    if cd_offset.saturating_add(cd_size) > data.len() {
        return Err("Corrupt ZIP central directory bounds.".to_string());
    }

    let mut pos = cd_offset;
    let mut entries = Vec::with_capacity(total_entries);
    for _ in 0..total_entries {
        if data.get(pos..pos + 4) != Some(b"PK\x01\x02") {
            return Err("Invalid ZIP central directory entry.".to_string());
        }
        let method = read_u16_le(data, pos + 10)?;
        let crc32 = read_u32_le(data, pos + 16)?;
        let compressed_size = read_u32_le(data, pos + 20)? as usize;
        let uncompressed_size = read_u32_le(data, pos + 24)? as usize;
        let name_len = read_u16_le(data, pos + 28)? as usize;
        let extra_len = read_u16_le(data, pos + 30)? as usize;
        let comment_len = read_u16_le(data, pos + 32)? as usize;
        let external_attr = read_u32_le(data, pos + 38)?;
        let local_header_offset = read_u32_le(data, pos + 42)? as usize;
        let name_start = pos + 46;
        let name_end = name_start + name_len;
        let name_bytes = data
            .get(name_start..name_end)
            .ok_or_else(|| "Corrupt ZIP filename.".to_string())?;
        let name = String::from_utf8(name_bytes.to_vec())
            .map_err(|_| "Non-UTF8 ZIP filename rejected.".to_string())?;
        validate_entry_path(&name)?;

        let unix_mode = (external_attr >> 16) & 0o170000;
        if unix_mode == 0o120000 {
            return Err(format!("Symlink entry forbidden in archive: {name}"));
        }
        let is_dir = name.ends_with('/') || unix_mode == 0o040000;
        entries.push(ZipEntry {
            name,
            method,
            crc32,
            compressed_size,
            uncompressed_size,
            local_header_offset,
            is_dir,
        });
        pos = name_end + extra_len + comment_len;
    }
    Ok(entries)
}

fn read_entry_bytes(data: &[u8], entry: &ZipEntry) -> Result<Vec<u8>, String> {
    let off = entry.local_header_offset;
    if data.get(off..off + 4) != Some(b"PK\x03\x04") {
        return Err(format!("Invalid local header for {}", entry.name));
    }
    let name_len = read_u16_le(data, off + 26)? as usize;
    let extra_len = read_u16_le(data, off + 28)? as usize;
    let payload_start = off + 30 + name_len + extra_len;
    let payload_end = payload_start
        .checked_add(entry.compressed_size)
        .ok_or_else(|| "ZIP entry size overflow.".to_string())?;
    let payload = data
        .get(payload_start..payload_end)
        .ok_or_else(|| format!("Truncated ZIP payload for {}", entry.name))?;

    if entry.uncompressed_size > 16 * 1024 * 1024 {
        return Err(format!("Entry exceeds size limit: {}", entry.name));
    }
    let out = match entry.method {
        0 => payload.to_vec(),
        8 => {
            let decoder = DeflateDecoder::new(payload);
            let mut buf = Vec::with_capacity(entry.uncompressed_size);
            decoder
                .take(16 * 1024 * 1024 + 1)
                .read_to_end(&mut buf)
                .map_err(|e| format!("Failed to decompress {}: {e}", entry.name))?;
            if buf.len() > 16 * 1024 * 1024 {
                return Err(format!("Decompressed entry exceeds limit: {}", entry.name));
            }
            buf
        }
        m => return Err(format!("Unsupported ZIP compression method {m} in {}", entry.name)),
    };
    if out.len() != entry.uncompressed_size {
        return Err(format!("Size mismatch in {}", entry.name));
    }
    if crc32fast::hash(&out) != entry.crc32 {
        return Err(format!("CRC-32 mismatch in {}", entry.name));
    }
    Ok(out)
}

pub fn validate_archive_bytes(zip_bytes: &[u8], expected: &ArchiveManifest) -> Result<usize, String> {
    let actual_sha = hex::encode(Sha256::digest(zip_bytes));
    if actual_sha != expected.sha256 {
        return Err(
            "Extension archive checksum mismatch. Rebuild with `pnpm bridge:zip` before saving."
                .to_string(),
        );
    }
    let entries = parse_zip_entries(zip_bytes)?;
    let mut has_manifest = false;
    let mut file_count = 0usize;
    for entry in &entries {
        if entry.is_dir {
            continue;
        }
        file_count += 1;
        let bytes = read_entry_bytes(zip_bytes, entry)?;
        for forbidden in [
            b"/Users/".as_slice(),
            b"/Volumes/".as_slice(),
            b"sourceMappingURL".as_slice(),
            b"Playwright fixture only".as_slice(),
        ] {
            if bytes.windows(forbidden.len()).any(|w| w == forbidden) {
                return Err(format!("Forbidden content detected in {}", entry.name));
            }
        }
        if entry.name == "manifest.json" {
            has_manifest = true;
            let parsed: serde_json::Value = serde_json::from_slice(&bytes)
                .map_err(|_| "Invalid manifest.json inside extension archive.".to_string())?;
            if parsed.get("manifest_version").and_then(|v| v.as_u64()) != Some(3) {
                return Err("Extension manifest_version must be 3.".to_string());
            }
            if parsed.get("version").and_then(|v| v.as_str()) != Some(expected.version.as_str()) {
                return Err("Extension manifest version does not match archive manifest.".to_string());
            }
        }
    }
    if !has_manifest {
        return Err("Extension archive is missing manifest.json at the archive root.".to_string());
    }
    if file_count != expected.files {
        return Err("Extension archive file count does not match verified manifest.".to_string());
    }
    Ok(file_count)
}

pub fn safe_extract_zip(
    zip_bytes: &[u8],
    expected: &ArchiveManifest,
    chosen_dir: &Path,
) -> Result<ExtractZipResult, String> {
    validate_archive_bytes(zip_bytes, expected)?;
    if !chosen_dir.is_dir() {
        return Err("Chosen destination is not an existing directory.".to_string());
    }
    let chosen_canon = fs::canonicalize(chosen_dir)
        .map_err(|e| format!("Could not access chosen directory: {e}"))?;
    let folder_name = format!("AURIS-Bridge-{}", expected.version);
    let extract_root = chosen_canon.join(&folder_name);
    fs::create_dir_all(&extract_root)
        .map_err(|e| format!("Could not create extraction folder: {e}"))?;
    let root_canon = fs::canonicalize(&extract_root)
        .map_err(|e| format!("Could not verify extraction folder: {e}"))?;
    if !root_canon.starts_with(&chosen_canon) {
        return Err("Extraction root escaped chosen directory.".to_string());
    }

    let entries = parse_zip_entries(zip_bytes)?;
    let mut file_count = 0usize;
    for entry in &entries {
        validate_entry_path(&entry.name)?;
        let rel = Path::new(entry.name.trim_end_matches('/'));
        let dest = root_canon.join(rel);
        if entry.is_dir {
            fs::create_dir_all(&dest)
                .map_err(|e| format!("Could not create directory {}: {e}", entry.name))?;
            let canon = fs::canonicalize(&dest)
                .map_err(|e| format!("Could not verify directory {}: {e}", entry.name))?;
            if !canon.starts_with(&root_canon) {
                return Err("Directory escaped extraction root.".to_string());
            }
            continue;
        }
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Could not create parent folder: {e}"))?;
            let parent_canon = fs::canonicalize(parent)
                .map_err(|e| format!("Could not verify parent folder: {e}"))?;
            if !parent_canon.starts_with(&root_canon) {
                return Err("Target file path escaped extraction root.".to_string());
            }
        }
        let bytes = read_entry_bytes(zip_bytes, entry)?;
        let mut f = File::create(&dest)
            .map_err(|e| format!("Could not write {}: {e}", entry.name))?;
        f.write_all(&bytes)
            .map_err(|e| format!("Could not flush {}: {e}", entry.name))?;
        file_count += 1;
    }
    let manifest_path = root_canon.join("manifest.json");
    if !manifest_path.is_file() {
        return Err("manifest.json missing after extraction.".to_string());
    }
    Ok(ExtractZipResult {
        extracted_dir: root_canon.to_string_lossy().into_owned(),
        manifest_path: manifest_path.to_string_lossy().into_owned(),
        version: expected.version.clone(),
        sha256: expected.sha256.clone(),
        file_count,
    })
}

fn locate_archive_pair(app: &tauri::AppHandle) -> Result<(PathBuf, PathBuf), String> {
    let mut candidates: Vec<(PathBuf, PathBuf)> = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push((
            res_dir.join("AURIS-Bridge.zip"),
            res_dir.join("AURIS-Bridge.manifest.json"),
        ));
        candidates.push((
            res_dir.join("resources").join("AURIS-Bridge.zip"),
            res_dir.join("resources").join("AURIS-Bridge.manifest.json"),
        ));
    }
    #[cfg(debug_assertions)]
    {
        let manifest_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
        candidates.push((
            manifest_dir.join("resources").join("AURIS-Bridge.zip"),
            manifest_dir.join("resources").join("AURIS-Bridge.manifest.json"),
        ));
        candidates.push((
            manifest_dir.join("..").join("public").join("AURIS-Bridge.zip"),
            manifest_dir
                .join("..")
                .join("public")
                .join("AURIS-Bridge.manifest.json"),
        ));
    }
    for (zip_path, meta_path) in candidates {
        if zip_path.is_file() && meta_path.is_file() {
            return Ok((zip_path, meta_path));
        }
    }
    Err(
        "AURIS-Bridge.zip or its checksum manifest is missing from app resources. Run `pnpm bridge:zip` to rebuild it."
            .to_string(),
    )
}

fn load_verified_archive(app: &tauri::AppHandle) -> Result<(Vec<u8>, ArchiveManifest), String> {
    let (zip_path, meta_path) = locate_archive_pair(app)?;
    let meta_raw = fs::read(&meta_path)
        .map_err(|e| format!("Could not read extension manifest metadata: {e}"))?;
    let expected: ArchiveManifest = serde_json::from_slice(&meta_raw)
        .map_err(|e| format!("Invalid extension manifest metadata: {e}"))?;
    let zip_bytes =
        fs::read(&zip_path).map_err(|e| format!("Could not read AURIS-Bridge.zip: {e}"))?;
    validate_archive_bytes(&zip_bytes, &expected)?;
    Ok((zip_bytes, expected))
}

#[cfg(target_os = "macos")]
pub fn detect_chrome_macos() -> ChromeDetection {
    use core_foundation::array::CFArray;
    use core_foundation::base::{CFRelease, TCFType};
    use core_foundation::string::CFString;
    use core_foundation::url::CFURL;
    use core_foundation_sys::array::CFArrayRef;
    use core_foundation_sys::base::CFTypeRef;
    use core_foundation_sys::string::CFStringRef;
    use std::ptr;

    #[link(name = "CoreServices", kind = "framework")]
    extern "C" {
        fn LSCopyApplicationURLsForBundleIdentifier(
            in_bundle_identifier: CFStringRef,
            out_error: *mut CFTypeRef,
        ) -> CFArrayRef;
    }

    let bundle_id = CFString::new("com.google.Chrome");
    let mut err: CFTypeRef = ptr::null();
    let urls_ref =
        unsafe { LSCopyApplicationURLsForBundleIdentifier(bundle_id.as_concrete_TypeRef(), &mut err) };
    if urls_ref.is_null() {
        if !err.is_null() {
            unsafe { CFRelease(err) };
        }
        return ChromeDetection {
            status: "not_found".to_string(),
            browser_name: "Google Chrome".to_string(),
            version: None,
            app_path: None,
            method: "LaunchServices (com.google.Chrome)".to_string(),
            reason: "Desktop Google Chrome was not reported by macOS LaunchServices.".to_string(),
        };
    }

    let urls: CFArray<CFURL> = unsafe { CFArray::wrap_under_create_rule(urls_ref) };
    if urls.is_empty() {
        return ChromeDetection {
            status: "not_found".to_string(),
            browser_name: "Google Chrome".to_string(),
            version: None,
            app_path: None,
            method: "LaunchServices (com.google.Chrome)".to_string(),
            reason: "Desktop Google Chrome was not found.".to_string(),
        };
    }

    let Some(first_url) = urls.get(0) else {
        return ChromeDetection {
            status: "error".to_string(),
            browser_name: "Google Chrome".to_string(),
            version: None,
            app_path: None,
            method: "LaunchServices (com.google.Chrome)".to_string(),
            reason: "Could not read application URL from LaunchServices.".to_string(),
        };
    };
    let Some(app_path) = first_url.to_path() else {
        return ChromeDetection {
            status: "error".to_string(),
            browser_name: "Google Chrome".to_string(),
            version: None,
            app_path: None,
            method: "LaunchServices (com.google.Chrome)".to_string(),
            reason: "Could not convert Chrome bundle URL to POSIX path.".to_string(),
        };
    };

    let info_plist = app_path.join("Contents").join("Info.plist");
    let version = plist::Value::from_file(&info_plist).ok().and_then(|v| {
        v.as_dictionary()
            .and_then(|d| d.get("CFBundleShortVersionString"))
            .and_then(|s| s.as_string())
            .map(ToOwned::to_owned)
    });

    ChromeDetection {
        status: "detected".to_string(),
        browser_name: "Google Chrome".to_string(),
        version,
        app_path: Some(app_path.to_string_lossy().into_owned()),
        method: "LaunchServices (com.google.Chrome)".to_string(),
        reason: "Desktop Google Chrome detected via macOS LaunchServices.".to_string(),
    }
}

#[cfg(not(target_os = "macos"))]
pub fn detect_chrome_macos() -> ChromeDetection {
    ChromeDetection {
        status: "unsupported_os".to_string(),
        browser_name: "Google Chrome".to_string(),
        version: None,
        app_path: None,
        method: "OS check".to_string(),
        reason: "Desktop Chrome detection is implemented for macOS only.".to_string(),
    }
}

#[tauri::command]
pub fn detect_desktop_chrome() -> ChromeDetection {
    detect_chrome_macos()
}

#[tauri::command]
pub fn select_chrome_app_manually() -> Result<ChromeDetection, String> {
    #[cfg(target_os = "macos")]
    {
        let output = std::process::Command::new("/usr/bin/osascript")
            .args([
                "-e",
                "POSIX path of (choose file of type {\"com.apple.application-bundle\"} with prompt \"Select Google Chrome.app\")",
            ])
            .output()
            .map_err(|e| format!("Could not open macOS app picker: {e}"))?;
        if !output.status.success() {
            return Err("No application selected.".to_string());
        }
        let raw_path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        let app_path = PathBuf::from(&raw_path);
        let info_plist = app_path.join("Contents").join("Info.plist");
        let parsed = plist::Value::from_file(&info_plist)
            .map_err(|_| "Selected bundle does not contain a readable Contents/Info.plist.".to_string())?;
        let dict = parsed
            .as_dictionary()
            .ok_or_else(|| "Invalid Info.plist format.".to_string())?;
        let bundle_id = dict
            .get("CFBundleIdentifier")
            .and_then(|v| v.as_string())
            .unwrap_or("");
        if bundle_id != "com.google.Chrome" {
            return Err(format!(
                "Selected app ({bundle_id}) is not supported desktop Google Chrome (com.google.Chrome)."
            ));
        }
        let version = dict
            .get("CFBundleShortVersionString")
            .and_then(|v| v.as_string())
            .map(ToOwned::to_owned);
        Ok(ChromeDetection {
            status: "manual".to_string(),
            browser_name: "Google Chrome".to_string(),
            version,
            app_path: Some(app_path.to_string_lossy().into_owned()),
            method: "Manual app bundle verification".to_string(),
            reason: "Google Chrome bundle selected and verified manually.".to_string(),
        })
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("Manual macOS bundle picker is only available on macOS.".to_string())
    }
}

#[tauri::command]
pub fn inspect_extension_archive(app: tauri::AppHandle) -> Result<ArchiveManifest, String> {
    let (_bytes, expected) = load_verified_archive(&app)?;
    Ok(expected)
}

#[tauri::command]
pub fn save_extension_zip(
    app: tauri::AppHandle,
    target_dir: Option<String>,
) -> Result<SaveZipResult, String> {
    let (zip_bytes, expected) = load_verified_archive(&app)?;
    let dest_dir = match target_dir {
        Some(dir) if !dir.trim().is_empty() => PathBuf::from(dir),
        _ => dirs::download_dir()
            .or_else(dirs::home_dir)
            .ok_or_else(|| "Could not determine Downloads folder.".to_string())?,
    };
    if !dest_dir.is_dir() {
        return Err("Target folder does not exist.".to_string());
    }
    let dest_path = dest_dir.join("AURIS-Bridge.zip");
    let mut f = File::create(&dest_path)
        .map_err(|e| format!("Could not save AURIS-Bridge.zip: {e}"))?;
    f.write_all(&zip_bytes)
        .map_err(|e| format!("Could not write AURIS-Bridge.zip: {e}"))?;
    let written = fs::read(&dest_path)
        .map_err(|e| format!("Could not verify saved AURIS-Bridge.zip: {e}"))?;
    let written_sha = hex::encode(Sha256::digest(&written));
    if written_sha != expected.sha256 {
        return Err("Saved ZIP verification failed after write.".to_string());
    }
    Ok(SaveZipResult {
        saved_path: dest_path.to_string_lossy().into_owned(),
        folder_path: dest_dir.to_string_lossy().into_owned(),
        version: expected.version,
        sha256: expected.sha256,
        bytes: written.len(),
    })
}

#[tauri::command]
pub fn extract_extension_zip(
    app: tauri::AppHandle,
    target_dir: Option<String>,
) -> Result<ExtractZipResult, String> {
    let (zip_bytes, expected) = load_verified_archive(&app)?;
    let chosen = match target_dir {
        Some(dir) if !dir.trim().is_empty() => PathBuf::from(dir),
        _ => {
            #[cfg(target_os = "macos")]
            {
                let output = std::process::Command::new("/usr/bin/osascript")
                    .args([
                        "-e",
                        "POSIX path of (choose folder with prompt \"Choose a folder to extract AURIS Bridge\")",
                    ])
                    .output()
                    .map_err(|e| format!("Could not open macOS folder picker: {e}"))?;
                if !output.status.success() {
                    return Err("Extraction cancelled — no folder was chosen.".to_string());
                }
                PathBuf::from(String::from_utf8_lossy(&output.stdout).trim())
            }
            #[cfg(not(target_os = "macos"))]
            {
                return Err("Target directory required.".to_string());
            }
        }
    };
    safe_extract_zip(&zip_bytes, &expected, &chosen)
}

#[tauri::command]
pub fn reveal_in_finder(path: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        if path.contains('\0') {
            return Err("Invalid path.".to_string());
        }
        let target = PathBuf::from(&path);
        if !target.exists() {
            return Err("Folder or file does not exist on disk.".to_string());
        }
        let mut cmd = std::process::Command::new("/usr/bin/open");
        if target.is_file() {
            cmd.arg("-R");
        }
        cmd.arg(&target);
        let status = cmd
            .status()
            .map_err(|e| format!("Could not open Finder: {e}"))?;
        if !status.success() {
            return Err("Finder could not reveal the selected path.".to_string());
        }
        Ok(())
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = path;
        Err("Reveal in Finder is only supported on macOS.".to_string())
    }
}

#[tauri::command]
pub fn open_chrome_extensions() -> OpenChromeResult {
    // Chrome blocks external processes from navigating directly to chrome://extensions
    // via LaunchServices; report honestly so the UI copies/displays chrome://extensions.
    OpenChromeResult {
        opened: false,
        url: "chrome://extensions".to_string(),
        reason: "macOS and Chrome prevent external apps from opening chrome:// URLs directly. Copy chrome://extensions and paste it into Chrome's address bar.".to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_stored_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
        let mut buf = Vec::new();
        let mut cd = Vec::new();
        for (name, data) in entries {
            let local_offset = buf.len() as u32;
            let crc = crc32fast::hash(data);
            let name_bytes = name.as_bytes();
            let size = data.len() as u32;
            buf.extend_from_slice(b"PK\x03\x04");
            buf.extend_from_slice(&20u16.to_le_bytes());
            buf.extend_from_slice(&0u16.to_le_bytes());
            buf.extend_from_slice(&0u16.to_le_bytes());
            buf.extend_from_slice(&0u16.to_le_bytes());
            buf.extend_from_slice(&0u16.to_le_bytes());
            buf.extend_from_slice(&crc.to_le_bytes());
            buf.extend_from_slice(&size.to_le_bytes());
            buf.extend_from_slice(&size.to_le_bytes());
            buf.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
            buf.extend_from_slice(&0u16.to_le_bytes());
            buf.extend_from_slice(name_bytes);
            buf.extend_from_slice(data);

            cd.extend_from_slice(b"PK\x01\x02");
            cd.extend_from_slice(&20u16.to_le_bytes());
            cd.extend_from_slice(&20u16.to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes());
            cd.extend_from_slice(&crc.to_le_bytes());
            cd.extend_from_slice(&size.to_le_bytes());
            cd.extend_from_slice(&size.to_le_bytes());
            cd.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes());
            cd.extend_from_slice(&0u32.to_le_bytes());
            cd.extend_from_slice(&local_offset.to_le_bytes());
            cd.extend_from_slice(name_bytes);
        }
        let cd_offset = buf.len() as u32;
        let cd_size = cd.len() as u32;
        buf.extend_from_slice(&cd);
        buf.extend_from_slice(b"PK\x05\x06");
        buf.extend_from_slice(&0u16.to_le_bytes());
        buf.extend_from_slice(&0u16.to_le_bytes());
        buf.extend_from_slice(&(entries.len() as u16).to_le_bytes());
        buf.extend_from_slice(&(entries.len() as u16).to_le_bytes());
        buf.extend_from_slice(&cd_size.to_le_bytes());
        buf.extend_from_slice(&cd_offset.to_le_bytes());
        buf.extend_from_slice(&0u16.to_le_bytes());
        buf
    }

    fn manifest_for(zip_bytes: &[u8], files: usize) -> ArchiveManifest {
        ArchiveManifest {
            filename: "AURIS-Bridge.zip".to_string(),
            version: "0.1.0".to_string(),
            extension_id: "njoigpbnempdikkbjkghnpmoegpffkcp".to_string(),
            sha256: hex::encode(Sha256::digest(zip_bytes)),
            bytes: zip_bytes.len(),
            files,
            commit: "test".to_string(),
            dirty: false,
            manifest_root: true,
        }
    }

    #[test]
    fn rejects_zip_slip_and_source_maps() {
        let zip_slip = make_stored_zip(&[
            ("manifest.json", br#"{"manifest_version":3,"version":"0.1.0"}"#),
            ("../escape.txt", b"bad"),
        ]);
        let meta = manifest_for(&zip_slip, 2);
        let dir = std::env::temp_dir().join("auris_zip_slip_test");
        let _ = fs::create_dir_all(&dir);
        let err = safe_extract_zip(&zip_slip, &meta, &dir).unwrap_err();
        assert!(err.contains("Zip-slip"));
        let _ = fs::remove_dir_all(&dir);

        let with_map = make_stored_zip(&[
            ("manifest.json", br#"{"manifest_version":3,"version":"0.1.0"}"#),
            ("lab.js.map", b"{}"),
        ]);
        let err_map = validate_archive_bytes(&with_map, &manifest_for(&with_map, 2)).unwrap_err();
        assert!(err_map.contains("Source map"));
    }

    #[test]
    fn extracts_real_built_zip_safely() {
        let manifest_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
        let zip_path = manifest_dir.join("resources").join("AURIS-Bridge.zip");
        let meta_path = manifest_dir
            .join("resources")
            .join("AURIS-Bridge.manifest.json");
        if !zip_path.is_file() || !meta_path.is_file() {
            return;
        }
        let zip_bytes = fs::read(zip_path).unwrap();
        let meta: ArchiveManifest = serde_json::from_slice(&fs::read(meta_path).unwrap()).unwrap();
        let dir = std::env::temp_dir().join("auris_extract_ok_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let res = safe_extract_zip(&zip_bytes, &meta, &dir).unwrap();
        assert!(Path::new(&res.manifest_path).is_file());
        assert_eq!(res.file_count, meta.files);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn detects_chrome_status_honestly() {
        let info = detect_chrome_macos();
        assert!(matches!(
            info.status.as_str(),
            "detected" | "not_found" | "error" | "unsupported_os"
        ));
        assert_eq!(info.browser_name, "Google Chrome");
    }
}

#[cfg(target_os = "macos")]
#[tauri::command]
pub async fn installed_platforms() -> Vec<String> {
    use core_foundation::array::CFArray;
    use core_foundation::base::{CFRelease, TCFType};
    use core_foundation::string::CFString;
    use core_foundation::url::CFURL;
    use core_foundation_sys::array::CFArrayRef;
    use core_foundation_sys::base::CFTypeRef;
    use core_foundation_sys::string::CFStringRef;
    use std::ptr;

    #[link(name = "CoreServices", kind = "framework")]
    extern "C" {
        fn LSCopyApplicationURLsForBundleIdentifier(
            in_bundle_identifier: CFStringRef,
            out_error: *mut CFTypeRef,
        ) -> CFArrayRef;
    }


    let candidates = [
        ("WhatsApp", "net.whatsapp.WhatsApp"),
        ("Discord", "com.hnc.Discord"),
        ("Telegram", "ru.keepcoder.Telegram"),
        ("Telegram", "org.telegram.desktop"),
        ("Messenger", "com.facebook.archon"),
        ("Instagram", "com.burbn.instagram"),
        ("Reddit", "com.reddit.Reddit"),
        ("Gmail", "com.google.Gmail"),
        ("Google Chat", "com.google.chat"),
    ];
    let mut found = Vec::new();
    for (name, id) in candidates {
        let key = CFString::new(id);
        let mut err = ptr::null();
        let raw = unsafe { LSCopyApplicationURLsForBundleIdentifier(key.as_concrete_TypeRef(), &mut err) };
        if !err.is_null() { unsafe { CFRelease(err) }; }
        if raw.is_null() { continue; }
        let urls: CFArray<CFURL> = unsafe { CFArray::wrap_under_create_rule(raw) };
        if urls.iter().any(|url| url.to_path().is_some_and(|p| p.is_dir())) && !found.contains(&name.to_string()) {
            found.push(name.to_string());
        }
    }
    found
}

#[cfg(all(test, target_os = "macos"))]
#[test]
fn platform_discovery_returns_only_unique_known_names() {
    let names = tauri::async_runtime::block_on(installed_platforms());
    let allowed = ["WhatsApp", "Discord", "Instagram", "Telegram", "Messenger", "Reddit", "Gmail", "Google Chat"];
    assert!(names.iter().all(|name| allowed.contains(&name.as_str())));
    assert_eq!(names.iter().collect::<std::collections::HashSet<_>>().len(), names.len());
}
