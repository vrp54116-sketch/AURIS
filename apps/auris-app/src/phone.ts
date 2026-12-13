import { invoke, isTauri } from '@tauri-apps/api/core';

/**
 * Phone transport (Stage 11, Android): the same React UI talks to the
 * Mac hub over pinned HTTPS. All TLS + pin checking happens in the
 * native bridge (`phone_fetch`); this module only decides URLs/bodies
 * and keeps the device token + pin inside the Keystore vault via
 * `phone_vault_encrypt/decrypt` (ciphertext only in SharedPreferences).
 *
 * Security rules enforced here AND natively:
 * - Only https://auris.local:48732 URLs. No cleartext, ever.
 * - The pin fingerprint is user-verified on the Mac; a changed pin is a
 *   hard stop requiring fresh Mac pairing.
 * - The device token never reaches localStorage or logs. It is stored
 *   encrypted by the Android Keystore and decrypted by Kotlin for the app.
 */

export type PhoneConfig = {
  host: string;
  port: number;
  pin: string; // colon-grouped SHA-256 fingerprint, user-verified
};

const VAULT_TOKEN_KEY = 'device-token-v1';
const VAULT_PIN_KEY = 'mac-pin-v1';
const VAULT_HOST_KEY = 'mac-host-v1';

function b64(s: string): string {
  return btoa(unescape(encodeURIComponent(s)));
}

export function isPhoneRuntime(): boolean {
  // Tauri on Android: the bridge commands exist. On macOS they exist
  // too (registered for both) but the phone transport must never
  // override the loopback hub there — the Mac app is the hub host.
  return isTauri() && /Android/.test(navigator.userAgent || '');
}

async function vaultGet(key: string): Promise<string | null> {
  try {
    // Kotlin decodes the transport base64 before Keystore encryption.
    const plain = await invoke<string | null>('phone_vault_decrypt', { key });
    return plain || null;
  } catch {
    return null;
  }
}

async function vaultSet(key: string, value: string): Promise<void> {
  await invoke('phone_vault_encrypt', { key, plaintextB64: b64(value) });
}

export async function loadPhoneConfig(): Promise<PhoneConfig | null> {
  const raw = await vaultGet(VAULT_HOST_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PhoneConfig;
    if (!parsed.host || !parsed.port || !parsed.pin) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function savePhoneConfig(cfg: PhoneConfig): Promise<void> {
  await vaultSet(VAULT_HOST_KEY, JSON.stringify(cfg));
  await vaultSet(VAULT_PIN_KEY, cfg.pin);
}

export async function loadDeviceToken(): Promise<string | null> {
  return vaultGet(VAULT_TOKEN_KEY);
}

export async function saveDeviceToken(token: string): Promise<void> {
  await vaultSet(VAULT_TOKEN_KEY, token);
}

export async function clearDeviceToken(): Promise<void> {
  await vaultSet(VAULT_TOKEN_KEY, '');
}

type PhoneFetchResult = {
  status: number;
  body: string;
  pinOk: boolean;
};

/**
 * One pinned request to the Mac hub. Throws a user-readable Error on
 * pin mismatch / unreachable Mac / revoked token (401 handled by caller).
 */
export async function phoneFetch<T>(
  cfg: PhoneConfig,
  path: string,
  method: string,
  body?: object,
  opts?: { token?: string | null; pairing?: string | null; timeoutMs?: number },
): Promise<T> {
  if (cfg.host !== 'auris.local' || cfg.port !== 48732) throw new Error('Invalid Mac address.');
  const url = `https://${cfg.host}:${cfg.port}/v1/${path}`;
  const result = await invoke<PhoneFetchResult>('phone_fetch', {
    hostHeader: `${cfg.host}:${cfg.port}`,
    url,
    method,
    bodyJson: body ? JSON.stringify(body) : '',
    bearer: opts?.token ?? '',
    pairingHeader: opts?.pairing ?? '',
    expectedPin: cfg.pin,
    timeoutMs: opts?.timeoutMs ?? 10000,
  });
  if (!result.pinOk && result.status === 0) {
    throw new Error('Mac offline or fingerprint unverified. Check the network and compare the pin on your Mac.');
  }
  if (!result.pinOk) {
    throw new Error(
      'The Mac fingerprint does not match. Nothing was sent. Re-pair on the Mac if this is your Mac.',
    );
  }
  if (result.status === 0) {
    throw new Error(
      'Cannot reach your Mac. Check the Mac is on, AURIS is running, and this phone is on the same network.',
    );
  }
  if (result.status === 401) {
    throw new Error('Phone session expired or revoked. Pair again on the Mac.');
  }
  if (result.status < 200 || result.status >= 300) {
    let detail = 'Hub request failed.';
    try {
      const parsed = JSON.parse(result.body) as { detail?: string };
      if (parsed.detail) detail = parsed.detail;
    } catch {
      /* keep generic message */
    }
    throw new Error(detail);
  }
  return (result.body ? JSON.parse(result.body) : undefined) as T;
}

/** Parse an `AURIS-PAIR:v1 host=.. port=.. pin=.. challenge=..` QR payload. */
export function parsePairPayload(text: string): {
  cfg: PhoneConfig;
  challenge: string;
} | null {
  if (!text.startsWith('AURIS-PAIR:v1')) return null;
  const fields: Record<string, string> = {};
  for (const part of text.slice('AURIS-PAIR:v1'.length).trim().split(/\s+/)) {
    const eq = part.indexOf('=');
    if (eq > 0) fields[part.slice(0, eq)] = part.slice(eq + 1);
  }
  if (!fields.host || !fields.port || !fields.pin || !fields.challenge) return null;
  const port = Number(fields.port);
  if (fields.host !== 'auris.local' || port !== 48732 ||
      !/^[A-Za-z0-9_-]{43}$/.test(fields.challenge) ||
      !/^(?:[a-f0-9]{64}|(?:[a-f0-9]{2}:){31}[a-f0-9]{2})$/i.test(fields.pin)) return null;
  return {
    cfg: { host: fields.host, port, pin: fields.pin },
    challenge: fields.challenge,
  };
}
