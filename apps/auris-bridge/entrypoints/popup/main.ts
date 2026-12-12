import { browser } from 'wxt/browser';
import { site, type Command } from '../../protocol';
import './style.css';

const form = document.querySelector('form')!;
const code = document.querySelector('input')!;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const permission = document.querySelector<HTMLButtonElement>('#site')!;
const notice = document.querySelector('#notice')!;
const status = document.querySelector('h1')!;
let granted = false;
let active = false;
let revision = 0;

async function access() {
  granted = await browser.permissions.contains(site);
  permission.textContent = granted ? 'Remove access' : 'Allow access';
  permission.disabled = !granted && !active;
}

async function send(msg: Command = { type: 'refresh' }) {
  const current = ++revision;
  active = false;
  pause.hidden = true;
  form.hidden = true;
  permission.disabled = true;
  status.textContent = 'Checking connection…';
  try {
    const result = await browser.runtime.sendMessage(msg);
    if (current !== revision) return;
    status.textContent = result.state;
    form.hidden = !!result.paired || result.state.startsWith('Connection unknown');
    pause.hidden = typeof result.paused !== 'boolean' && !result.canPause;
    pause.textContent = result.paused ? 'Resume' : 'Pause';
    active = result.paused === false;
  } catch {
    status.textContent = 'Connection unknown';
  }
  await access();
}

form.onsubmit = (e) => {
  e.preventDefault();
  void send({ type: 'pair', code: code.value });
  code.value = '';
};
pause.onclick = () => void send({ type: pause.textContent === 'Pause' ? 'pause' : 'resume' });
document.querySelector('#refresh')!.addEventListener('click', () => void send());
permission.onclick = async () => {
  try {
    const ok = granted
      ? await browser.permissions.remove(site)
      : active && (await browser.permissions.request(site));
    notice.textContent = ok ? '' : 'Access unchanged.';
  } catch {
    notice.textContent = 'Could not change access.';
  }
  await send();
};
browser.permissions.onRemoved.addListener(() => void access());
browser.permissions.onAdded.addListener(() => void access());
void send();
// A popup can stay open while the Hub goes away. Never keep a stale badge.
setInterval(() => {
  if (form.hidden) void send();
}, 30000);
