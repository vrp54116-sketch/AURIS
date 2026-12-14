import { invoke, isTauri } from '@tauri-apps/api/core';
import type {
  BridgeArchiveManifest,
  BridgeDevice,
  BridgeEnvironment,
  BridgeHistoryResponse,
  BridgeInvitation,
  ChromeDetection,
} from '@auris/contracts';
import {
  AurisSwitch,
  ConnectArcs,
  GlassActionButton,
  GlassButton,
  GlassCard,
  GlassSlideToConfirm,
  toast,
} from '@auris/ui';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CheckmarkCircle02Icon,
  Copy01Icon,
  Download01Icon,
  FolderOpenIcon,
  Link01Icon,
  Shield01Icon,
} from '@hugeicons/core-free-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  extractExtensionArchiveToDirectory,
  sha256Hex,
  validateExtensionArchive,
  type DirectoryHandleLike,
} from './bridgeZip';
import { request } from './hub';

type SaveZipResult = {
  savedPath: string;
  folderPath: string;
  version: string;
  sha256: string;
  bytes: number;
};

type ExtractZipResult = {
  extractedDir: string;
  manifestPath: string;
  version: string;
  sha256: string;
  fileCount: number;
};

type OpenChromeResult = {
  opened: boolean;
  url: string;
  reason: string;
};

type DeviceStatusInfo = {
  label: string;
  tone: 'neutral' | 'pending' | 'paired' | 'active' | 'paused' | 'unknown' | 'error';
  detail: string;
};

function describeDevice(d: BridgeDevice): DeviceStatusInfo {
  if (d.state === 'pending') {
    return {
      label: 'Waiting for approval',
      tone: 'pending',
      detail: d.match
        ? `Confirm only if the extension popup shows ${d.match}.`
        : 'Waiting for the extension to submit your 20-character code.',
    };
  }
  if (d.state === 'incompatible') {
    return {
      label: 'Incompatible version',
      tone: 'error',
      detail: `Installed bridge v${d.version ?? 'unknown'} is incompatible with AURIS v${d.expected_version}. Download and reload the latest AURIS-Bridge.zip.`,
    };
  }
  if (d.state === 'unknown') {
    if (!d.seen) {
      return {
        label: 'Paired',
        tone: 'paired',
        detail: 'Paired · waiting for a current heartbeat from Chrome.',
      };
    }
    return {
      label: 'Last seen / unknown',
      tone: 'unknown',
      detail: `Last seen ${new Date(d.seen).toLocaleString()} · Connection unknown (Chrome closed or extension paused/asleep).`,
    };
  }
  if (d.state === 'paused') {
    return {
      label: 'Paused',
      tone: 'paused',
      detail: d.seen
        ? `Paused · Last seen ${new Date(d.seen).toLocaleString()}. No page checks run while paused.`
        : 'Paused · No page checks run while paused.',
    };
  }
  return {
    label: d.granted_lab && d.desired_lab && !d.desired_paused ? 'Active' : 'Connected',
    tone: 'active',
    detail: d.seen
      ? `Chrome connected · Last seen ${new Date(d.seen).toLocaleString()}.`
      : 'Chrome connected.',
  };
}

function formatCountdown(expiresIso: string | undefined, nowMs: number): { expired: boolean; text: string } {
  if (!expiresIso) return { expired: false, text: 'two minutes' };
  const diff = Math.floor((Date.parse(expiresIso) - nowMs) / 1000);
  if (Number.isNaN(diff)) return { expired: false, text: 'two minutes' };
  if (diff <= 0) return { expired: true, text: '0:00' };
  const mins = Math.floor(diff / 60);
  const secs = String(diff % 60).padStart(2, '0');
  return { expired: false, text: `${mins}:${secs}` };
}

