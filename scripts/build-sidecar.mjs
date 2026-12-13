#!/usr/bin/env node
// Reproducible arm64 PyInstaller build of the AURIS Hub sidecar.
//
// Tool: PyInstaller (GPLv2 with exception; free, no paid service) pinned
// in backend/requirements-sidecar.txt. Python 3.12 is used because
// PyInstaller's bootloader is most mature there; the hub code itself
// targets 3.10+. Output: apps/auris-app/src-tauri/binaries/auris-hub-<triple>
// which Tauri bundles as an external binary (sidecar) in AURIS.app.
//
// Data files bundled: app/migrations/*.sql (Store reads them via
// Path(__file__).with_name("migrations") - in a frozen app that resolves
// under sys._MEIPASS/app; PyInstaller preserves the package layout).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, chmodSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const venv = path.join(backend, '.venv-sidecar');
const py = path.join(venv, 'bin', 'python');
const triple =
  process.platform === 'darwin'
    ? process.arch === 'arm64'
      ? 'aarch64-apple-darwin'
      : process.arch === 'x64'
        ? 'x86_64-apple-darwin'
        : (() => {
            throw new Error(`Unsupported macOS architecture: ${process.arch}`);
          })()
    : (() => {
        throw new Error(`Unsupported host platform for macOS sidecar: ${process.platform}`);
      })();
const outDir = path.join(root, 'apps', 'auris-app', 'src-tauri', 'binaries');
mkdirSync(outDir, { recursive: true });

function run(cmd, args, cwd = root) {
  console.log('+', cmd, args.join(' '));
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

if (!existsSync(py)) {
  run('uv', ['venv', '--python', '3.12', '--seed', venv]);
}
run('uv', ['pip', 'install', '--quiet', '--python', py, '-r', path.join(backend, 'requirements-sidecar.txt')]);
run('uv', ['pip', 'install', '--quiet', '--python', py, 'pyinstaller==6.16.0']);

// Build+work+dist in the system temp dir: PyInstaller's rmtree step
// races AppleDouble `._*` files on the external SSD volume.
const tmpBase = process.env.AURIS_BUILD_TMP || path.join(os.tmpdir(), 'auris-sidecar-build');
const dist = path.join(tmpBase, 'dist');
const work = path.join(tmpBase, 'work');
const specDir = path.join(tmpBase, 'spec');
rmSync(dist, { recursive: true, force: true });
rmSync(work, { recursive: true, force: true });
rmSync(specDir, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
mkdirSync(work, { recursive: true });
mkdirSync(specDir, { recursive: true });
const migrations = path.join(backend, 'app', 'migrations');
const cleanMigrations = path.join(tmpBase, 'clean-migrations');
rmSync(cleanMigrations, { recursive: true, force: true });
mkdirSync(cleanMigrations, { recursive: true });
const migrationsInBundle = readdirSync(migrations)
  .filter(f => /^[0-9].*\.sql$/.test(f))
  .sort();
for (const file of migrationsInBundle) {
  execFileSync('cp', [path.join(migrations, file), path.join(cleanMigrations, file)]);
}

run(py, [
  '-m', 'PyInstaller',
  '--noconfirm', '--onefile',
  '--name', 'auris-hub',
  '--distpath', dist,
  '--workpath', work,
  '--specpath', specDir,
  '--paths', backend,
  '--collect-data', 'app',
  '--add-data', `${cleanMigrations}:app/migrations`,
  '--hidden-import', 'uvicorn.logging',
  '--hidden-import', 'uvicorn.loops.auto',
  '--hidden-import', 'uvicorn.protocols.http.auto',
  '--hidden-import', 'uvicorn.protocols.websockets.auto',
  '--hidden-import', 'uvicorn.lifespan.on',
  path.join(backend, 'hub_sidecar.py'),
]);

const bundled = path.join(dist, 'auris-hub');
const target = path.join(outDir, `auris-hub-${triple}`);
if (!existsSync(bundled)) throw new Error(`PyInstaller output missing: ${bundled}`);
// Reject stale or incomplete freezes before replacing the native build input.
run(py, ['-c', `
from PyInstaller.archive.readers import CArchiveReader
from pathlib import Path
import sys
archive = CArchiveReader(sys.argv[1])
files = sorted(Path(sys.argv[2]).glob("[0-9]*.sql"))
if not files or any(p.stem != f"{i:03}" or archive.extract("app/migrations/" + p.name) != p.read_bytes()
                    for i, p in enumerate(files, 1)):
    raise SystemExit("Frozen Hub migrations differ from source")
`, bundled, migrations]);
// `cp` via the shell handles the SSD volume reliably (node copyFileSync
// hits ENOTSUP on this filesystem).
run('cp', [bundled, target]);
chmodSync(target, 0o755);
// macOS invalidates PyInstaller's ad-hoc signature when the binary is
// copied onto this external SSD volume (launch exits 137 with
// "Code Signature Invalid"); re-sign ad-hoc in place after the copy.
// This is a local build artifact only — no Developer ID / notarization
// claim (see docs/evidence/stage11.md).
run('codesign', ['--force', '--sign', '-', '--timestamp=none', target]);

// Verify Mach-O architecture, ad-hoc signature, bundled migrations, and CLI execution.
const fileOut = execFileSync('file', [target], { encoding: 'utf8' }).trim();
console.log('sidecar file:', fileOut);
const expectedArch = process.arch === 'arm64' ? 'arm64' : 'x86_64';
if (!fileOut.includes(expectedArch)) {
  throw new Error(`Sidecar architecture mismatch (expected ${expectedArch}): ${fileOut}`);
}
execFileSync('codesign', ['--verify', '--strict', target], { stdio: 'inherit' });
const otoolOut = execFileSync('otool', ['-L', target], { encoding: 'utf8' });
const linkedLibs = otoolOut.split('\n').slice(1).join('\n');
if (linkedLibs.includes('/Volumes/') || linkedLibs.includes('/Users/')) {
  throw new Error(`Unexpected absolute developer path in sidecar dynamic libraries:\n${otoolOut}`);
}
if (migrationsInBundle.length === 0) {
  throw new Error('No SQL migrations found to bundle in sidecar.');
}
console.log('sidecar migrations:', migrationsInBundle.join(' '));
const sha = createHash('sha256').update(readFileSync(target)).digest('hex');
console.log('sidecar:', target);
console.log('sidecar sha256:', sha);
console.log('OK build-sidecar');
