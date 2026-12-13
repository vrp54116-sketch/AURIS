import { useEffect, useState } from 'react';
import { GlassActionButton } from '@auris/ui';
import {
  isPhoneRuntime,
  phoneFetch,
  saveDeviceToken,
  savePhoneConfig,
  parsePairPayload,
  type PhoneConfig,
} from './phone';
import { setPhoneConfig } from './hub';

/**
 * Phone pairing (Android, Stage 11): paste/scan the Mac pairing payload,
 * verify the fingerprint matches the Mac screen, sign in, claim, then
 * wait for the Mac to confirm the named account. The device token is
 * stored only in the Keystore vault (see phone.ts).
 */
export function PhonePanel({ onPaired }: { onPaired?: () => void }) {
  const [payload, setPayload] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'parent'>('student');
  const [verified, setVerified] = useState(false);
  const [cfg, setCfg] = useState<PhoneConfig | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [stage, setStage] = useState<'idle' | 'claimed' | 'waiting-mac' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!isPhoneRuntime()) return;
    // ACTION_SEND shared text (explicit user selection only): if the
    // user shared a pairing payload or draft text, offer it here.
    let cancelled = false;
    (async () => {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const shared = await invoke<string | null>('phone_shared_text').catch(() => null);
        if (!cancelled && shared) {
          if (shared.startsWith('AURIS-PAIR:')) setPayload(shared);
          else setPayload((p) => p || shared);
        }
      } catch {
        /* no shared text */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function verifyAndClaim() {
    setError(null);
    setStale(false);
    const parsed = parsePairPayload(payload.trim());
    if (!parsed) {
      setError(
        'Paste the full pairing text from the Mac (starting AURIS-PAIR:v1 …). Or type the Mac address, pin and code below.',
      );
      return;
    }
    if (!verified) {
      setError('Compare the fingerprint with your Mac first.');
      return;
    }
    const candidate: PhoneConfig = parsed.cfg;
    // Fingerprint sanity: must look like SHA-256 hex (colon-grouped ok).
    const pinHex = candidate.pin.replace(/[:\s]/g, '');
    if (!/^[0-9A-Fa-f]{64}$/.test(pinHex)) {
      setError('The Mac fingerprint looks wrong. Copy it again from the Mac; do not edit it.');
      return;
    }
    // First contact: the native bridge verifies the pin before any
    // credentials are sent; a mismatch throws before the claim call.
    try {
      await phoneFetch(candidate, 'lan/pair/claim', 'POST',
        { username: username.trim(), password, role },
        { pairing: parsed.challenge });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Pairing failed.');
      setStale(true);
      return;
    }
    setCfg({ ...candidate, pin: candidate.pin });
    setChallenge(parsed.challenge);
    setStage('claimed');
    setStage('waiting-mac');
    setPassword('');
    return pollForToken(candidate, parsed.challenge);
  }

  async function pollForToken(c: PhoneConfig, ch: string) {
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        const st = await phoneFetch<{ state: string; token?: string }>(
          c,
          'lan/pair/status',
          'GET',
          undefined,
          { pairing: ch },
        );
        if (st.state === 'confirmed' && st.token) {
          await savePhoneConfig(c);
          await saveDeviceToken(st.token);
          setPhoneConfig(c);
          setStage('done');
          onPaired?.();
          return true;
        }
        if (st.state === 'expired') {
          setError('Pairing code expired. Start again on the Mac — codes last 5 minutes.');
          setStage('idle');
          return;
        }
      } catch {
        // Mac may be briefly unreachable; keep polling until timeout.
      }
    }
    setError(
      'Still waiting for the Mac to confirm. Leave this screen open, or start again. If nobody confirms, nothing was paired.',
    );
    setStage('idle');
  }

  if (!isPhoneRuntime()) {
    return (
      <article>
        <h2>Phone on the same network</h2>
        <p>
          Install the Android app, keep this Mac running with the phone
          connection on (below), then pair from the phone. There is no
          remote/internet access — the Mac must be on and on the same
          network.
        </p>
      </article>
    );
  }

  return (
    <article>
      <h2>Pair this phone with your Mac</h2>
      <ol>
        <li>
          On the Mac: open AURIS → Connections → Phone, turn the phone
          connection on, and prepare a pairing code.
        </li>
        <li>Copy the pairing text/QR payload shown there and paste it below.</li>
        <li>
          The fingerprint in that payload must match the Mac screen exactly.
          This phone verifies it before sending anything; if it does not
          match, pairing is refused.
        </li>
        <li>Sign in with your student/parent account, then confirm the named account on the Mac.</li>
      </ol>
      <div className="field">
        <label htmlFor="auris-pair-payload">Pairing text from the Mac</label>
        <textarea
          id="auris-pair-payload"
          rows={3}
          value={payload}
          onChange={(e) => { setVerified(false); setPayload(e.target.value); }}
          placeholder="AURIS-PAIR:v1 host=auris.local port=48732 pin=… challenge=…"
          aria-label="Pairing text"
        />
      </div>
      {parsePairPayload(payload.trim()) && (
        <label className="agreement">
          <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />
          <span>
            I compared this fingerprint with my Mac and it matches{' '}
            <code className="auris-mono">{parsePairPayload(payload.trim())?.cfg.pin}</code>
          </span>
        </label>
      )}
      <div className="field">
        <label htmlFor="auris-phone-user">Username</label>
        <input id="auris-phone-user" className="auris-text-input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
      </div>
      <div className="field">
        <label htmlFor="auris-phone-pass">Password</label>
        <input
          id="auris-phone-pass"
          className="auris-text-input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
      </div>
      <div className="field">
        <label htmlFor="auris-phone-role">Account type</label>
        <select id="auris-phone-role" className="auris-select" value={role} onChange={(e) => setRole(e.target.value as 'student' | 'parent')} aria-label="Account type">
          <option value="student">Student</option>
          <option value="parent">Parent</option>
        </select>
      </div>
      {cfg && (
        <p>
          Mac: <code>{cfg.host}:{cfg.port}</code> · Pin{' '}
          <code className="auris-mono">{cfg.pin}</code>
          {challenge && <> · code accepted</>}
        </p>
      )}
      {stage === 'waiting-mac' && (
        <p aria-live="polite">
          Claimed. Waiting for the Mac to confirm <strong>{username}</strong>… keep
          the Mac awake and on the same network.
        </p>
      )}
      {stage === 'done' && (
        <p aria-live="polite">Paired. You can sign in now. If the Mac goes to sleep or leaves the network, this phone will show offline/stale — your drafts stay on this screen.</p>
      )}
      {error && (
        <p role="alert" className="auris-alert">
          {error}
          {stale && ' If the fingerprint changed, re-pair from the Mac; never ignore a mismatch.'}
        </p>
      )}
      <GlassActionButton
        size="lg"
        material="tinted"
        className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
        pendingLabel="Pairing…"
        successLabel="Paired"
        errorLabel="Try again"
        onAction={async () => {
          if (!(await verifyAndClaim())) throw new Error('waiting');
        }}
      >
        Verify fingerprint &amp; pair
      </GlassActionButton>
      <p>
        Only text you type here or explicitly share to AURIS is checked. No
        notifications, messages, or other apps are read.
      </p>
    </article>
  );
}
