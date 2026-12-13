import { invoke, isTauri } from '@tauri-apps/api/core';
import type { Grade, Role } from './services';

export type Profile = {
  id: string;
  username: string;
  role: Role;
  grade: Grade | null;
  recording: boolean;
  accepted_at: string;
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
export type { Story, StoryTheme, StorySuggest, StoryMeta, StoryDetail, LessonCompletion } from '@auris/contracts';
type Session = { profile: Profile; token: string; expires: string };
let token: string | null = null;
const root = 'http://127.0.0.1:48731/v1/';

async function save(value: string | null) {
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
  let response: Response;
  const storyLong = path.startsWith('stories/generate');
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
  token = await invoke<string | null>('read_session');
  try {
    return token && (await request<Profile>('me'));
  } catch (error) {
    token = null;
    throw error;
  }
}

export async function authenticate(create: boolean, data: object) {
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
  if (password === undefined) await request('logout', 'POST', {});
  else await request('me', 'DELETE', { password });
  await forget();
}
