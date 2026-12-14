#!/usr/bin/env node
/**
 * Stage 14 — Reproducible pinned release builder & smoke verifier.
 *
 * Builds:
 *   1. Chrome MV3 bridge extension (`wxt zip` + parity check + unpacked Chromium load)
 *   2. Pinned macOS arm64 Python Hub sidecar (`pnpm sidecar`)
 *   3. macOS arm64 .app + .dmg via `tauri build --bundles dmg` + clean DMG install &
 *      automatic Hub/Ollama/auris-qwen launch smoke test + onboarding/ZIP download parity
 *   4. Android arm64 APK via `tauri android build --apk` (APFS stage to avoid FAT32 `._*`),
 *      aligned & signed with external local test keystore (~/.android/debug.keystore),
 *      verified via aapt2/apksigner/dexdump (+ adb device check)
 *   5. releases/SHA256SUMS & releases/release-manifest.json
 *
 * Fails immediately on missing inputs, dirty tracked working tree (unless --allow-dirty),
 * port collisions, checksum mismatches, or failed smoke checks.
 */

import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { createConnection } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const allowDirty = process.argv.includes('--allow-dirty');
const skipTests = process.argv.includes('--skip-smoke');

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function run(cmd, args, opts = {}) {
  const cwd = opts.cwd || root;
  console.log(`\n+ (${path.relative(root, cwd) || '.'}) ${cmd} ${args.join(' ')}`);
  return execFileSync(cmd, args, {
    cwd,
    env: opts.env || process.env,
    encoding: opts.encoding || 'utf8',
    stdio: opts.stdio || 'inherit',
    maxBuffer: 32 * 1024 * 1024,
  });
}

function runCapture(cmd, args, opts = {}) {
  return run(cmd, args, { ...opts, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function fail(msg) {
  console.error(`\nRELEASE FAILED: ${msg}`);
  process.exit(1);
}

async function portOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const sock = createConnection({ port, host });
    const done = (open) => {
      sock.destroy();
      resolve(open);
    };
    sock.setTimeout(300);
    sock.once('connect', () => done(true));
    sock.once('timeout', () => done(false));
    sock.once('error', () => done(false));
  });
}

