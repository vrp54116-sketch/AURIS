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
};
export type Week = { start: string; total: number };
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
      signal: signal ?? AbortSignal.timeout(10000),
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

export async function endSession(password?: string) {
  if (password === undefined) await request('logout', 'POST', {});
  else await request('me', 'DELETE', { password });
  await forget();
}
