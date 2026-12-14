import React from 'react';
import { createRoot } from 'react-dom/client';
import { AurisSwitch, GlassTabs } from '@auris/ui';
import {
  access as hostAccess,
  detect,
  identify,
  ids,
  sites,
  grant,
  type Site,
} from '../../platforms';
import { browser } from 'wxt/browser';
import { post, type Pair, type Command } from '../../protocol';
import './style.css';

const el = (id: string) => document.getElementById(id)!;
const button = (id: string) => el(id) as HTMLButtonElement;
const form = document.querySelector('form')!;
const code = el('code') as HTMLInputElement;
const status = document.querySelector('h1')!;
const notice = el('notice');
const tabs = createRoot(el('tabs')),
  pause = createRoot(el('pause'));
const theme = matchMedia('(prefers-color-scheme: dark)');
function setTheme() {
  document.documentElement.dataset.theme = theme.matches ? 'dark' : 'light';
}
setTheme();
theme.onchange = setTheme;
document.querySelector('svg g')!.innerHTML = Array.from(
  { length: 23 },
  (_, i) =>
    `<ellipse cx="90" cy="56" rx="58" ry="${16 + i * 0.85}" transform="rotate(${-67 + i * 4} 90 56)" opacity=".78"/>`,
).join('');
function view(value: string) {
  el('overview').hidden = value !== 'Overview';
  el('permissions').hidden = value === 'Overview';
  tabs.render(
    <GlassTabs
      aria-label="Protection settings"
      value={value}
      onValueChange={view}
      options={['Overview', 'Sites'].map((label) => ({ label, value: label }))}
    />,
  );
}
view('Overview');
button('manage').onclick = () => view('Sites');
el('open').onclick = () => {
  notice.textContent = 'If AURIS does not open, launch the updated Mac app from Applications.';
};
let granted = false,
  revision = 0;
async function change(site: Site, remove: boolean) {
  notice.textContent = '';
  try {
    if (remove) {
      await browser.permissions.remove(grant(site));
      await send({ type: 'forget', site });
      if (await browser.permissions.contains(grant(site)))
        notice.textContent = 'Checks off. Review remaining access in Chrome.';
    } else if (await browser.permissions.request(grant(site))) await send({ type: 'allow', site });
    else notice.textContent = 'Access declined. Checks remain off.';
  } catch {
    notice.textContent = 'Review extension site access in Chrome and retry.';
  }
}
async function send(msg: Command = { type: 'refresh' }) {
  const current = ++revision;
  if (msg.type !== 'refresh' || !form.hidden) status.textContent = 'Checking connection…';
  const readiness = post('readiness', {}).catch(() => null);
  const result = await browser.runtime
    .sendMessage(msg)
    .catch(() => ({ state: 'Connection unknown' }));
  const [model, stored, labAccess, hosts, [tab]] = await Promise.all([
    readiness,
    browser.storage.local.get('pair'),
    browser.permissions.contains(hostAccess),
    Promise.all(ids.map((id) => browser.permissions.contains(grant(id)))),
    browser.tabs.query({ active: true, currentWindow: true }),
  ]);
  if (current !== revision) return;
  const pair = stored.pair as Pair | undefined;
  const active = result.paused === false;
  const enabled: Site[] = pair?.sites ?? [];
  status.textContent = result.state;
  el('hub').textContent = model
    ? 'Online'
    : result.paired && !result.state.includes('unknown')
      ? 'Update required'
      : 'Unavailable';
  if (!model && !result.paired && result.state === 'Disconnected')
    status.textContent = 'Open the Mac app';
  el('ai').textContent = 'Local AI · ' + (model?.model ?? 'Unknown');
  form.hidden = !!result.paired || result.state.includes('unknown');
  el('pause').hidden =
    result.incompatible || (typeof result.paused !== 'boolean' && !result.canPause);
  pause.render(
    <AurisSwitch
      size="sm"
      label="Pause all protection"
      checked={!!result.paused}
      onChange={(v) => void send({ type: v ? 'pause' : 'resume' })}
    />,
  );
  granted = !!pair?.lab;
  button('site').disabled = !granted && (!active || !result.desiredLab);
  button('site').textContent = granted ? 'Remove access' : 'Allow access';
  if (active && result.desiredLab && !granted && !notice.textContent) {
    notice.textContent = 'Chat Lab is enabled in AURIS — click Allow access below to grant Chrome permission.';
  } else if (!model && !result.paired && !notice.textContent) {
    notice.textContent = 'Start AURIS on your Mac, then refresh to connect.';
  }
  el('loop').hidden = !result.desiredLab && !labAccess;
  el('revoke').hidden = !labAccess;
  el('recording').textContent = result.recording
    ? 'Insights recording on · site, time, category and choices.'
    : result.web
      ? 'Insights recording off.'
      : 'Pair and resume with the updated Hub to allow sites.';
  el('summary').textContent =
    enabled.length +
    ' of 3 test sites enabled · ' +
    (active && result.web && enabled.length ? 'Outgoing only' : 'Checks off');
  el('diagnostic').textContent =
    'Bridge ' +
    browser.runtime.getManifest().version +
    ' · Enable Lab in Mac Connections. Alt+F8 focuses Replace.';
  el('rows').replaceChildren(
    ...ids.map((site, i) => {
      const row = document.createElement('div'),
        b = document.createElement('button');
      row.className = 'row';
      row.textContent = sites[site].name;
      const remove = !!hosts[i] || enabled.includes(site);
      b.textContent = remove ? 'Revoke' : 'Allow';
      b.disabled = !remove && (!active || !result.web);
      b.onclick = () => void change(site, remove);
      row.append(b);
      return row;
    }),
  );
  const site = identify(tab?.url);
  let label = detect(tab?.url);
  if (site) {
    let detail = 'Off';
    if (enabled.includes(site) && active && result.web && tab?.id) {
      const probe = await browser.tabs.sendMessage(tab.id, 'composer').catch(() => null);
      detail = !probe?.found
        ? 'No compatible composer'
        : model?.model !== 'ready'
          ? 'AI unavailable'
          : probe.pending
            ? 'Checking draft…'
            : 'Composer found';
    }
    label = sites[site].name + ' · ' + detail + ' · Unverified';
  }
  if (current === revision) el('website').textContent = label;
}
form.onsubmit = (e) => {
  e.preventDefault();
  void send({ type: 'pair', code: code.value });
  code.value = '';
};
button('refresh').onclick = () => {
  status.textContent = 'Checking connection…';
  notice.textContent = '';
  void send();
};
button('revoke').onclick = async () => {
  await browser.permissions.remove(hostAccess);
  await send({ type: 'disable' });
  notice.textContent = (await browser.permissions.contains(hostAccess))
    ? 'Review site access in Chrome.'
    : 'Chrome host permission removed.';
};
button('site').onclick = async () => {
  try {
    if (!granted && !(await browser.permissions.request(hostAccess))) {
      notice.textContent = 'Chrome permission declined.';
      return;
    }
    await send({ type: granted ? 'disable' : 'enable' });
    notice.textContent = granted
      ? 'Reload Chat Lab to start checking.'
      : 'Checks off. Revoke to remove access.';
  } catch {
    notice.textContent = 'Check extension site settings.';
  }
};
browser.permissions.onRemoved.addListener(() => void send());
void send();
setInterval(() => {
  if (form.hidden) void send();
}, 10000);
