import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const output = 'apps/auris-bridge/.output';
const unpackedDir = join(output, 'chrome-mv3');
const manifestRaw = await readFile(join(unpackedDir, 'manifest.json'), 'utf8');
const manifest = JSON.parse(manifestRaw);
const { version } = manifest;
if (!version || manifest.manifest_version !== 3 || !manifest.key) {
  throw new Error('Invalid MV3 manifest.json in unpacked extension build.');
}

const extensionId = createHash('sha256')
  .update(Buffer.from(manifest.key, 'base64'))
  .digest('hex')
  .slice(0, 32)
  .replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 16)));

const zipSrc = join(output, `aurisbridge-${version}-chrome.zip`);
const zipBytes = await readFile(zipSrc);
if (zipBytes.length < 4 || zipBytes[0] !== 0x50 || zipBytes[1] !== 0x4b) {
  throw new Error(`Invalid ZIP header in ${zipSrc}`);
}

// Validate archive integrity, root manifest.json, zero zip-slip entries,
// zero source maps / private paths / test secrets, and byte-for-byte parity with unpacked dir.
const verifyScript = `
import json, pathlib, stat, sys, zipfile

zip_path = pathlib.Path(sys.argv[1])
unpacked = pathlib.Path(sys.argv[2])
forbidden_bytes = [
    b"/Users/",
    b"/Volumes/",
    b"C:\\\\Users\\\\",
    b"sourceMappingURL",
    b"Playwright fixture only",
]
file_count = 0
with zipfile.ZipFile(zip_path) as zf:
    infos = zf.infolist()
    names = [i.filename for i in infos]
    if "manifest.json" not in names:
        raise SystemExit("manifest.json missing at archive root")
    for info in infos:
        name = info.filename
        if not name or name.startswith("/") or "\\\\" in name or "\\x00" in name:
            raise SystemExit(f"Unsafe path in ZIP: {name!r}")
        parts = name.rstrip("/").split("/")
        if any(p in ("", ".", "..") for p in parts):
            raise SystemExit(f"Zip-slip component in ZIP: {name!r}")
        if any(p.startswith("._") or p == ".DS_Store" for p in parts):
            raise SystemExit(f"OS metadata entry in ZIP: {name!r}")
        if name.endswith(".map"):
            raise SystemExit(f"Source map found in extension ZIP: {name!r}")
        mode = (info.external_attr >> 16) & 0o170000
        if mode == stat.S_IFLNK:
            raise SystemExit(f"Symlink entry forbidden in ZIP: {name!r}")
        if info.is_dir():
            continue
        file_count += 1
        data = zf.read(info)
        for needle in forbidden_bytes:
            if needle in data:
                raise SystemExit(f"Forbidden marker {needle!r} in {name}")
        disk = unpacked / name
        if not disk.is_file() or disk.read_bytes() != data:
            raise SystemExit(f"Archive entry mismatch against unpacked build: {name}")

disk_files = [
    p for p in unpacked.rglob("*")
    if p.is_file() and not p.name.startswith("._") and p.name != ".DS_Store"
]
if len(disk_files) != file_count:
    raise SystemExit(f"File count mismatch: zip={file_count} unpacked={len(disk_files)}")
print(json.dumps({"files": file_count}))
`;

const verified = JSON.parse(
  execFileSync('python3', ['-c', verifyScript, zipSrc, unpackedDir], { encoding: 'utf8' }).trim(),
);

const sha256 = createHash('sha256').update(zipBytes).digest('hex');
let commit = 'unknown';
let dirty = false;
try {
  commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  dirty =
    execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {
      encoding: 'utf8',
    }).trim().length > 0;
} catch {
  commit = 'unknown';
}

const archiveManifest = {
  filename: 'AURIS-Bridge.zip',
  version,
  extensionId,
  sha256,
  bytes: zipBytes.length,
  files: verified.files,
  commit,
  dirty,
  manifestRoot: true,
};

await mkdir('apps/auris-app/public', { recursive: true });
await mkdir('apps/auris-app/src-tauri/resources', { recursive: true });

await copyFile(zipSrc, 'apps/auris-app/public/AURIS-Bridge.zip');
await writeFile(
  'apps/auris-app/public/AURIS-Bridge.manifest.json',
  JSON.stringify(archiveManifest, null, 2) + '\n',
);
await copyFile(zipSrc, 'apps/auris-app/src-tauri/resources/AURIS-Bridge.zip');
await writeFile(
  'apps/auris-app/src-tauri/resources/AURIS-Bridge.manifest.json',
  JSON.stringify(archiveManifest, null, 2) + '\n',
);
