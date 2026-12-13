import { isPhoneRuntime } from './phone';
import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import {
  GlassActionButton,
  GlassButton,
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassSlideToConfirm,
} from '@auris/ui';

type HubStatus = {
  keepRunning: boolean;
  running: boolean;
  pid: number | null;
  port: number;
  health: string | null;
  sidecarPath: string | null;
  lanEnabled: boolean;
  lanAddr: string | null;
  ollamaVersion: string | null;
  ollamaState: string;
  modelStatus: string;
  startedAtEpochMs: number | null;
  lastError: string | null;
};

type OllamaProbe = {
  found: boolean;
  binaryPath: string | null;
  version: string | null;
  running: boolean;
  state: string;
  detail: string;
};

type LoginItem = {
  enabled: boolean;
  path: string | null;
  detail: string;
};

type LanStatus = {
  enabled: boolean;
  host: string;
  port: number;
  fingerprint: string | null;
  addresses: string[];
  note: string;
};

type PairStart = {
  challenge: string;
  fingerprint: string;
  host: string;
  port: number;
  expiresInSeconds: number;
  qrPayload: string;
};

type PairPending = {
  pending: {
    username: string | null;
    role: string | null;
    expires: string | null;
    confirmed: boolean;
  } | null;
};

type LanDevice = {
  id: string;
  kind: string;
  label: string;
  created_at: string;
  revoked_at: string | null;
  expires: string | null;
  username: string;
};

function humanState(s: string): string {
  return s.replace(/_/g, ' ');
}

