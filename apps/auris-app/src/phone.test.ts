import { expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { loadPhoneConfig, parsePairPayload, phoneFetch } from './phone';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
const cfg = { host: 'auris.local', port: 48732, pin: 'AB'.repeat(32) };
const payload = `AURIS-PAIR:v1 host=auris.local port=48732 pin=${cfg.pin} challenge=${'x'.repeat(43)}`;

it('limits pairing to the Mac endpoint and reads decrypted JSON once', async () => {
  expect(parsePairPayload(payload)?.cfg).toEqual(cfg);
  for (const invalid of ['other.invalid', 'auris.local@other.invalid', '127.0.0.1']) {
    expect(parsePairPayload(payload.replace(cfg.host, invalid))).toBeNull();
    await expect(phoneFetch({ ...cfg, host: invalid }, 'lan/me', 'GET')).rejects.toThrow();
  }
  expect(invoke).not.toHaveBeenCalled();
  vi.mocked(invoke).mockResolvedValueOnce(JSON.stringify(cfg));
  expect(await loadPhoneConfig()).toEqual(cfg);
});

it('rejects unpinned success, lost connections and revoked sessions', async () => {
  for (const [status, pinOk] of [[200, false], [0, false], [0, true], [401, true]]) {
    vi.mocked(invoke).mockResolvedValueOnce({ status, pinOk, body: '{}' });
    await expect(phoneFetch(cfg, 'lan/me', 'GET')).rejects.toThrow();
  }
});
