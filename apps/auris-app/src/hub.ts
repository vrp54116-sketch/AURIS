import { invoke, isTauri } from '@tauri-apps/api/core';
import type { Grade, Role } from './services';
import {
  isPhoneRuntime,
  loadDeviceToken,
  loadPhoneConfig,
  phoneFetch,
  saveDeviceToken,
  clearDeviceToken,
  type PhoneConfig,
} from './phone';

export type Profile = {
  id: string;
  username: string;
  role: Role;
  grade: Grade | null;
  recording: boolean;
  accepted_at: string;
  reader_font_size?: number;
};
export type Family = {
  id: string;
  name: string;
  confirmed: boolean;
  linked: boolean;
  sharing: boolean;
  expires: string | null;
  share_outcomes: boolean;
  share_platform: boolean;
  share_direction: boolean;
  share_safety: boolean;
  share_lessons?: boolean;
};
export type Week = { start: string; total: number };
export type Bucket = {
  start: string;
  end: string;
  week_start: string | null;
  total: number | null;
  suppressed: boolean;
  by_outcome: Record<string, number> | null;
  by_platform: Record<string, number> | null;
  by_direction: Record<string, number> | null;
  by_safety: Record<string, number> | null;
};
export type Protection = {
  state: 'active' | 'paused' | 'unknown' | 'incompatible' | 'never_seen';
  last_seen: string | null;
  last_change_type: string | null;
  last_change_at: string | null;
  version: string | null;
  note: string;
};
export type Summary = {
  granularity: 'day' | 'week';
  timezone: string;
  start: string;
  end: string;
  sharing: boolean;
  suppressed: boolean;
  suppression_threshold: number;
  breakdowns_shared: Record<string, boolean>;
  denominator: string;
  retention: string;
  buckets: Bucket[];
  protection: Protection | null;
};
export type HelpRequest = {
  id: string;
  link_id: string;
  text: string;
  at: string;
  status: 'open' | 'withdrawn';
};
export type {
  Story,
  StoryCharacter,
  StoryChoice,
  StoryDetail,
  StoryLanguage,
  StoryMeta,
  StoryNode,
  StoryPlan,
  StorySuggest,
  StoryTheme,
  PrimaryStoryTheme,
  LessonCompletion,
} from '@auris/contracts';
type Session = { profile: Profile; token: string; expires: string };
let token: string | null = null;
let phoneCfg: PhoneConfig | null = null;
const root = 'http://127.0.0.1:48731/v1/';

export function phoneConfig(): PhoneConfig | null {
  return phoneCfg;
}
export function setPhoneConfig(cfg: PhoneConfig | null) {
  phoneCfg = cfg;
}

async function save(value: string | null) {
  if (isPhoneRuntime()) {
    // Android: Keystore-backed vault only. Never localStorage.
    if (value) await saveDeviceToken(value);
    else await clearDeviceToken();
    token = value;
    return;
  }
  if (isTauri()) {
    try {
      await invoke('save_session', { token: value });
    } catch {
      throw new Error('Could not update Mac Keychain. Check access and try again.');
    }
  }
  token = value;
}