export function ChromePanel({
  signedIn,
  onboarding = false,
  onContinueWithout,
}: {
  signedIn: boolean;
  onboarding?: boolean;
  onContinueWithout?: () => void;
}) {
  const native = isTauri();
  const [setupExpanded, setSetupExpanded] = useState(!onboarding);
  const [devices, setDevices] = useState<BridgeDevice[]>();
  const [environment, setEnvironment] = useState<BridgeEnvironment>();
  const [historyData, setHistoryData] = useState<BridgeHistoryResponse>();
  const [nativeChrome, setNativeChrome] = useState<ChromeDetection>();
  const [manualChromeChoice, setManualChromeChoice] = useState<'confirmed' | 'missing' | null>(null);

  const [archiveManifest, setArchiveManifest] = useState<BridgeArchiveManifest>();
  const [archiveError, setArchiveError] = useState('');
  const [zipBusy, setZipBusy] = useState(false);
  const [savedZip, setSavedZip] = useState<SaveZipResult>();
  const [extractedInfo, setExtractedInfo] = useState<ExtractZipResult>();
  const [extractBusy, setExtractBusy] = useState(false);
  const [extractNotice, setExtractNotice] = useState('');
  const [chromeUrlNotice, setChromeUrlNotice] = useState('');

  const [invite, setInvite] = useState<BridgeInvitation>();
  const [inviteExpired, setInviteExpired] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);

  const inspectArchive = useCallback(async (): Promise<{
    manifest: BridgeArchiveManifest;
    bytes?: Uint8Array;
  }> => {
    if (native) {
      const manifest = await invoke<BridgeArchiveManifest>('inspect_extension_archive');
      return { manifest };
    }
    const metaRes = await fetch('/AURIS-Bridge.manifest.json', { cache: 'no-store' });
    if (!metaRes.ok) {
      throw new Error(
        'Extension archive metadata (/AURIS-Bridge.manifest.json) is missing. Run `pnpm bridge:zip` locally.',
      );
    }
    const manifest = (await metaRes.json()) as BridgeArchiveManifest;
    const zipRes = await fetch('/AURIS-Bridge.zip', { cache: 'no-store' });
    if (!zipRes.ok) {
      throw new Error(
        'AURIS-Bridge.zip is missing from local assets. Run `pnpm bridge:zip` locally.',
      );
    }
    const bytes = new Uint8Array(await zipRes.arrayBuffer());
    await validateExtensionArchive(bytes, manifest);
    return { manifest, bytes };
  }, [native]);

  const refreshArchiveStatus = useCallback(async () => {
    try {
      const { manifest } = await inspectArchive();
      setArchiveManifest(manifest);
      setArchiveError('');
    } catch (e) {
      setArchiveManifest(undefined);
      setArchiveError(e instanceof Error ? e.message : 'Extension ZIP validation failed.');
    }
  }, [inspectArchive]);

  const refresh = useCallback(async () => {
    const current = ++revision.current;
    if (native) {
      void invoke<ChromeDetection>('detect_desktop_chrome')
        .then((res) => {
          if (current === revision.current) setNativeChrome(res);
        })
        .catch(() => undefined);
    }
    if (!signedIn) {
      setDevices(undefined);
      setEnvironment(undefined);
      setHistoryData(undefined);
      return;
    }
    try {
      const [rows, env, hist] = await Promise.all([
        request<BridgeDevice[]>('bridge', 'GET', undefined, AbortSignal.timeout(3500)),
        request<BridgeEnvironment>('bridge/environment', 'GET', undefined, AbortSignal.timeout(3500)).catch(
          () => undefined,
        ),
        request<BridgeHistoryResponse>('bridge/history', 'GET', undefined, AbortSignal.timeout(3500)).catch(
          () => undefined,
        ),
      ]);
      if (current !== revision.current) return;
      setDevices(rows);
      if (rows.length > 0) setSetupExpanded(true);
      if (env) setEnvironment(env);
      if (hist) setHistoryData(hist);
      setInvite((old) => {
        if (!old) return undefined;
        const stillPending = rows.some((d) => d.id === old.id && !d.match && d.state === 'pending');
        if (!stillPending && old.expires && Date.parse(old.expires) <= Date.now()) {
          setInviteExpired(true);
        }
        return stillPending ? old : undefined;
      });
    } catch {
      if (current === revision.current) {
        setDevices(undefined);
        setInvite(undefined);
      }
    }
  }, [native, signedIn]);

  useEffect(() => {
    void refreshArchiveStatus();
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    window.addEventListener('focus', refresh);
    return () => {
      revision.current++;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh, refreshArchiveStatus]);

  useEffect(() => {
    if (!invite?.expires) return;
    const tick = setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (Date.parse(invite.expires!) <= t) {
        setInvite(undefined);
        setInviteExpired(true);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [invite]);

  async function handleDownloadZip() {
    if (zipBusy) return;
    setZipBusy(true);
    setArchiveError('');
    try {
      if (native) {
        const res = await invoke<SaveZipResult>('save_extension_zip', { targetDir: null });
        setSavedZip(res);
        await refreshArchiveStatus();
        toast.success('AURIS-Bridge.zip saved', { description: res.savedPath });
        return;
      }
      const { manifest, bytes } = await inspectArchive();
      if (!bytes) throw new Error('Archive bytes unavailable.');
      const actualSha = await sha256Hex(bytes);
      if (actualSha !== manifest.sha256) {
        throw new Error('Archive checksum failed verification.');
      }
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'AURIS-Bridge.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      setArchiveManifest(manifest);
      setSavedZip({
        savedPath: 'AURIS-Bridge.zip (saved by browser)',
        folderPath: 'Browser Downloads folder',
        version: manifest.version,
        sha256: manifest.sha256,
        bytes: bytes.length,
      });
      toast.success('Verified AURIS-Bridge.zip saved');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not validate or save AURIS-Bridge.zip.';
      setArchiveManifest(undefined);
      setSavedZip(undefined);
      setArchiveError(msg);
      toast.error(msg);
    } finally {
      setZipBusy(false);
    }
  }

  async function handleExtractZip() {
    setExtractBusy(true);
    setExtractNotice('');
    try {
      if (native) {
        const res = await invoke<ExtractZipResult>('extract_extension_zip', { targetDir: null });
        setExtractedInfo(res);
        setExtractNotice(
          `Extracted ${res.fileCount} verified files into ${res.extractedDir}. Select this folder in Chrome Load unpacked.`,
        );
        toast.success('Extracted AURIS Bridge safely');
        return;
      }
      const picker = (
        window as Window & { showDirectoryPicker?: (opts?: { mode?: string }) => Promise<DirectoryHandleLike> }
      ).showDirectoryPicker;
      if (!picker) {
        setExtractNotice(
          'Your browser tab does not support directory selection. Unzip AURIS-Bridge.zip in Finder so manifest.json is directly inside the folder you select.',
        );
        return;
      }
      const { manifest, bytes } = await inspectArchive();
      if (!bytes) throw new Error('Archive bytes unavailable.');
      const dirHandle = await picker({ mode: 'readwrite' });
      const out = await extractExtensionArchiveToDirectory(bytes, manifest, dirHandle);
      setExtractedInfo({
        extractedDir: `${dirHandle.name}/${out.folderName}`,
        manifestPath: `${dirHandle.name}/${out.folderName}/manifest.json`,
        version: manifest.version,
        sha256: manifest.sha256,
        fileCount: out.fileCount,
      });
      setExtractNotice(
        `Safely extracted ${out.fileCount} files into ${dirHandle.name}/${out.folderName}. Select ${out.folderName} in Chrome Load unpacked.`,
      );
      toast.success('Extracted AURIS Bridge safely');
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') {
        setExtractNotice('Folder selection cancelled.');
      } else {
        setExtractNotice(e instanceof Error ? e.message : 'Extraction failed.');
      }
    } finally {
      setExtractBusy(false);
    }
  }

  async function handleReveal(path: string) {
    if (!native) {
      toast.info(`Open your Downloads folder to locate ${path}`);
      return;
    }
    try {
      await invoke('reveal_in_finder', { path });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not open Finder.');
    }
  }

  async function handleOpenChromeExtensions() {
    const targetUrl = 'chrome://extensions';
    let message = '';
    if (native) {
      const res = await invoke<OpenChromeResult>('open_chrome_extensions');
      message = res.reason;
    } else {
      message =
        'Browser security prevents web pages from opening chrome://extensions directly. Copy chrome://extensions below and paste it into desktop Chrome’s address bar.';
    }
    try {
      await navigator.clipboard.writeText(targetUrl);
      setChromeUrlNotice(`Copied chrome://extensions to clipboard. ${message}`);
      toast.success('Copied chrome://extensions');
    } catch {
      setChromeUrlNotice(message);
    }
  }

  async function handleManualChromeSelect() {
    if (native) {
      try {
        const picked = await invoke<ChromeDetection>('select_chrome_app_manually');
        setNativeChrome(picked);
        setManualChromeChoice('confirmed');
        toast.success('Verified Google Chrome bundle');
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Chrome bundle was not selected.');
      }
      return;
    }
    setManualChromeChoice('confirmed');
  }

  async function change(action: 'code' | 'confirm' | 'revoke', id?: string) {
    setBusy(true);
    setError('');
    try {
      if (action === 'code') {
        setInviteExpired(false);
        const created = await request<BridgeInvitation>('bridge/code', 'POST', {});
        setInvite(created);
        setNowMs(Date.now());
      } else {
        await request('bridge/' + action, 'POST', { id });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Bridge request failed.';
      setError(msg);
      throw new Error(msg);
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  async function updateSettings(
    deviceId: string,
    patch: { desired_paused?: boolean; desired_lab?: boolean },
  ) {
    setBusy(true);
    setError('');
    try {
      await request(`bridge/${deviceId}/settings`, 'PUT', patch);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update extension preference.');
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  const chromeInfo: ChromeDetection | undefined =
    nativeChrome?.status === 'detected' || nativeChrome?.status === 'manual'
      ? nativeChrome
      : environment?.chrome ?? nativeChrome;

  const chromeDetected = chromeInfo?.status === 'detected' || chromeInfo?.status === 'manual';
  const countdown = formatCountdown(invite?.expires, nowMs);

  return (
    <>
      {onboarding && (
        <article className="auris-onboarding-choice">
          <h2>Choose how you want to use AURIS</h2>
          <p>
            AURIS works completely on its own without Chrome or any browser extension. Connect
            desktop Google Chrome for Chat Lab or optional tests in consenting chats.
          </p>
          <div className="actions">
            <GlassButton
              size="lg"
              material="tinted"
              className="max-w-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
              onClick={() => onContinueWithout?.()}
            >
              Continue without extension
            </GlassButton>
            <GlassButton
              size="lg"
              className="max-w-full"
              icon={<HugeiconsIcon icon={Link01Icon} />}
              onClick={() => setSetupExpanded(true)}
            >
              Connect Chrome
            </GlassButton>
          </div>
        </article>
      )}

      {setupExpanded && (
        <>
          <article>
            <h2>Browser compatibility &amp; detection</h2>
            {chromeInfo ? (
              <div className="auris-status-box">
                <span className={`auris-pill auris-pill--${chromeDetected ? 'active' : 'unknown'}`}>
                  {chromeDetected
                    ? `Detected · ${chromeInfo.browser_name}${chromeInfo.version ? ` v${chromeInfo.version}` : ''}`
                    : chromeInfo.status === 'not_found'
                      ? 'Desktop Chrome not detected'
                      : 'Detection unavailable'}
                </span>
                <p>{chromeInfo.reason}</p>
                <details className="auris-tech-details">
                  <summary>How browser detection works</summary>
                  <p>
                    <small>
                      Method: {chromeInfo.method} — AURIS only checks for desktop Google Chrome and
                      never scans unrelated apps or reads your browser profiles.
                    </small>
                  </p>
                </details>
              </div>
            ) : (
              <div className="auris-status-box">
                <span className="auris-pill auris-pill--neutral">Detection unavailable</span>
                <p>
                  {signedIn
                    ? 'Checking Mac Hub for desktop Chrome…'
                    : 'Automatic OS browser detection requires the macOS app or a signed-in Mac Hub session. You can select manually below.'}
                </p>
              </div>
            )}

            {!chromeDetected && (
              <div className="actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => void handleManualChromeSelect()}
                >
                  {native ? 'Select Google Chrome.app…' : 'I have desktop Google Chrome'}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setManualChromeChoice('missing')}
                >
                  Chrome is not installed
                </button>
              </div>
            )}
            {manualChromeChoice === 'confirmed' && !chromeDetected && (
              <p role="status">
                Manual selection: desktop Google Chrome confirmed. Follow the unpacked installation
                steps below.
              </p>
            )}
            {manualChromeChoice === 'missing' && (
              <p role="status">
                Desktop Google Chrome is required for the optional extension. You can continue using
                AURIS Rewrite, Stories, Insights, and Family Space without Chrome.
              </p>
            )}

            <dl className="auris-support-list">
              <div>
                <dt>Desktop Google Chrome (macOS)</dt>
                <dd>Supported (Developer mode unpacked)</dd>
              </div>
              <div>
                <dt>Safari, Firefox, Edge, Arc, Brave</dt>
                <dd>Untested / Unavailable</dd>
              </div>
              <div>
                <dt>Mobile Chrome (Android / iOS)</dt>
                <dd>Cannot install desktop extension</dd>
              </div>
            </dl>
          </article>

          <article>
            <h2>What is shared</h2>
            <p>
              Pairing shares version, pause state, Lab access and last check-in with this Mac.
              Each enabled test site sends short outgoing drafts to the local Hub automatically.
              Chat Lab checks are manual.
            </p>
            <p>
              No chat history is saved. With recording on, Insights can include site, time,
              category and choices. Keep sensitive details out of drafts.
            </p>
          </article>

          <article>
            <h2>Install AURIS Bridge in Chrome</h2>
            {archiveManifest ? (
              <div className="auris-status-box">
                <span className="auris-pill auris-pill--paired">
                  Verified local build · v{archiveManifest.version}
                </span>
                <p>Download the extension package, unzip it, and load it in Chrome.</p>
                <details className="auris-tech-details">
                  <summary>Technical package details</summary>
                  <small className="auris-mono">
                    SHA-256: {archiveManifest.sha256.slice(0, 16)}… · {archiveManifest.files} files ·
                    manifest.json at root · commit {archiveManifest.commit.slice(0, 8)} · Extension
                    ID: njoigpbnempdikkbjkghnpmoegpffkcp
                  </small>
                </details>
              </div>
            ) : archiveError ? (
              <p role="alert">{archiveError}</p>
            ) : (
              <p role="status">Verifying local AURIS-Bridge.zip…</p>
            )}

            <div className="actions">
              <GlassButton
                size="lg"
                material="tinted"
                disabled={zipBusy}
                className="max-w-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                icon={<HugeiconsIcon icon={Download01Icon} />}
                onClick={() => void handleDownloadZip()}
              >
                {zipBusy ? 'Verifying ZIP…' : 'Download extension ZIP'}
              </GlassButton>

              <button
                type="button"
                className="secondary"
                disabled={extractBusy || !archiveManifest}
                onClick={() => void handleExtractZip()}
              >
                <HugeiconsIcon icon={FolderOpenIcon} size={18} aria-hidden />
                {extractBusy ? 'Extracting…' : 'Extract to folder…'}
              </button>

              {(savedZip || extractedInfo) && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    void handleReveal(
                      extractedInfo?.extractedDir ?? savedZip?.savedPath ?? 'AURIS-Bridge.zip',
                    )
                  }
                >
                  {native ? 'Reveal in Finder' : 'Open folder info'}
                </button>
              )}

              <button
                type="button"
                className="secondary"
                onClick={() => void handleOpenChromeExtensions()}
              >
                <HugeiconsIcon icon={Copy01Icon} size={18} aria-hidden />
                Open chrome://extensions
              </button>
            </div>

            {savedZip && (
              <p role="status">
                Saved <code>{savedZip.savedPath}</code> ({savedZip.bytes.toLocaleString()} bytes,
                SHA-256 <code>{savedZip.sha256.slice(0, 12)}…</code>).
              </p>
            )}
            {extractNotice && <p role="status">{extractNotice}</p>}
            {chromeUrlNotice && (
              <p role="status">
                <code>chrome://extensions</code> — {chromeUrlNotice}
              </p>
            )}

            <ol>
              <li>Save and unzip AURIS-Bridge.zip (or use Extract to folder above).</li>
              <li>
                In desktop Google Chrome, open <code>chrome://extensions</code> and switch on{' '}
                <strong>Developer mode</strong>.
              </li>
              <li>
                Choose <strong>Load unpacked</strong> and select the extracted folder directly
                containing <code>manifest.json</code> (not the parent folder or the .zip file).
              </li>
              <li>
                Open the <strong>AURIS Bridge</strong> icon in Chrome’s toolbar to connect.
              </li>
            </ol>
          </article>

          <article>
            <h2>Connection &amp; pairing</h2>
            {!signedIn ? (
              <p>Sign in as a student to generate a pairing code and verify heartbeat status.</p>
            ) : (
              <>
                <div className="actions">
                  <GlassActionButton
                    size="lg"
                    material="tinted"
                    className="max-w-full bg-neutral-900 text-white transition-colors duration-300 data-[state=success]:bg-[#007044] data-[state=success]:text-white dark:bg-white dark:text-neutral-900 dark:data-[state=success]:bg-[#4fd6a0] dark:data-[state=success]:text-neutral-950"
                    disabled={busy || !devices}
                    pendingLabel="Creating code…"
                    successLabel="Code ready"
                    errorLabel="Try again"
                    resetAfter={2500}
                    onAction={() => change('code')}
                  >
                    Connect extension
                  </GlassActionButton>
                </div>

                {invite && (
                  <p role="status">
                    Enter within {countdown.text} in the AURIS Bridge popup ·{' '}
                    <code data-testid="pairing-code">{invite.code}</code>
                  </p>
                )}
                {inviteExpired && !invite && (
                  <p role="alert">Pairing code expired. Select Connect extension to create a new code.</p>
                )}
                {error && <p role="alert">{error}</p>}
                {!devices && (
                  <div className="auris-status-box" role="status">
                    <span className="auris-pill auris-pill--unknown">Mac Hub offline</span>
                    <p>
                      Could not reach the local Mac Hub to check your extension status. Make sure
                      AURIS Hub is running, then try again.
                    </p>
                    <div className="actions">
                      <button type="button" className="secondary" onClick={() => void refresh()}>
                        Retry connection
                      </button>
                      <a className="secondary" href="#student/diagnostics">
                        Open Hub status
                      </a>
                    </div>
                  </div>
                )}
                {devices?.length === 0 && (
                  <div className="auris-status-box">
                    <span className="auris-pill auris-pill--neutral">Not installed / not paired</span>
                    <p>Disconnected — no Chrome extension is paired with this student account yet.</p>
                  </div>
                )}
              </>
            )}
          </article>

          {devices?.map((d) => {
            const info = describeDevice(d);
            const needsBrowserApproval = d.desired_lab && !d.granted_lab;
            return (
              <article key={d.id}>
                <div className="auris-device-head">
                  <h2>Chrome · {d.id.slice(-6)}</h2>
                  <span className={`auris-pill auris-pill--${info.tone}`}>{info.label}</span>
                </div>
                <div className="auris-pairing-row">
                  <ConnectArcs
                    state={
                      d.state === 'connected'
                        ? 'connected'
                        : d.state === 'pending'
                          ? 'pending'
                          : d.state === 'incompatible'
                            ? 'failed'
                            : 'idle'
                    }
                    className="auris-connect-inline"
                  />
                  <p>
                    {d.state === 'connected'
                      ? 'Connected and verified by heartbeat.'
                      : d.state === 'pending'
                        ? 'Waiting for the extension popup code.'
                        : d.state === 'incompatible'
                          ? 'Connection failed — update the extension.'
                          : 'Not connected right now.'}
                  </p>
                </div>
                <p>{info.detail}</p>
                {d.seen && (
                  <small>
                    Bridge v{d.version ?? '?'} (expected v{d.expected_version}) · Last seen{' '}
                    {new Date(d.seen).toLocaleString()}
                  </small>
                )}

                {d.match && (
                  <GlassCard className="w-full p-4">
                    <p>
                      Verification code: <strong>{d.match}</strong>. Confirm only if the AURIS
                      Bridge popup in Chrome shows the same eight characters.
                    </p>
                  </GlassCard>
                )}

                <div className="actions">
                  {d.match && (
                    <button
                      type="button"
                      className="primary"
                      disabled={busy}
                      onClick={() => void change('confirm', d.id)}
                    >
                      Confirm match
                    </button>
                  )}
                  {d.paired && d.state !== 'incompatible' && (
                    <AurisSwitch
                      size="lg"
                      label="Master protection"
                      description="Pausing keeps Chrome permissions for this device."
                      checked={!d.desired_paused}
                      disabled={busy}
                      onChange={(checked) => void updateSettings(d.id, { desired_paused: !checked })}
                    />
                  )}
                  {!d.paired && (
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      onClick={() => void change('revoke', d.id)}
                    >
                      Cancel pairing
                    </button>
                  )}
                </div>

                {d.paired && (
                  <div className="w-full max-w-sm">
                    <GlassSlideToConfirm
                      size="md"
                      pendingLabel="Disconnecting…"
                      successLabel="Disconnected"
                      errorLabel="Try again"
                      fillClassName="bg-[#b4234a] text-white"
                      onConfirm={() => change('revoke', d.id)}
                    >
                      Slide to disconnect
                    </GlassSlideToConfirm>
                  </div>
                )}

                {d.paired && (
                  <div className="auris-permissions-box">
                    <h3>
                      <HugeiconsIcon icon={Shield01Icon} size={18} aria-hidden /> Integrations &amp;
                      browser permissions
                    </h3>
                    <p>
                      App preferences sync pause and consent state, but Chrome permissions always
                      require your explicit click inside the extension popup.
                    </p>

                    <div className="auris-perm-row">
                      <div>
                        <strong>Chat Lab (127.0.0.1:5174/chat-lab/)</strong>
                        <p>
                          Desired in app: {d.desired_lab ? 'Enabled' : 'Off'} · Last reported browser approval:{' '}
                          <strong>
                            {d.granted_lab ? 'Granted in Chrome' : 'Not granted in browser'}
                          </strong>
                        </p>
                      </div>
                      <AurisSwitch
                        size="lg"
                        label="Desired: Chat Lab"
                        checked={d.desired_lab}
                        disabled={busy || d.state === 'incompatible'}
                        onChange={(checked) => void updateSettings(d.id, { desired_lab: checked })}
                      />
                    </div>

                    {needsBrowserApproval && (
                      <p role="status" className="auris-callout">
                        <strong>Browser approval required:</strong> The Mac app cannot grant Chrome
                        permissions directly. Open the <strong>AURIS Bridge</strong> icon in
                        Chrome’s toolbar and click <strong>Allow access</strong> to approve Chat Lab.
                      </p>
                    )}

                    <div className="auris-perm-row">
                      <div>
                        <strong>WhatsApp Web · Discord Web · Instagram Direct</strong>
                        <p>Unverified outgoing tests only. Manage each grant in AURIS Bridge.
                          Master protection pauses all checks.</p>
                      </div>
                    </div>
                    <div className="auris-perm-row">
                      <div>
                        <strong>All other websites</strong>
                        <p>
                          Desired: Unavailable · Actual browser permission: Not granted / Not
                          requested
                        </p>
                      </div>
                      <span className="auris-pill auris-pill--neutral">Unsupported</span>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          {signedIn && historyData && (
            <article>
              <h2>What guardians can see &amp; change history</h2>
              <div className="auris-status-box">
                <p>
                  {historyData.guardian_visibility.linked_count === 0
                    ? 'No family link is active. Guardians cannot see anything from your account.'
                    : historyData.guardian_visibility.sharing_count === 0 ||
                        !historyData.guardian_visibility.recording
                      ? `Linked accounts: ${historyData.guardian_visibility.linked_count}. Weekly sharing is currently off, so guardians see no activity totals.`
                      : `Linked accounts: ${historyData.guardian_visibility.linked_count}. Guardians can see only the aggregate breakdowns this student chose on each link (periods with 5+ events).`}
                </p>
                <small>
                  Never shared: {historyData.guardian_visibility.never_shared.join(' · ')}.
                  Pausing, closing Chrome, or disconnecting never triggers alerts or assumes
                  wrongdoing.
                </small>
              </div>

              {historyData.history.length === 0 ? (
                <p>No connection or consent changes recorded yet.</p>
              ) : (
                <ul className="auris-history-list">
                  {historyData.history.slice(0, 15).map((entry) => (
                    <li key={entry.id}>
                      <span>{entry.detail}</span>
                      <small>{new Date(entry.at).toLocaleString()}</small>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )}
        </>
      )}
    </>
  );
}
