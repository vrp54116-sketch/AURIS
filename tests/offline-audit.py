"""Audit local production artifacts and installed metadata without a registry."""
import collections
import importlib.metadata
import json
import subprocess
import zipfile
from pathlib import Path

cache = Path(".cache/s12")
licenses = json.loads((cache / "licenses").read_text())
print("pnpm name/version counts", {k: sum(len(p["versions"]) for p in v)
                                   for k, v in licenses.items()})
for file in ("cargo.json", "cargo-android.json"):
    packages = json.loads((cache / file).read_text())["packages"]
    print(file, len(packages), "missing", [p["name"] for p in packages
                                           if not (p["license"] or p["license_file"])])
for env in (".venv", ".venv-sidecar"):
    site, = Path("backend", env, "lib").glob("python*/site-packages")
    deps = [importlib.metadata.Distribution.at(d) for d in site.glob("*.dist-info") if d.is_dir()]
    print(env, len(deps), "missing", [p.name for p in deps if not (
        p.metadata.get("License-Expression") or p.metadata.get("License") or
        p.metadata.get("License-File") or any(x.startswith("License ::") for x in
                                            p.metadata.get_all("Classifier", [])))])
dist = Path("apps/auris-app/dist")
markers = [b"__test/", b"AURIS_TEST_", b"test-only passphrase", b"Playwright fixture",
           b"stage09-secret-marker", b"stage10-secret-marker", b"debug_auth",
           b"bypassAuth", b"tests.bridge_server", b"heldout.tsv"]
markers.extend(row.split(b"\t")[-1] for row in Path("backend/tests/heldout.tsv").read_bytes().splitlines())
def check(name, data):
    assert not any(marker in data for marker in markers), name

files = [f for f in dist.rglob("*") if f.is_file() and not f.name.startswith("._")]
for file in files:
    check(file, file.read_bytes())
with zipfile.ZipFile(dist / "AURIS-Bridge.zip") as z:
    for name in z.namelist():
        check(name, z.read(name))
    print("dist", len(files), "zip", len(z.namelist()))
listing = subprocess.check_output([
    "backend/.venv-sidecar/bin/pyi-archive_viewer", "-l", "-r",
    "apps/auris-app/src-tauri/binaries/auris-hub-aarch64-apple-darwin"])
check("sidecar listing", listing)
assert b"app/migrations/009.sql" in listing
assert b"app/migrations/010.sql" in listing
assert b"tests.benchmark" not in listing
print("sidecar listing OK")
resolutions = [line for line in Path("pnpm-lock.yaml").read_text().splitlines()
               if line.strip().startswith("resolution:")]
assert resolutions and all("integrity: sha512-" in line for line in resolutions)
print("pnpm SHA512 entries", len(resolutions))
import hashlib
import re
import tomllib

locked = tomllib.loads(Path("apps/auris-app/src-tauri/Cargo.lock").read_text())["package"]
registry = [p for p in locked if p.get("source", "").startswith("registry+")]
assert registry and all(re.fullmatch("[a-f0-9]{64}", p["checksum"]) for p in registry)
print("Cargo registry checksums", len(registry))
archive = (dist / "AURIS-Bridge.zip").read_bytes()
manifest = json.loads((dist / "AURIS-Bridge.manifest.json").read_text())
assert hashlib.sha256(archive).hexdigest() == manifest["sha256"]
assert archive == Path("apps/auris-app/src-tauri/resources/AURIS-Bridge.zip").read_bytes()
print("same archive in dist and native resources")
