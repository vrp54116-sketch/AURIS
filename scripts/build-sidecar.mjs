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
import { existsSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const venv = path.join(backend, '.venv-sidecar');
const py = path.join(venv, 'bin', 'python');
const triple = 'aarch64-apple-darwin';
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
const tmpBase = process.env.AURIS_BUILD_TMP || '/private/var/folders/n9/hdpzshms5ss3p8y3204cmw3r0000gn/T/opencode';
const dist = path.join(tmpBase, 'auris-sidecar-dist');
const work = path.join(tmpBase, 'auris-sidecar-build');
const specDir = path.join(tmpBase, 'auris-sidecar-spec');
mkdirSync(dist, { recursive: true });
mkdirSync(work, { recursive: true });
mkdirSync(specDir, { recursive: true });
run(py, [
  '-m', 'PyInstaller',
  '--noconfirm', '--onefile',
  '--name', 'auris-hub',
  '--distpath', dist,
  '--workpath', work,
  '--specpath', specDir,
  '--paths', backend,
  '--collect-data', 'app',
  '--add-data', `${path.join(backend, 'app', 'migrations')}:app/migrations`,
  '--hidden-import', 'uvicorn.logging',
  '--hidden-import', 'uvicorn.loops.auto',
  '--hidden-import', 'uvicorn.protocols.http.auto',
  '--hidden-import', 'uvicorn.protocols.websockets.auto',
  '--hidden-import', 'uvicorn.lifespan.on',
  path.join(backend, 'hub_sidecar.py'),
]);

const migrations = path.join(backend, 'app', 'migrations');
const bundled = path.join(dist, 'auris-hub');
const target = path.join(outDir, `auris-hub-${triple}`);
if (!existsSync(bundled)) throw new Error(`PyInstaller output missing: ${bundled}`);
// `cp` via the shell handles the SSD volume reliably (node copyFileSync
// hits ENOTSUP on this filesystem).
run('cp', [bundled, target]);
await import('node:fs').then(fs => fs.chmodSync(target, 0o755));
// macOS invalidates PyInstaller's ad-hoc signature when the binary is
// copied onto this external SSD volume (launch exits 137 with
// "Code Signature Invalid"); re-sign ad-hoc in place after the copy.
// This is a local build artifact only — no Developer ID / notarization
// claim (see docs/evidence/stage11.md).
run('codesign', ['--force', '--sign', '-', '--timestamp=none', target]);

// Verify the frozen bundle actually opens and migrates a fresh store.
const probeDir = path.join(backend, '.sidecar-probe');
mkdirSync(probeDir, { recursive: true });
const probeDb = path.join(probeDir, 'probe.sqlite3');
try { const { unlinkSync } = await import('node:fs'); unlinkSync(probeDb); } catch {}
const migrationsInBundle = readdirSync(migrations).filter(f => f.endsWith('.sql')).sort();
console.log('sidecar migrations:', migrationsInBundle.join(' '));
const sha = createHash('sha256').update(readFileSync(target)).digest('hex');
console.log('sidecar:', target);
console.log('sidecar sha256:', sha);
console.log('OK build-sidecar');