export function HubPanel() {
  const [status, setStatus] = useState<HubStatus | null>(null);
  const [probe, setProbe] = useState<OllamaProbe | null>(null);
  const [loginItem, setLoginItem] = useState<LoginItem | null>(null);
  const [lan, setLan] = useState<LanStatus | null>(null);
  const [lanAddr, setLanAddr] = useState('');
  const [pair, setPair] = useState<PairStart | null>(null);
  const [pending, setPending] = useState<PairPending | null>(null);
  const [devices, setDevices] = useState<LanDevice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmLogin, setConfirmLogin] = useState(false);
  const pairPoll = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    if (!isTauri() || isPhoneRuntime()) return;
    try {
      const [s, p, l] = await Promise.all([
        invoke<HubStatus>('hub_get_status'),
        invoke<OllamaProbe>('hub_probe_ollama'),
        invoke<LoginItem>('hub_get_login_item'),
      ]);
      setStatus(s);
      setProbe(p);
      setLoginItem(l);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const refreshLan = useCallback(async () => {
    if (!isTauri() || isPhoneRuntime()) return;
    try {
      const [st, dev, pen] = await Promise.all([
        invoke<LanStatus>('hub_lan_status'),
        invoke<LanDevice[]>('hub_lan_devices'),
        invoke<PairPending>('hub_lan_pair_pending'),
      ]);
      setLan(st);
      setDevices(dev);
      setPending(pen);
      if (!lanAddr && st.addresses[0]) setLanAddr(st.addresses[0]);
    } catch {
      // LAN panel needs a signed-in session; stay quiet until then.
    }
  }, []);

  useEffect(() => {
    void refresh();
    void refreshLan();
    const t = window.setInterval(() => void refresh(), 5000);
    return () => {
      window.clearInterval(t);
      if (pairPoll.current) window.clearInterval(pairPoll.current);
    };
  }, [refresh, refreshLan]);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
      await refreshLan();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function startPairing() {
    await act(async () => {
      const started = await invoke<PairStart>('hub_lan_pair_start');
      setPair(started);
      if (pairPoll.current) window.clearInterval(pairPoll.current);
      pairPoll.current = window.setInterval(async () => {
        try {
          setPending(await invoke<PairPending>('hub_lan_pair_pending'));
        } catch {
          /* keep polling quietly */
        }
      }, 2500);
    });
  }

  if (isPhoneRuntime()) return null;
  if (!isTauri()) {
    return (
      <article>
        <h2>Hub lives in the Mac app</h2>
        <p>
          The background Hub, Ollama control and phone pairing are managed by the
          packaged AURIS.app. In this browser preview, connect to a running Hub
          on 127.0.0.1:48731 as usual.
        </p>
      </article>
    );
  }

  const running = status?.running ?? false;

  return (
    <>
      <article aria-live="polite">
        <h2>Mac Hub</h2>
        <dl className="auris-support-list">
          <div>
            <dt>Status</dt>
            <dd>{running ? 'Running' : status?.pid ? 'Not ready' : 'Unavailable'}{status?.pid ? ` (process ${status.pid})` : ''}</dd>
          </div>
          <div>
            <dt>Database</dt>
            <dd>{status?.health === 'ready' ? 'Ready' : 'Not verified'}</dd>
          </div>
          <div>
            <dt>Loopback</dt>
            <dd>127.0.0.1:{status?.port ?? 48731}</dd>
          </div>
          <div>
            <dt>Bundled backend</dt>
            <dd className="auris-mono">{status?.sidecarPath ? 'Found' : 'Not detected — check the app installation.'}</dd>
          </div>
          <div>
            <dt>Ollama</dt>
            <dd>
              {probe?.found
                ? `${humanState(probe.state)}${probe.version ? ` · ${probe.version}` : ''}`
                : 'Not installed (AURIS never downloads it)'}
            </dd>
          </div>
          <div>
            <dt>Model auris-qwen</dt>
            <dd>{status ? humanState(status.modelStatus) : '…'}</dd>
          </div>
          <div>
            <dt>Phone connection (opted-in LAN)</dt>
            <dd>
              {lan?.enabled
                ? `On — ${lan.host}:${lan.port} (same network only)`
                : 'Off'}
            </dd>
          </div>
          {lan?.fingerprint && (
            <div>
              <dt>Phone pin fingerprint</dt>
              <dd className="auris-mono">{lan.fingerprint}</dd>
            </div>
          )}
        </dl>
        {status?.lastError && <p role="alert">{status.lastError}</p>}
        {probe?.detail && <p>{probe.detail}</p>}
        {error && (
          <p role="alert" className="auris-alert">
            {error}
          </p>
        )}
      </article>

      <article>
        <h2>Controls</h2>
        <div className="actions">
          <label>
            <input type="checkbox" checked={status?.keepRunning ?? false} disabled={busy || !status}
              onChange={event => {
                const enabled = event.currentTarget.checked;
                void act(() => invoke('hub_keep_running', { enabled }));
              }} />
            Keep Hub and authorized connections running after closing the window. Quit from the menu bar to stop.
          </label>
          {status?.pid && <button type="button" disabled={busy}
            onClick={() => void act(() => invoke('hub_restart'))}>Restart Hub</button>}
          {!status?.pid ? (
            <GlassActionButton
              size="lg"
              material="tinted"
              className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              pendingLabel="Starting…"
              successLabel="Hub running"
              errorLabel="Try again"
              onAction={async () => {
                await invoke('hub_start');
                await refresh();
              }}
            >
              Start Hub
            </GlassActionButton>
          ) : (
            <GlassActionButton
              size="lg"
              material="tinted"
              className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              pendingLabel="Stopping…"
              successLabel="Hub stopped"
              errorLabel="Try again"
              onAction={async () => {
                await invoke('hub_stop');
                await refresh();
              }}
            >
              Stop Hub
            </GlassActionButton>
          )}
          {probe?.found && !probe.running && (
            <GlassButton
              size="lg"
              disabled={busy}
              onClick={() => void act(() => invoke('hub_start_ollama'))}
            >
              Start Ollama
            </GlassButton>
          )}
          <GlassButton
            size="lg"
            disabled={busy}
            onClick={() => void act(() => refresh())}
          >
            Refresh status
          </GlassButton>
        </div>
        <p>
          AURIS starts Ollama only if you installed it yourself, and warms up{' '}
          <code>auris-qwen</code> from your local model files. Nothing is
          downloaded or installed silently.
        </p>
      </article>

      <article>
        <h2>Start at login</h2>
        <p>{loginItem?.detail ?? '…'}</p>
        {loginItem?.enabled ? (
          <div className="auris-story-slide">
            <GlassSlideToConfirm
              size="md"
              pendingLabel="Removing…"
              successLabel="Removed"
              errorLabel="Try again"
              onConfirm={async () => {
                await act(async () => {
                  setLoginItem(await invoke<LoginItem>('hub_set_login_item', { enabled: false }));
                });
              }}
            >
              Remove start-at-login
            </GlassSlideToConfirm>
          </div>
        ) : (
          <>
            <button type="button" className="secondary" disabled={busy} onClick={() => setConfirmLogin(true)}>
              Start AURIS Hub at login…
            </button>
            <GlassDialog open={confirmLogin} onOpenChange={setConfirmLogin}>
              <GlassDialogContent>
                <GlassDialogTitle>Start at login?</GlassDialogTitle>
                <GlassDialogDescription>
                  This adds a per-user launch item (~/Library/LaunchAgents) for
                  YOUR account only, so the Hub starts when you sign in. No
                  administrator rights, nothing hidden. You can remove it here
                  any time.
                </GlassDialogDescription>
                <GlassDialogFooter>
                  <GlassDialogClose>Not now</GlassDialogClose>
                  <GlassDialogClose
                    variant="solid"
                    onClick={() => {
                      setConfirmLogin(false);
                      void act(async () => {
                        setLoginItem(await invoke<LoginItem>('hub_set_login_item', { enabled: true }));
                      });
                    }}
                  >
                    Start at login
                  </GlassDialogClose>
                </GlassDialogFooter>
              </GlassDialogContent>
            </GlassDialog>
          </>
        )}
      </article>

      <article>
        <h2>Phone (same network only)</h2>
        <p>
          The Mac must stay running and the phone on the same trusted network.
          There is no remote/internet access. Ollama itself never leaves this
          Mac.
        </p>
        <div className="field">
          <label htmlFor="auris-lan-addr">This Mac’s LAN address</label>
          <select
            id="auris-lan-addr"
            className="auris-select"
            value={lanAddr}
            onChange={(e) => setLanAddr(e.target.value)}
            aria-label="LAN address"
          >
            {(lan?.addresses ?? []).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
            {!lan?.addresses?.length && <option value="">No private address found</option>}
          </select>
        </div>
        {lan?.enabled ? (
          <div className="auris-story-slide">
            <GlassSlideToConfirm
              size="md"
              pendingLabel="Turning off…"
              successLabel="Off"
              errorLabel="Try again"
              fillClassName="bg-[#b4234a] text-white"
              onConfirm={async () => {
                await act(async () => {
                  await invoke('hub_set_lan_enabled', { enabled: false });
                });
              }}
            >
              Slide to turn phone off
            </GlassSlideToConfirm>
          </div>
        ) : (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                await invoke('hub_set_lan_enabled', { enabled: true, addr: lanAddr || undefined });
              })
            }
          >
            Turn phone connection on
          </button>
        )}

        {lan?.enabled && (
          <>
            <h3>Pair a phone</h3>
            <p>
              Show this code/QR on the phone you are pairing, verify the pin
              fingerprint matches above, wait for the named account here, then
              confirm. Codes expire in {pair?.expiresInSeconds ?? 300} seconds and
              work once.
            </p>
            <div className="actions">
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() => void startPairing()}
              >
                Prepare pairing code
              </button>
            </div>
            {pair && (
              <div aria-live="polite" className="auris-status-box">
                <p>
                  <strong>Pairing code:</strong>{' '}
                  <code className="auris-mono">{pair.challenge}</code>
                </p>
                <p>
                  <strong>QR payload:</strong>{' '}
                  <code className="auris-mono">{pair.qrPayload}</code>
                </p>
                <p>
                  <strong>Pin fingerprint:</strong>{' '}
                  <code className="auris-mono">{pair.fingerprint}</code>
                </p>
                <p>
                  Phone: connect to <code>{pair.host}:{pair.port}</code>, enter the
                  code above, then sign in with the student/parent account. The
                  phone must show the same fingerprint before it sends anything.
                </p>
              </div>
            )}
            {pending?.pending && (
              <p aria-live="polite">
                {pending.pending.username
                  ? `Phone waiting: ${pending.pending.username} (${pending.pending.role}). `
                  : 'Waiting for a phone to enter the code… '}
                {pending.pending.confirmed
                  ? 'Confirmed — the phone can finish pairing.'
                  : pending.pending.username
                    ? 'Confirm only if this is your phone and account.'
                    : ''}
              </p>
            )}
            {pending?.pending?.username && !pending.pending.confirmed && (
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() =>
                  void act(async () => {
                    await invoke('hub_lan_pair_confirm');
                    if (pairPoll.current) window.clearInterval(pairPoll.current);
                    setPair(null);
                  })
                }
              >
                Confirm {pending.pending.username}
              </button>
            )}
          </>
        )}

        <h3>Paired phones</h3>
        {devices.length === 0 ? (
          <p>No phones paired yet.</p>
        ) : (
          <ul className="auris-history-list">
            {devices.map((d) => (
              <li key={d.id}>
                <span>
                  {d.username} ({d.kind}) · paired {d.created_at.slice(0, 10)}
                  {d.revoked_at ? ' · revoked' : ''}
                </span>
                {!d.revoked_at && (
                  <div className="auris-story-slide">
                    <GlassSlideToConfirm
                      size="md"
                      pendingLabel="Revoking…"
                      successLabel="Revoked"
                      errorLabel="Try again"
                      fillClassName="bg-[#b4234a] text-white"
                      onConfirm={async () => {
                        await act(async () => {
                          await invoke('hub_lan_revoke_device', { deviceId: d.id });
                        });
                      }}
                    >
                      Revoke phone
                    </GlassSlideToConfirm>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </article>
    </>
  );
}

export function LoginHub() {
  const [state, setState] = useState<HubStatus>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (!isTauri() || isPhoneRuntime()) return;
    const refresh = () => void invoke<HubStatus>('hub_get_status').then(setState).catch(() => setError('Cannot check native Hub.'));
    refresh();
    const timer = window.setInterval(refresh, 2500);
    return () => window.clearInterval(timer);
  }, []);
  if (!isTauri() || isPhoneRuntime()) return null;
  return <aside aria-live="polite">
    {state?.running ? `Hub online · Database ready · Ollama ${humanState(state.ollamaState)} · Model ${humanState(state.modelStatus)}`
      : error || state?.lastError || 'Checking Mac Hub…'}
    {state && !state.running && <button type="button" onClick={() => {
      setError('');
      void invoke<HubStatus>('hub_restart').then(setState).catch(e => setError(String(e)));
    }}>Restart Hub</button>}
  </aside>;
}
