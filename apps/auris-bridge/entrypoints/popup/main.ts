import { browser } from 'wxt/browser';
import { type Pair, type Command } from '../../protocol';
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

async function access(desiredLab?: boolean, incompatible?: boolean) {
  granted = !!((await browser.storage.local.get('pair')).pair as Pair | undefined)?.lab;
  permission.textContent = granted ? 'Remove access' : 'Allow access';
  permission.disabled = incompatible ? true : !granted && !active;
  if (incompatible) {
    notice.textContent = 'Save the latest AURIS-Bridge.zip in the AURIS app and reload this extension.';
  } else if (desiredLab && !granted) {
    notice.textContent = active
      ? 'AURIS app requested Chat Lab access — click Allow access to approve in Chrome.'
      : 'Resume protection, then click Allow access to approve Chat Lab in Chrome.';
  }
}

async function send(msg: Command = { type: 'refresh' }) {
  const current = ++revision;
  active = false;
  pause.hidden = true;
  form.hidden = true;
  permission.disabled = true;
  status.textContent = 'Checking connection…';
  let desiredLab = false;
  let incompatible = false;
  try {
    const result = await browser.runtime.sendMessage(msg);
    if (current !== revision) return;
    status.textContent = result.state;
    incompatible = !!result.incompatible;
    desiredLab = !!result.desiredLab;
    form.hidden = !!result.paired || result.state.startsWith('Connection unknown');
    pause.hidden = incompatible || (typeof result.paused !== 'boolean' && !result.canPause);
    pause.textContent = result.paused ? 'Resume' : 'Pause';
    active = !incompatible && result.paused === false;
  } catch {
    status.textContent = 'Connection unknown';
  }
  await access(desiredLab, incompatible);
}

form.onsubmit = (e) => {
  e.preventDefault();
  notice.textContent = '';
  void send({ type: 'pair', code: code.value });
  code.value = '';
};
pause.onclick = () => {
  notice.textContent = '';
  void send({ type: pause.textContent === 'Pause' ? 'pause' : 'resume' });
};
document.querySelector('#refresh')!.addEventListener('click', () => void send());
permission.onclick = async () => {
  permission.disabled = true;
  await send({ type: granted ? 'disable' : 'enable' });
  notice.textContent = granted ? 'Reload Chat Lab to start checking.' : 'Chat Lab checks off.';
};
void send();
// A popup can stay open while the Hub goes away. Never keep a stale badge.
setInterval(() => {
  if (form.hidden) void send();
}, 30000);