export async function request<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal): Promise<T> {
  const session = token;
  const storyLong = path.startsWith('stories/generate') || path.startsWith('stories/continue');

  // Phone runtime (Android): pinned HTTPS to the paired Mac. Paths are
  // the LAN allowlist in backend/app/lan.py; loopback-only routes
  // (register, bridge, family mutation) are never called from here.
  if (isPhoneRuntime()) {
    if (!phoneCfg) {
      throw new Error(
        'No Mac paired yet. Open Connections on the Mac, turn the phone connection on, and pair this phone.',
      );
    }
    try {
      const result = await phoneFetch<T>(phoneCfg, path, method, body, {
        token: session,
        timeoutMs: storyLong ? 130000 : 15000,
      });
      if (session !== token) throw new Error('Session changed.');
      return result;
    } catch (error) {
      if (signal?.aborted) throw new Error('Check cancelled.');
      if (error instanceof Error && /expired or revoked/i.test(error.message) && session) {
        await forget();
      }
      throw error instanceof Error ? error : new Error('Cannot reach your Mac.');
    }
  }

  // Only send credentials to a healthy Hub owned by this native shell.
  if (isTauri()) {
    const until = Date.now() + 22000;
    for (;;) {
      const hub = await invoke<{ running: boolean; lastError: string | null }>('hub_get_status');
      if (hub.running) break;
      if (hub.lastError || Date.now() >= until || !['register', 'login', 'me'].includes(path)) {
        throw new Error(hub.lastError || 'Hub unavailable. Start it in Mac Hub controls.');
      }
      await new Promise(resolve => setTimeout(resolve, 350));
    }
    if (session !== token || signal?.aborted) throw new Error('Request cancelled.');
  }
  let response: Response;
  try {
    response = await fetch(root + path, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(session && { Authorization: 'Bearer ' + session }),
      },
      body: body && JSON.stringify(body),
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: signal ?? AbortSignal.timeout(storyLong ? 130000 : 10000),
    });
  } catch {
    if (signal?.aborted) throw new Error('Check cancelled.');
    throw new Error('Cannot reach the Mac Hub. Check that it is running and retry.');
  }
  if (session !== token) throw new Error('Session changed.');
  if (response.status === 401 && session) await forget();
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(typeof data?.detail === 'string' ? data.detail : 'Hub request failed.');
  }
  const result = response.status === 204 ? undefined : await response.json();
  if (session !== token) throw new Error('Session changed.');
  return result as T;
}

async function forget() {
  token = null;
  window.dispatchEvent(new Event('auris-signout'));
  await save(null);
}

export async function restore() {
  if (!isTauri()) return null;
  if (isPhoneRuntime()) {
    phoneCfg = await loadPhoneConfig();
    token = await loadDeviceToken();
    if (!token || !phoneCfg) return null;
    try {
      return await request<Profile>('lan/me');
    } catch (error) {
      token = null;
      throw error;
    }
  }
  token = await invoke<string | null>('read_session');
  try {
    return token && (await request<Profile>('me'));
  } catch (error) {
    token = null;
    throw error;
  }
}

export async function authenticate(create: boolean, data: object) {
  if (isPhoneRuntime()) {
    // Phone sign-in = repeat login for an already-paired device
    // (server rotates the credential). First pairing happens in
    // PhonePanel via claim + Mac confirmation.
    if (create) {
      throw new Error('Create accounts on the Mac or in the browser first, then pair this phone.');
    }
    if (!phoneCfg) phoneCfg = await loadPhoneConfig();
    const existing = await loadDeviceToken();
    if (!existing) {
      throw new Error('Pair this phone on the Mac first (Connections → Phone).');
    }
    token = existing;
    const rotated = await request<{ token: string; profile: Profile }>('lan/login', 'POST', data);
    if (!/^[A-Za-z0-9_-]{43}$/.test(rotated.token)) throw new Error('Invalid Hub response.');
    await save(rotated.token);
    return rotated.profile;
  }
  const session = await request<Session>(create ? 'register' : 'login', 'POST', data);
  if (
    !/^[A-Za-z0-9_-]{43}$/.test(session.token) ||
    !['parent', 'student'].includes(session.profile?.role)
  )
    throw new Error('Invalid Hub response.');
  try {
    await save(session.token);
  } catch (error) {
    token = session.token;
    try {
      await request('logout', 'POST', {});
    } finally {
      token = null;
    }
    throw error;
  }
  return session.profile;
}

export async function purgeEvents() {
  return request<{ deleted: number; retention_days: number }>('events/bulk', 'DELETE');
}

export async function endSession(password?: string) {
  if (isPhoneRuntime()) {
    // Phone: revoke this device credential. Account deletion is a
    // Mac-side action (never exposed on the LAN listener).
    await request('lan/logout', 'POST', {});
    await forget();
    return;
  }
  if (password === undefined) await request('logout', 'POST', {});
  else await request('me', 'DELETE', { password });
  await forget();
}
