import { ids, type Site } from './platforms';
export type Command =
  | { type: 'allow' | 'forget'; site: Site }
  | { type: 'refresh' | 'pause' | 'resume' | 'enable' | 'disable' }
  | { type: 'pair'; code: string };
export type Pair = {
  id: string;
  key: string;
  seq: number;
  paused: boolean;
  lab?: boolean;
  desiredLab?: boolean;
  sites?: Site[];
  syncRev?: number;
};

export function valid(msg: unknown): msg is Command {
  if (!msg || typeof msg !== 'object' || !('type' in msg)) return false;
  if (msg.type === 'allow' || msg.type === 'forget')
    return Object.keys(msg).length === 2 && 'site' in msg && ids.some((id) => id === msg.site);
  if (msg.type === 'pair')
    return (
      Object.keys(msg).length === 2 &&
      'code' in msg &&
      typeof msg.code === 'string' &&
      /^[a-f0-9]{20}$/.test(msg.code)
    );
  return (
    Object.keys(msg).length === 1 &&
    ['refresh', 'pause', 'resume', 'enable', 'disable'].some((t) => t === msg.type)
  );
}

const encoder = new TextEncoder();
const bytes = (s: string) => encoder.encode(s);
const hex = (data: ArrayBuffer) =>
  Array.from(new Uint8Array(data), (b) => b.toString(16).padStart(2, '0')).join('');

export async function sign(secret: string, data: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    bytes(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, bytes(data)));
}

export async function post(
  path: 'readiness' | 'claim' | 'beat' | 'check' | 'event',
  data: object,
  signal?: AbortSignal,
) {
  const res = await fetch('http://127.0.0.1:48731/v1/bridge/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    signal: signal ?? AbortSignal.timeout(4000),
  });
  if (res.status === 403) return null;
  if (!res.ok) throw new Error();
  return res.json();
}

export async function claim(code: string): Promise<Pair | undefined> {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const locator = hex(await crypto.subtle.digest('SHA-256', bytes(code)));
  const result = await post('claim', { locator, nonce, proof: await sign(code, 'claim:' + nonce) });
  if (!result) return;
  const { id } = result;
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) throw new Error();
  return { id, key: await sign(code, `device:${id}:${nonce}`), seq: 0, paused: true };
}
