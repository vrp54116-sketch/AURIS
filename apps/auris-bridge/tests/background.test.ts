import { detect, access, lab } from '../platforms';
import { expect, it, vi } from 'vitest';
import { eligible } from '../eligibility';
import { valid, sign } from '../protocol';
import { createHash } from 'node:crypto';
import config from '../wxt.config';

it('pins the same public extension ID and minimal capability set', () => {
  const manifest = config.manifest;
  const id = createHash('sha256')
    .update(Buffer.from(manifest.key, 'base64'))
    .digest('hex')
    .slice(0, 32)
    .replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
  expect(id).toBe('njoigpbnempdikkbjkghnpmoegpffkcp');
  expect(manifest.permissions).toEqual(['storage', 'alarms', 'activeTab', 'scripting']);
  expect(manifest.optional_host_permissions).toEqual(['http://127.0.0.1/*']);
  for (const field of ['content_scripts', 'externally_connectable', 'host_permissions'])
    expect(manifest).not.toHaveProperty(field);
});

it('identifies exact origins without implying protection or disclosing paths', () => {
  expect(detect(lab)).toContain('adapter available');
  expect(detect(lab + '?secret')).toBe('Unsupported website');
  expect(detect('https://discord.com/channels/private')).toBe('Discord detected · No verified adapter');
  expect(detect('https://discord.com.example.com')).toBe('Unsupported website');
  expect(detect('http://mail.google.com')).toBe('Unsupported website');
  expect(detect('https://mail.google.com')).toContain('Gmail');
});

it('rejects malformed commands and extra data', () => {
  for (const msg of [
    undefined,
    {},
    'pause',
    { type: 'pair', code: 'abc' },
    { type: 'analyze' },
    { type: 'resume', text: 'unrelated' },
    { type: 'pair', code: 'a'.repeat(20), role: 'parent' },
  ])
    expect(valid(msg)).toBe(false);
});

const mocks = vi.hoisted(() => {
  const listen = () => ({ addListener: vi.fn() });
  const runtime = {
    id: 'test',
    getURL: () => 'chrome-extension://test/popup.html',
    getManifest: () => ({ version: '2.0.0' }),
    onStartup: listen(),
    onInstalled: listen(),
    onConnect: listen(),
    onMessage: listen(),
  };
  const permissions = { onRemoved: listen(), onAdded: listen(), contains: vi.fn() };
  const local = { get: vi.fn(), set: vi.fn(), setAccessLevel: vi.fn() };
  const alarms = { onAlarm: listen(), get: vi.fn().mockResolvedValue(true) };
  return { browser: { scripting: { getRegisteredContentScripts: vi.fn().mockResolvedValue([]) }, runtime, permissions, storage: { local }, alarms } };
});
vi.mock('wxt/browser', () => mocks);

it('rejects untrusted senders and keeps Discord disabled on permission changes and alarms', async () => {
  vi.stubGlobal('defineBackground', (fn: () => void) => fn);
  const { default: start } = await import('../entrypoints/background');
  start();
  const { runtime, permissions, storage, alarms } = mocks.browser;
  const send = runtime.onMessage.addListener.mock.calls[0][0];
  const sender = { id: runtime.id, url: runtime.getURL() };
  for (const fake of [
    { ...sender, id: 'other' },
    { ...sender, url: 'https://discord.com/' },
  ])
    expect(send({ type: 'resume' }, fake, vi.fn())).toBe(false);
  expect(storage.local.get).not.toHaveBeenCalled();
  const pair = { key: 'fixture', seq: 1, paused: true, id: 'a'.repeat(32) };
  storage.local.get.mockResolvedValue({ pair });
  const beats = [];
  vi.stubGlobal('fetch', async (_url, opts) => {
    const body = JSON.parse(opts.body);
    beats.push(body);
    return Response.json({
      state: 'paused',
      ack: await sign(pair.key, 'ack:' + body.proof + ':paused'),
    });
  });
  permissions.contains.mockResolvedValueOnce(true).mockResolvedValue(false);
  const response = await new Promise((resolve) => send({ type: 'refresh' }, sender, resolve));
  expect(response).toEqual({ state: 'Paused', paired: true, paused: true });
  permissions.onRemoved.addListener.mock.calls[1][0]({});
  alarms.onAlarm.addListener.mock.calls[0][0]({ name: 'presence' });
  await vi.waitFor(() => expect(beats).toHaveLength(3));
  expect(beats.map((b) => b.discord)).toEqual([false, false, false]);
  expect(beats.every((b) => b.paused)).toBe(true);
  expect(permissions.contains).toHaveBeenCalledWith(access);
  vi.stubGlobal('fetch', async () => Response.json({ state: 'paused', ack: 'fake' }));
  const forged = await new Promise((resolve) => send({ type: 'refresh' }, sender, resolve));
  expect(forged).toMatchObject({ state: expect.stringContaining('unknown') });
  vi.unstubAllGlobals();
});

it('excludes links, numeric codes and credentials before transmission', () => {
  for (const text of [
    '',
    '  ',
    'https://example.invalid',
    'www.example.org',
    'test.example',
    'OTP 1729',
    '1234 5678 9012 3456',
    'password example',
    'x'.repeat(321),
  ])
    expect(eligible(text)).toBe(false);
  for (const text of ['નમસ્તે', 'Can I help?', 'क्या हुआ?']) expect(eligible(text)).toBe(true);
});
