import { detect, access, lab, grant, ids, sites, identify } from '../platforms';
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
  expect(manifest.optional_host_permissions).toEqual([
    'http://127.0.0.1/*',
    'https://web.whatsapp.com/*',
    'https://discord.com/*',
    'https://www.instagram.com/*',
  ]);
  for (const field of ['content_scripts', 'externally_connectable', 'host_permissions'])
    expect(manifest).not.toHaveProperty(field);
});

it('identifies exact origins without implying protection or disclosing paths', () => {
  expect(detect(lab)).toContain('adapter available');
  expect(detect(lab + '?secret')).toBe('Unsupported website');
  expect(detect('https://discord.com/channels/private')).toBe(
    'Discord detected · No verified adapter',
  );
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
  return {
    browser: {
      tabs: { query: vi.fn().mockResolvedValue([]) },
      scripting: {
        registerContentScripts: vi.fn(),
        unregisterContentScripts: vi.fn(),
        getRegisteredContentScripts: vi.fn().mockResolvedValue([]),
      },
      runtime,
      permissions,
      storage: { local },
      alarms,
    },
  };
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
  expect(access.origins).toEqual(['http://127.0.0.1/*']);
  permissions.contains.mockReset().mockResolvedValue(false);
  const { scripting } = mocks.browser;
  pair.paused = false;
  vi.stubGlobal('fetch', async (_url, opts) => {
    const { proof } = JSON.parse(opts.body);
    return Response.json({
      state: 'connected',
      ack: await sign(pair.key, 'ack:' + proof + ':connected'),
      web: await sign(pair.key, 'web:' + proof),
      sync: {
        desired_lab: false,
        desired_paused: false,
        recording: false,
        sync_rev: 1,
        sig: await sign(pair.key, 'sync:' + proof + ':0:0:0:1'),
      },
    });
  });
  for (const site of ids) {
    const command = { type: 'allow', site };
    const issue = (msg) => new Promise((resolve) => send(msg, sender, resolve));
    expect(await issue(command)).toMatchObject({ sites: [] });
    permissions.contains.mockImplementation(
      async (access) => access.origins[0] === grant(site).origins[0],
    );
    expect(await issue({ type: 'refresh' })).toMatchObject({ sites: [] });
    expect(await issue(command)).toMatchObject({ sites: [site] });
    expect(scripting.registerContentScripts).toHaveBeenLastCalledWith([
      expect.objectContaining({
        matches: grant(site).origins,
        js: ['messaging.js'],
        persistAcrossSessions: false,
      }),
    ]);
    permissions.contains.mockResolvedValue(false);
    permissions.onRemoved.addListener.mock.calls[1][0](grant(site));
    expect(await issue({ type: 'refresh' })).toMatchObject({ sites: [] });
  }
  expect(scripting.registerContentScripts).toHaveBeenCalledTimes(3);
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

it('rejects lookalikes and routes outside messaging', () => {
  for (const site of ids) {
    expect(identify(sites[site].origin + '/')).toBe(site);
    expect(identify(sites[site].origin + '.invalid/')).toBeUndefined();
    expect(valid({ type: 'allow', site, url: 'unrelated' })).toBe(false);
  }
  expect(valid({ type: 'allow', site: 'gmail' })).toBe(false);
  expect(sites.discord.path.test('/channels/@me')).toBe(false);
  expect(sites.instagram.path.test('/direct/inbox/')).toBe(false);
  expect(sites.whatsapp.path.test('/settings')).toBe(false);
});

it('recognizes discovery-only sites without granting an adapter', () => {
  for (const [domain, name] of [
    ['web.telegram.org', 'Telegram'],
    ['www.messenger.com', 'Messenger'],
    ['www.reddit.com', 'Reddit'],
    ['mail.google.com', 'Gmail'],
    ['chat.google.com', 'Google Chat'],
  ]) {
    const url = 'https://' + domain + '/private';
    expect(detect(url)).toBe(name + ' detected · No verified adapter');
    expect(identify(url)).toBeUndefined();
    expect(config.manifest.optional_host_permissions).not.toContain('https://' + domain + '/*');
  }
});