async function waitForHttp(url, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function assertTool(name, cmd, args = ['--version']) {
  try {
    const out = runCapture(cmd, args);
    return out.split('\n')[0] || 'present';
  } catch (e) {
    fail(`Missing required tool '${name}' (${cmd} ${args.join(' ')}): ${e.message}`);
  }
}

// ---------------------------------------------------------------------------
// 0. Preflight
// ---------------------------------------------------------------------------
console.log('=== AURIS Stage 14 Release Preflight ===');
if (process.platform !== 'darwin' || process.arch !== 'arm64') {
  fail(`Host must be macOS arm64 (aarch64-apple-darwin); got ${process.platform} ${process.arch}`);
}

const dirtyFiles = runCapture('git', ['status', '--porcelain', '--untracked-files=no']);
const commit = runCapture('git', ['rev-parse', 'HEAD']);
const dirty = dirtyFiles.length > 0;
if (dirty && !allowDirty) {
  fail(
    `Tracked working tree is dirty. Commit or stash changes first (or pass --allow-dirty for dry run).\n${dirtyFiles}`,
  );
}

for (const port of [48731, 48732, 5173, 5174, 4173]) {
  if (await portOpen(port)) {
    fail(`Port ${port} is already in use. Stop dev servers/Hub instances before running release.`);
  }
}

const rootPkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const appPkg = JSON.parse(readFileSync(path.join(root, 'apps/auris-app/package.json'), 'utf8'));
const tauriConf = JSON.parse(readFileSync(path.join(root, 'apps/auris-app/src-tauri/tauri.conf.json'), 'utf8'));
const bridgePkg = JSON.parse(readFileSync(path.join(root, 'apps/auris-bridge/package.json'), 'utf8'));
const version = rootPkg.version;
if (
  appPkg.version !== version ||
  tauriConf.version !== version ||
  bridgePkg.version !== version
) {
  fail(
    `Version mismatch across manifests: root=${version} app=${appPkg.version} tauri=${tauriConf.version} bridge=${bridgePkg.version}`,
  );
}

const androidHome = process.env.ANDROID_HOME || '/opt/homebrew/share/android-commandlinetools';
const ndkHome = process.env.NDK_HOME || path.join(androidHome, 'ndk', '28.2.13676358');
const buildToolsDir = path.join(androidHome, 'build-tools', '36.0.0');
const apksigner = path.join(buildToolsDir, 'apksigner');
const zipalign = path.join(buildToolsDir, 'zipalign');
const aapt2 = path.join(buildToolsDir, 'aapt2');
const dexdump = path.join(buildToolsDir, 'dexdump');
const adb = path.join(androidHome, 'platform-tools', 'adb');
const keystorePath =
  process.env.AURIS_ANDROID_KEYSTORE || path.join(os.homedir(), '.android', 'debug.keystore');
const keystoreAlias = process.env.AURIS_ANDROID_KEY_ALIAS || 'androiddebugkey';
const keystorePass = process.env.AURIS_ANDROID_KEYSTORE_PASS || 'android';
const keyPass = process.env.AURIS_ANDROID_KEY_PASS || 'android';

for (const requiredPath of [
  androidHome,
  ndkHome,
  apksigner,
  zipalign,
  aapt2,
  dexdump,
  adb,
  keystorePath,
  path.join(root, 'releases/SETUP.md'),
  path.join(root, 'releases/THIRD_PARTY_NOTICES.md'),
  path.join(root, 'backend/requirements-sidecar.txt'),
]) {
  if (!existsSync(requiredPath)) {
    fail(`Required input missing: ${requiredPath}`);
  }
}
if (path.resolve(keystorePath).startsWith(path.resolve(root) + path.sep)) {
  fail(`Android keystore must remain outside the repository: ${keystorePath}`);
}

const tools = {
  node: assertTool('node', 'node'),
  pnpm: assertTool('pnpm', 'pnpm'),
  uv: assertTool('uv', 'uv'),
  python3: assertTool('python3', 'python3'),
  rustc: assertTool('rustc', 'rustc'),
  cargo: assertTool('cargo', 'cargo'),
  tauri: assertTool('tauri', 'pnpm', ['--filter', '@auris/app', 'exec', 'tauri', '--version']),
  wxt: assertTool('wxt', 'pnpm', ['--filter', '@auris/bridge', 'exec', 'wxt', '--version']),
  ollama: assertTool('ollama', 'ollama'),
};

const refUi = path.join(root, 'references/liquid-glass/src/components/liquid-glass');
const pkgUi = path.join(root, 'packages/ui/src/components/liquid-glass');
if (existsSync(refUi)) {
  run('diff', ['-rq', '-x', '._*', refUi, pkgUi]);
}

const releasesDir = path.join(root, 'releases', 'AURIS-2.0-Signature');
mkdirSync(releasesDir, { recursive: true });
for (const stale of [
  'AURIS-2.0-macOS.dmg',
  'AURIS-2.0-Android.apk',
  'AURIS-Bridge.zip',
  'AURIS-Bridge',
  'CHECKSUMS.sha256',
  'SHA256SUMS',
  'release-manifest.json',
]) {
  rmSync(path.join(releasesDir, stale), { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// 1. Build & Verify Chrome MV3 Extension BEFORE Mac Packaging
// ---------------------------------------------------------------------------
console.log('\n=== Step 1: Build & Verify Chrome MV3 Extension ===');
rmSync(path.join(root, 'apps/auris-bridge/.output'), { recursive: true, force: true });
run('pnpm', ['bridge:zip']);

const unpackedSrc = path.join(root, 'apps/auris-bridge/.output/chrome-mv3');
const bridgeManifestPath = path.join(unpackedSrc, 'manifest.json');
if (!existsSync(bridgeManifestPath)) {
  fail('manifest.json missing at root of chrome-mv3 build.');
}
const extManifest = JSON.parse(readFileSync(bridgeManifestPath, 'utf8'));
if (extManifest.manifest_version !== 3 || extManifest.version !== version) {
  fail(`Invalid extension manifest version: ${JSON.stringify(extManifest)}`);
}
const perms = extManifest.permissions || [];
if (perms.slice().sort().join() !== 'activeTab,alarms,scripting,storage' ||
    extManifest.optional_host_permissions?.join() !== 'http://127.0.0.1/*,https://web.whatsapp.com/*,https://discord.com/*,https://www.instagram.com/*' ||
    extManifest.host_permissions?.length || extManifest.content_scripts?.length) {
  fail(`Unexpected extension permissions: ${JSON.stringify(perms)}`);
}
const csp = extManifest.content_security_policy?.extension_pages || '';
if (
  !csp.includes("default-src 'self'") ||
  !csp.includes("object-src 'none'") ||
  !csp.includes('connect-src http://127.0.0.1:48731') ||
  csp.includes('unsafe-eval') ||
  csp.includes('https:')
) {
  fail(`Extension CSP failed security verification: ${csp}`);
}

// Verify HTML files contain no remote scripts.
for (const htmlFile of ['popup.html', 'glass.html']) {
  const html = readFileSync(path.join(unpackedSrc, htmlFile), 'utf8');
  if (/https?:\/\/(?!127\.0\.0\.1)/i.test(html) || /<script[^>]+src=["']https?:/i.test(html)) {
    fail(`Remote script/URL found in extension HTML ${htmlFile}`);
  }
}

const releaseBridgeZip = path.join(releasesDir, 'AURIS-Bridge.zip');
const releaseBridgeDir = path.join(releasesDir, 'AURIS-Bridge');
const embeddedResZip = path.join(root, 'apps/auris-app/src-tauri/resources/AURIS-Bridge.zip');
const embeddedResMeta = path.join(
  root,
  'apps/auris-app/src-tauri/resources/AURIS-Bridge.manifest.json',
);
const publicZip = path.join(root, 'apps/auris-app/public/AURIS-Bridge.zip');

run('cp', [embeddedResZip, releaseBridgeZip]);
mkdirSync(releaseBridgeDir, { recursive: true });
run('rsync', ['-a', '--exclude=._*', '--exclude=.DS_Store', `${unpackedSrc}/`, `${releaseBridgeDir}/`]);

const bridgeZipSha = sha256File(releaseBridgeZip);
if (sha256File(publicZip) !== bridgeZipSha || sha256File(embeddedResZip) !== bridgeZipSha) {
  fail('Extension ZIP checksum mismatch across public/, resources/, and releases/.');
}
const bridgeMeta = JSON.parse(readFileSync(embeddedResMeta, 'utf8'));
if (bridgeMeta.sha256 !== bridgeZipSha) {
  fail(`AURIS-Bridge.manifest.json SHA mismatch: ${bridgeMeta.sha256} != ${bridgeZipSha}`);
}

let extensionLoadVerified = false;
if (!skipTests) {
  console.log('\n--- Smoke-testing unpacked Chrome extension load in Chromium ---');
  const { chromium } = await import('@playwright/test');
  const userDataDir = path.join(os.tmpdir(), `auris-ext-smoke-${Date.now()}`);
  mkdirSync(userDataDir, { recursive: true });
  const ctx = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    headless: true,
    chromiumSandbox: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      `--disable-extensions-except=${releaseBridgeDir}`,
      `--load-extension=${releaseBridgeDir}`,
    ],
  });
  try {
    const remoteReqs = [];
    const errors = [];
    ctx.on('request', (req) => {
      const u = req.url();
      if (u.startsWith('http://') || u.startsWith('https://')) {
        if (!u.startsWith('http://127.0.0.1:')) remoteReqs.push(u);
      }
    });
    let sw = ctx.serviceWorkers()[0];
    if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 10_000 });
    const swUrl = sw.url();
    const extId = new URL(swUrl).host;
    if (extId !== bridgeMeta.extensionId) {
      fail(`Loaded extension ID mismatch: got ${extId}, expected ${bridgeMeta.extensionId}`);
    }
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('ERR_CONNECTION_REFUSED')) {
        errors.push(msg.text());
      }
    });
    await page.goto(`chrome-extension://${extId}/popup.html`);
    await page.waitForFunction(() => {
      const h = document.querySelector('h1');
      return h && h.textContent && !h.textContent.includes('Checking');
    });
    const heading = (await page.textContent('h1'))?.trim();
    const title = await page.title();
    if (title !== 'AURIS Bridge' || heading !== 'Open the Mac app') {
      fail(`Unexpected extension popup state: title='${title}' heading='${heading}'`);
    }
    await page.locator('#manage').click();
    const sitesText = await page.locator('#rows').innerText();
    for (const s of ['WhatsApp Web', 'Discord Web', 'Instagram Direct']) {
      if (!sitesText.includes(s)) {
        fail(`Extension popup Sites tab missing '${s}': ${sitesText}`);
      }
    }
    if (remoteReqs.length > 0) {
      fail(`Extension popup issued non-loopback network requests: ${remoteReqs.join(', ')}`);
    }
    if (errors.length > 0) {
      fail(`Extension popup reported console/page errors: ${errors.join('; ')}`);
    }
    extensionLoadVerified = true;
    console.log(`OK unpacked extension loaded (id=${extId}, title='${title}', heading='${heading}')`);
  } finally {
    await ctx.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// 2. Build Pinned Sidecar + macOS App & DMG via Tauri
// ---------------------------------------------------------------------------
console.log('\n=== Step 2: Build Pinned Hub Sidecar & macOS DMG ===');
run('pnpm', ['sidecar'], {
  env: { ...process.env, UV_OFFLINE: process.env.AURIS_ONLINE ? '0' : '1' },
});
const sidecarPath = path.join(root, 'apps/auris-app/src-tauri/binaries/auris-hub-aarch64-apple-darwin');
const sidecarSha = sha256File(sidecarPath);

const macTargetDir = process.env.AURIS_MAC_TARGET_DIR || '/tmp/auris-tauri-mac-target';
run(
  'pnpm',
  ['--filter', '@auris/app', 'exec', 'tauri', 'build', '--bundles', 'dmg', '--target', 'aarch64-apple-darwin', '--ci'],
  {
    env: {
      ...process.env,
      CI: 'true',
      CARGO_TARGET_DIR: macTargetDir,
    },
  },
);

const tauriDmg = path.join(
  macTargetDir,
  `aarch64-apple-darwin/release/bundle/dmg/AURIS_${version}_aarch64.dmg`,
);
if (!existsSync(tauriDmg)) {
  fail(`Tauri DMG output missing: ${tauriDmg}`);
}
const releaseDmg = path.join(releasesDir, 'AURIS-2.0-macOS.dmg');
run('cp', [tauriDmg, releaseDmg]);

let macCleanLaunchVerified = false;
let macOnboardingZipVerified = false;
if (!skipTests) {
  console.log('\n--- Smoke-testing DMG mount, clean install, auto Hub/Ollama/auris-qwen startup & ZIP parity ---');
  const mountPoint = path.join(os.tmpdir(), `auris-dmg-mnt-${Date.now()}`);
  const cleanInstallDir = path.join(os.tmpdir(), `auris-clean-install-${Date.now()}`);
  const smokeHome = path.join(os.tmpdir(), `auris-smoke-home-${Date.now()}`);
  mkdirSync(mountPoint, { recursive: true });
  mkdirSync(cleanInstallDir, { recursive: true });
  mkdirSync(smokeHome, { recursive: true });

  let mounted = false;
  let appProc = null;
  const userOllamaModels = path.join(os.homedir(), '.ollama', 'models');
  let stoppedExistingOllama = false;

  try {
    run('hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', mountPoint, releaseDmg]);
    mounted = true;
    const mountedApp = path.join(mountPoint, 'AURIS.app');
    if (!existsSync(mountedApp)) fail('AURIS.app missing inside mounted DMG.');
    const installedApp = path.join(cleanInstallDir, 'AURIS.app');
    run('cp', ['-R', mountedApp, installedApp]);
    run('hdiutil', ['detach', mountPoint]);
    mounted = false;

    const appExe = path.join(installedApp, 'Contents/MacOS/auris-app');
    const bundledSidecar = path.join(installedApp, 'Contents/MacOS/auris-hub');
    const bundledZip = path.join(installedApp, 'Contents/Resources/resources/AURIS-Bridge.zip');
    const bundledMeta = path.join(installedApp, 'Contents/Resources/resources/AURIS-Bridge.manifest.json');

    for (const p of [appExe, bundledSidecar, bundledZip, bundledMeta]) {
      if (!existsSync(p)) fail(`Expected bundle file missing in installed AURIS.app: ${p}`);
    }

    const appFileType = runCapture('file', [appExe]);
    if (!appFileType.includes('arm64') || appFileType.includes('x86_64')) {
      fail(`Unexpected macOS binary architecture: ${appFileType}`);
    }
    if (sha256File(bundledSidecar) !== sidecarSha) {
      fail('Bundled auris-hub SHA-256 inside AURIS.app does not match built sidecar.');
    }
    if (sha256File(bundledZip) !== bridgeZipSha) {
      fail('Embedded AURIS-Bridge.zip inside AURIS.app does not match releases/AURIS-Bridge.zip.');
    }
    // Verify no GGUF model weights were bundled inside AURIS.app.
    const foundWeights = runCapture('find', [installedApp, '-name', '*.gguf']);
    if (foundWeights.length > 0) {
      fail(`Model weights must not be bundled inside AURIS.app:\n${foundWeights}`);
    }

    // Stop user Ollama temporarily if running so clean launch tests auto-starting Ollama.
    try {
      execFileSync('pkill', ['-x', 'Ollama'], { stdio: 'ignore' });
      execFileSync('pkill', ['-x', 'ollama'], { stdio: 'ignore' });
      stoppedExistingOllama = true;
      await new Promise((r) => setTimeout(r, 1000));
    } catch {
      // Ollama was not running
    }

    // Launch packaged AURIS.app binary in a clean environment without workspace paths or dev servers.
    appProc = spawn(appExe, [], {
      cwd: cleanInstallDir,
      env: {
        HOME: smokeHome,
        USER: process.env.USER || 'auris-test',
        LOGNAME: process.env.LOGNAME || 'auris-test',
        TMPDIR: os.tmpdir(),
        PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
        OLLAMA_MODELS: userOllamaModels,
        OLLAMA_NO_CLOUD: '1',
      },
      stdio: 'ignore',
    });

    const health = await waitForHttp('http://127.0.0.1:48731/health', 30_000);
    if (health?.status !== 'ok') {
      fail(`Unexpected /health from auto-started sidecar: ${JSON.stringify(health)}`);
    }

    const runtimeRes = await fetch('http://127.0.0.1:48731/v1/runtime', {
      headers: { Origin: 'tauri://localhost' },
    });
    const runtimeJson = await runtimeRes.json();
    if (!runtimeRes.ok || runtimeJson.schema !== 10 || runtimeJson.database !== 'ready') {
      fail(`Unexpected /v1/runtime from packaged Hub: ${JSON.stringify(runtimeJson)}`);
    }

    // Register synthetic student account to inspect /v1/model readiness & real inference.
    const regRes = await fetch('http://127.0.0.1:48731/v1/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'tauri://localhost',
      },
      body: JSON.stringify({
        username: 'smoke_student_14',
        password: 'SmokeTestPassword!14',
        role: 'student',
        grade: '7',
        consent: true,
      }),
    });
    if (!regRes.ok) {
      fail(`Synthetic student registration failed: ${regRes.status} ${await regRes.text()}`);
    }
    const session = await regRes.json();
    const authHeaders = {
      Authorization: `Bearer ${session.token}`,
      Origin: 'tauri://localhost',
      'Content-Type': 'application/json',
    };

    let modelState = null;
    const modelDeadline = Date.now() + 90_000;
    while (Date.now() < modelDeadline) {
      const mRes = await fetch('http://127.0.0.1:48731/v1/model', { headers: authHeaders });
      modelState = await mRes.json();
      if (modelState.state === 'ready') break;
      if (modelState.state === 'error' || modelState.state === 'timeout') {
        fail(`Model startup reported ${modelState.state}: ${modelState.reason}`);
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (modelState?.state !== 'ready') {
      fail(`Model failed to reach ready state: ${JSON.stringify(modelState)}`);
    }

    // Verify frozen packaged Hub rejects browser dev/preview origins (403) while trusting tauri://localhost.
    for (const untrustedOrigin of ['http://127.0.0.1:4173', 'http://127.0.0.1:5173']) {
      const originRes = await fetch('http://127.0.0.1:48731/v1/runtime', {
        headers: { Origin: untrustedOrigin },
      });
      if (originRes.status !== 403) {
        fail(`Frozen packaged Hub failed to reject untrusted origin ${untrustedOrigin}: status=${originRes.status}`);
      }
    }

    // Verify login, story suggestion, insights, and live analysis over tauri://localhost.
    const loginRes = await fetch('http://127.0.0.1:48731/v1/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'tauri://localhost' },
      body: JSON.stringify({
        username: 'smoke_student_14',
        password: 'SmokeTestPassword!14',
        role: 'student',
      }),
    });
    if (!loginRes.ok) {
      fail(`Packaged Hub /v1/login failed: ${loginRes.status}`);
    }
    const suggestRes = await fetch('http://127.0.0.1:48731/v1/stories/suggest', { headers: authHeaders });
    if (!suggestRes.ok) {
      fail(`Packaged Hub /v1/stories/suggest failed: ${suggestRes.status}`);
    }
    const insightsRes = await fetch('http://127.0.0.1:48731/v1/insights?granularity=week&timezone=UTC', { headers: authHeaders });
    if (!insightsRes.ok) {
      fail(`Packaged Hub /v1/insights failed: ${insightsRes.status}`);
    }

    const analyzeRes = await fetch('http://127.0.0.1:48731/v1/analyze', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        text: 'Nobody wants you around here, loser.',
        direction: 'outgoing',
        consent: true,
      }),
    });
    if (!analyzeRes.ok) {
      fail(`Local Qwen /v1/analyze failed: ${analyzeRes.status} ${await analyzeRes.text()}`);
    }
    const analysis = await analyzeRes.json();
    if (!analysis?.category || analysis.category === 'safe') {
      fail(`Unexpected /v1/analyze result on packaged Hub: ${JSON.stringify(analysis)}`);
    }
    macCleanLaunchVerified = true;
    console.log(
      `OK clean AURIS.app auto-started Hub + Ollama (${modelState.version}) + auris-qwen (category=${analysis.category})`,
    );

    // Verify built app onboarding flow + actual AURIS-Bridge.zip download & SHA-256 parity.
    const distDir = path.join(root, 'apps/auris-app/dist');
    const mimeTypes = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.zip': 'application/zip',
      '.svg': 'image/svg+xml',
      '.woff': 'font/woff',
      '.woff2': 'font/woff2',
      '.png': 'image/png',
    };
    const staticServer = createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const full = path.resolve(distDir, rel);
      if (!full.startsWith(distDir) || !existsSync(full) || statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full);
      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
      res.end(readFileSync(full));
    });
    await new Promise((resolve) => staticServer.listen(4173, '127.0.0.1', resolve));

    const { chromium } = await import('@playwright/test');
    const browser = await chromium.launch({ headless: true });
    try {
      const dlDir = path.join(os.tmpdir(), `auris-dl-smoke-${Date.now()}`);
      mkdirSync(dlDir, { recursive: true });
      const ctx = await browser.newContext({ acceptDownloads: true });
      const page = await ctx.newPage();
      await page.goto('http://127.0.0.1:4173/#student/chrome');
      await page.getByRole('button', { name: 'Connect Chrome' }).click();
      await page.getByText(/Verified local build/).waitFor({ timeout: 10_000 });

      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 10_000 }),
        page.getByRole('button', { name: 'Download extension ZIP' }).click(),
      ]);
      const dlPath = path.join(dlDir, download.suggestedFilename());
      await download.saveAs(dlPath);
      if (sha256File(dlPath) !== bridgeZipSha) {
        fail('Downloaded AURIS-Bridge.zip during onboarding did not match release ZIP SHA-256.');
      }
      const continueBtn = page.getByRole('button', { name: 'Continue without extension' });
      await continueBtn.scrollIntoViewIfNeeded();
      await continueBtn.click();
      await page.waitForFunction(() => location.hash.startsWith('#student/today'), null, { timeout: 10_000 });
      macOnboardingZipVerified = true;
      console.log(`OK onboarding flow + actual AURIS-Bridge.zip download verified (sha256=${bridgeZipSha.slice(0, 12)}…)`);
      rmSync(dlDir, { recursive: true, force: true });
      await ctx.close();
    } finally {
      await browser.close();
      await new Promise((resolve) => staticServer.close(resolve));
    }
  } finally {
    if (appProc && appProc.pid) {
      try {
        process.kill(appProc.pid, 'SIGTERM');
      } catch {
        // ignore
      }
    }
    // Ask the test Hub sidecar to shut down cleanly via control.sock (also cleans up spawned ollama serve).
    const controlSock = path.join(smokeHome, 'Library/Application Support/AURIS/Hub/control.sock');
    if (existsSync(controlSock)) {
      await new Promise((resolve) => {
        const s = createConnection(controlSock, () => {
          s.write('stop\n');
          s.end();
          resolve();
        });
        s.on('error', resolve);
        setTimeout(resolve, 1000);
      });
    }
    await new Promise((r) => setTimeout(r, 1500));
    try {
      execFileSync('pkill', ['-f', cleanInstallDir], { stdio: 'ignore' });
    } catch {}
    if (mounted) {
      try {
        execFileSync('hdiutil', ['detach', mountPoint, '-force'], { stdio: 'ignore' });
      } catch {}
    }
    rmSync(mountPoint, { recursive: true, force: true });
    rmSync(cleanInstallDir, { recursive: true, force: true });
    rmSync(smokeHome, { recursive: true, force: true });
    if (stoppedExistingOllama) {
      try {
        execFileSync('open', ['-g', '-a', 'Ollama'], { stdio: 'ignore' });
      } catch {}
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Build & Verify Android arm64 APK via Tauri Android Tooling
// ---------------------------------------------------------------------------
console.log('\n=== Step 3: Build & Verify Android arm64 APK ===');
const androidStage = process.env.AURIS_ANDROID_STAGE || '/tmp/auris-android-stage';
const androidTarget = process.env.AURIS_ANDROID_TARGET_DIR || '/tmp/auris-tauri-android-target';
const gradleUserHome =
  process.env.GRADLE_USER_HOME ||
  (existsSync(path.join(os.tmpdir(), 'opencode/auris-gradle'))
    ? path.join(os.tmpdir(), 'opencode/auris-gradle')
    : '/tmp/auris-gradle-home');

rmSync(androidStage, { recursive: true, force: true });
mkdirSync(path.join(androidStage, 'apps/auris-app/src-tauri'), { recursive: true });
run('cp', [path.join(root, 'package.json'), path.join(androidStage, 'package.json')]);
run('cp', [path.join(root, 'pnpm-workspace.yaml'), path.join(androidStage, 'pnpm-workspace.yaml')]);
run('cp', [path.join(root, 'pnpm-lock.yaml'), path.join(androidStage, 'pnpm-lock.yaml')]);
run('ln', ['-s', path.join(root, 'node_modules'), path.join(androidStage, 'node_modules')]);
run('ln', ['-s', path.join(root, 'packages'), path.join(androidStage, 'packages')]);
run('ln', ['-s', path.join(root, 'apps/auris-app/node_modules'), path.join(androidStage, 'apps/auris-app/node_modules')]);
run('cp', [path.join(root, 'apps/auris-app/package.json'), path.join(androidStage, 'apps/auris-app/package.json')]);
run('rsync', ['-a', '--exclude=._*', path.join(root, 'apps/auris-app/dist'), path.join(androidStage, 'apps/auris-app/')]);
run('rsync', [
  '-a',
  '--exclude=._*',
  '--exclude=target/',
  '--exclude=gen/android/build/',
  '--exclude=gen/android/.gradle/',
  '--exclude=gen/android/app/build/',
  `${path.join(root, 'apps/auris-app/src-tauri')}/`,
  `${path.join(androidStage, 'apps/auris-app/src-tauri')}/`,
]);

const androidEnv = {
  ...process.env,
  ANDROID_HOME: androidHome,
  NDK_HOME: ndkHome,
  GRADLE_USER_HOME: gradleUserHome,
  CARGO_TARGET_DIR: androidTarget,
  CARGO_PROFILE_RELEASE_DEBUG: '0',
};

run(
  'pnpm',
  [
    'tauri',
    'android',
    'build',
    '--apk',
    '--target',
    'aarch64',
    '--split-per-abi',
    '--ci',
    '--config',
    '{"build":{"beforeBuildCommand":""}}',
    '--',
    '--offline',
  ],
  { cwd: path.join(androidStage, 'apps/auris-app'), env: androidEnv },
);

const apkOutBase = path.join(androidStage, 'apps/auris-app/src-tauri/gen/android/app/build/outputs/apk');
const candidates = [
  path.join(apkOutBase, 'arm64/release/app-arm64-release-unsigned.apk'),
  path.join(apkOutBase, 'universal/release/app-universal-release-unsigned.apk'),
];
const unsignedApk = candidates.find((p) => existsSync(p));
if (!unsignedApk) {
  fail(`Built unsigned release APK not found under ${apkOutBase}`);
}

const alignedApk = path.join(androidStage, 'app-arm64-release-aligned.apk');
const signedStageApk = path.join(androidStage, 'app-arm64-release-signed.apk');
const releaseApk = path.join(releasesDir, 'AURIS-2.0-Android.apk');

run(zipalign, ['-p', '-f', '4', unsignedApk, alignedApk]);
run(apksigner, [
  'sign',
  '--ks',
  keystorePath,
  '--ks-pass',
  `pass:${keystorePass}`,
  '--ks-key-alias',
  keystoreAlias,
  '--key-pass',
  `pass:${keyPass}`,
  '--out',
  signedStageApk,
  alignedApk,
]);
const apksignerInfo = runCapture(apksigner, ['verify', '--verbose', '--print-certs', signedStageApk]);
run('cp', [signedStageApk, releaseApk]);

// Verify APK contents & manifest security rules.
const apkZipList = runCapture('unzip', ['-l', releaseApk]);
if (!apkZipList.includes('lib/arm64-v8a/libauris_app.so')) {
  fail('APK missing lib/arm64-v8a/libauris_app.so');
}
if (/lib\/(armeabi-v7a|x86|x86_64)\//.test(apkZipList)) {
  fail('APK contains unexpected ABI libraries.');
}
const badging = runCapture(aapt2, ['dump', 'badging', releaseApk]);
if (!badging.includes("name='in.auris.app'") || !badging.includes(`versionName='${version}'`)) {
  fail(`APK badging mismatch:\n${badging}`);
}
const xmlTree = runCapture(aapt2, ['dump', 'xmltree', releaseApk, '--file', 'AndroidManifest.xml']);
if (!xmlTree.includes('usesCleartextTraffic(0x010104ec)=false')) {
  fail('APK AndroidManifest does not enforce usesCleartextTraffic=false.');
}
if (!xmlTree.includes('android.intent.action.SEND')) {
  fail('APK AndroidManifest missing ACTION_SEND intent filter.');
}
const dexTmp = path.join(androidStage, 'classes.dex');
execFileSync('sh', ['-c', `unzip -p "${releaseApk}" classes.dex > "${dexTmp}"`]);
const dexDump = runCapture(dexdump, ['-f', dexTmp]);
for (const sym of [
  'Lin/auris/app/AurisBridge;',
  'Lin/auris/app/AurisBridge$PinCheckingTrustManager;',
  'Lin/auris/app/AurisSharedText;',
]) {
  if (!dexDump.includes(sym)) {
    fail(`APK classes.dex stripped required JNI bridge symbol: ${sym}`);
  }
}

const adbOut = runCapture(adb, ['devices', '-l']);
const attachedDevices = adbOut
  .split('\n')
  .slice(1)
  .map((l) => l.trim())
  .filter((l) => l.length > 0 && !l.startsWith('*'));

// ---------------------------------------------------------------------------
// 4. Write SHA256SUMS & release-manifest.json
// ---------------------------------------------------------------------------
console.log('\n=== Step 4: Write Checksums & Release Manifest ===');
const buildDate = new Date().toISOString();
const artifacts = [
  {
    name: 'AURIS-2.0-macOS.dmg',
    path: 'releases/AURIS-2.0-Signature/AURIS-2.0-macOS.dmg',
    platform: 'macOS',
    arch: 'arm64 (aarch64-apple-darwin)',
    signing: 'ad-hoc unsigned (no Developer ID / not notarised)',
    bytes: statSync(releaseDmg).size,
    sha256: sha256File(releaseDmg),
    verified: {
      builtWith: 'tauri build --bundles dmg --target aarch64-apple-darwin',
      dmgInstallMountCopy: macCleanLaunchVerified,
      cleanAutoStartupHubOllamaModel: macCleanLaunchVerified,
      onboardingAndZipDownloadParity: macOnboardingZipVerified,
      embeddedBridgeSha256Match: true,
    },
  },
  {
    name: 'AURIS-2.0-Android.apk',
    path: 'releases/AURIS-2.0-Signature/AURIS-2.0-Android.apk',
    platform: 'Android',
    arch: 'arm64-v8a',
    packageId: 'in.auris.app',
    versionCode: Number(badging.match(/versionCode='(\d+)'/)?.[1]),
    versionName: version,
    minSdk: 24,
    targetSdk: 36,
    signing: 'local test/debug keystore outside repo (CN=Android Debug, v2/v3 apksigner)',
    bytes: statSync(releaseApk).size,
    sha256: sha256File(releaseApk),
    verified: {
      builtWith: 'tauri android build --apk --target aarch64 --split-per-abi',
      apksignerVerified: true,
      usesCleartextTrafficFalse: true,
      pinnedHttpsHost: 'https://auris.local:48732',
      jniSymbolsPreserved: true,
      attachedDevicesCount: attachedDevices.length,
      runtimeVerified: false,
      runtimeNote:
        attachedDevices.length === 0
          ? 'UNVERIFIED on device/emulator (no Android device or emulator attached; compile, manifest, dex, and signature verified only).'
          : `Devices detected (${attachedDevices.join('; ')}); run manual install & LAN pairing verification.`,
    },
  },
  {
    name: 'AURIS-Bridge.zip',
    path: 'releases/AURIS-2.0-Signature/AURIS-Bridge.zip',
    platform: 'Chrome MV3',
    arch: 'platform-independent',
    extensionId: bridgeMeta.extensionId,
    bytes: statSync(releaseBridgeZip).size,
    sha256: bridgeZipSha,
    verified: {
      builtWith: 'wxt zip + scripts/bundle-bridge.mjs',
      manifestRoot: true,
      permissions: extManifest.permissions,
      csp: csp,
      matchesEmbeddedMacResource: true,
    },
  },
  {
    name: 'AURIS-Bridge/',
    path: 'releases/AURIS-2.0-Signature/AURIS-Bridge/',
    platform: 'Chrome MV3 (unpacked)',
    arch: 'platform-independent',
    extensionId: bridgeMeta.extensionId,
    files: bridgeMeta.files,
    verified: {
      manifestRoot: existsSync(path.join(releaseBridgeDir, 'manifest.json')),
      unpackedChromiumLoad: extensionLoadVerified,
    },
  },
];

const releaseManifest = {
  product: 'AURIS',
  version,
  commit,
  dirty,
  buildDate,
  host: {
    platform: process.platform,
    arch: process.arch,
    macos: runCapture('sw_vers', ['-productVersion']),
  },
  status: {
    softwareDevelopment: 'AUTHORISED BY PROJECT OWNER (D-013)',
    competitionEligibility: 'PENDING ORGANISER CLARIFICATION',
    universalOrStoreReady: false,
  },
  modelPolicy: {
    modelName: 'auris-qwen',
    redistributed: false,
    note: 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf is kept installed separately via Ollama on loopback; never bundled in DMG/APK/ZIP.',
  },
  tools,
  sidecar: {
    path: 'apps/auris-app/src-tauri/binaries/auris-hub-aarch64-apple-darwin',
    arch: 'arm64',
    sha256: sidecarSha,
  },
  androidSigningSummary: apksignerInfo.split('\n').slice(0, 6),
  artifacts,
};

writeFileSync(
  path.join(releasesDir, 'release-manifest.json'),
  JSON.stringify(releaseManifest, null, 2) + '\n',
);

const checksumFiles = [
  'AURIS-2.0-macOS.dmg',
  'AURIS-2.0-Android.apk',
  'AURIS-Bridge.zip',
  'release-manifest.json',
];
const sums = checksumFiles.map((f) => `${sha256File(path.join(releasesDir, f))}  ${f}`).join('\n') + '\n';
writeFileSync(path.join(releasesDir, 'CHECKSUMS.sha256'), sums);
run('shasum', ['-a', '256', '-c', 'CHECKSUMS.sha256'], { cwd: releasesDir });

// Final summary
console.log('\n=== AURIS Release Build Complete ===');
for (const a of artifacts) {
  console.log(`- ${a.path}: ${a.bytes ?? `${a.files} files`} ${a.sha256 ? `sha256=${a.sha256}` : ''}`);
}
