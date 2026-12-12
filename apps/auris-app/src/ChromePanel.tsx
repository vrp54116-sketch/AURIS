import type { BridgeDevice, BridgeInvitation } from '@auris/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from './hub';

export function ChromePanel() {
  const [devices, setDevices] = useState<BridgeDevice[]>();
  const [invite, setInvite] = useState<BridgeInvitation>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++revision.current;
    try {
      const rows = await request<BridgeDevice[]>(
        'bridge',
        'GET',
        undefined,
        AbortSignal.timeout(3500),
      );
      if (current !== revision.current) return;
      setDevices(rows);
      setInvite((old) =>
        rows.some((d) => d.id === old?.id && !d.match && d.state === 'pending') ? old : undefined,
      );
    } catch {
      if (current === revision.current) {
        setDevices(undefined);
        setInvite(undefined);
      }
    }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 5000);
    window.addEventListener('focus', refresh);
    return () => {
      revision.current++;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  async function change(action: 'code' | 'confirm' | 'revoke', id?: string) {
    setBusy(true);
    setError('');
    try {
      if (action === 'code') setInvite(await request<BridgeInvitation>('bridge/code', 'POST', {}));
      else await request('bridge/' + action, 'POST', { id });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await refresh();
      setBusy(false);
    }
  }
  return (
    <>
      <article>
        <h2>Desktop Chrome</h2>
        <p>
          Pairing shares connection time, version and pause state with this Mac. Only Chat Lab
          supports manual checks with separate site access. Discord Web and other sites are
          unsupported.
        </p>
        <ol>
          <li>Save and extract AURIS-Bridge.zip.</li>
          <li>
            Open chrome://extensions, enable Developer mode and choose Load unpacked. Select the
            folder containing manifest.json.
          </li>
          <li>
            Connect here, then enter your code in the AURIS popup. Compare both screens before
            confirming.
          </li>
        </ol>
        <div className="actions">
          <a className="secondary" download href="/AURIS-Bridge.zip">
            Add browser extension
          </a>
          <button className="primary" disabled={busy || !devices} onClick={() => change('code')}>
            {devices?.some((d) => d.state === 'pending') ? 'Replace code' : 'Connect extension'}
          </button>
        </div>
        {invite && (
          <p>
            Enter within two minutes · <code>{invite.code}</code>
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {!devices && (
          <p role="status">Connection unknown · checking Mac Hub. Refreshes automatically.</p>
        )}
        {devices?.length === 0 && <p>Disconnected</p>}
      </article>
      {devices?.map((d) => (
        <article key={d.id}>
          <h2>Chrome · {d.id.slice(-6)}</h2>
          {d.state === 'pending' ? (
            d.match ? (
              <p>
                Confirm only if the popup shows <strong>{d.match}</strong>.
              </p>
            ) : (
              <p>Waiting for the extension</p>
            )
          ) : (
            <>
              <p>
                {d.state === 'unknown'
                  ? 'Connection unknown · waiting for a current heartbeat'
                  : d.state === 'paused'
                    ? 'Paused'
                    : 'Connected'}
              </p>
              {d.seen && (
                <p>
                  Bridge {d.version} · Last seen {new Date(d.seen).toLocaleString()}
                </p>
              )}
            </>
          )}
          <div className="actions">
            {d.match && (
              <button className="primary" disabled={busy} onClick={() => change('confirm', d.id)}>
                Confirm match
              </button>
            )}
            <button className="secondary" disabled={busy} onClick={() => change('revoke', d.id)}>
              {d.state === 'pending' ? 'Cancel pairing' : 'Disconnect'}
            </button>
          </div>
        </article>
      ))}
    </>
  );
}
