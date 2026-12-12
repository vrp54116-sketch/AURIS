import { installLab } from '../lab-worker';
import { browser } from 'wxt/browser';
import { claim, post, sign, valid, type Command, type Pair } from '../protocol';

const local = browser.storage.local;

async function run(msg: Command) {
  await local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  let pair = (await local.get('pair')).pair as Pair | undefined;
  if (!pair && msg.type === 'pair') {
    pair = await claim(msg.code);
    if (!pair) return { state: 'Invalid, used or expired code' };
  }
  if (!pair) return { state: 'Disconnected' };
  if (msg.type === 'pause' || msg.type === 'resume') pair.paused = msg.type === 'pause';
  if (msg.type === 'disable') pair.lab = false;
  if (msg.type === 'enable' && !pair.paused) pair.lab = true;
  // Reserve before fetch so even a suspended worker cannot reuse a sequence.
  pair.seq++;
  await local.set({ pair });
  const { id, key, seq, paused } = pair;
  const version = browser.runtime.getManifest().version;
  const discord = false;
  const sent = Math.floor(Date.now() / 1000);
  const proof = await sign(key, `beat:${sent}:${seq}:${version}:${+paused}:${+discord}`);
  let reply;
  try {
    reply = await post('beat', { id, sent, seq, version, paused, discord, proof });
  } catch {
    // Pause persists locally even if the Hub cannot acknowledge it yet.
    return {
      state: paused ? 'Connection unknown · paused locally' : 'Connection unknown · check Mac Hub',
      paired: true,
      canPause: !paused,
    };
  }
  if (!reply) {
    await local.remove('pair');
    return { state: 'Expired or revoked · reconnect' };
  }
  const { state, ack } = reply;
  if (
    !['pending', paused ? 'paused' : 'connected'].includes(state) ||
    ack !== (await sign(key, `ack:${proof}:${state}`))
  )
    throw new Error();
  if (state === 'pending')
    return {
      state: 'Confirm in AURIS · ' + (await sign(key, 'compare')).slice(0, 8),
      paired: true,
    };
  return {
    state: paused ? 'Paused' : 'Connected',
    paired: true,
    paused,
    ...(pair.lab && !paused ? { labSequence: seq } : {}),
  };
}

export default defineBackground(() => {
  let queue = Promise.resolve<unknown>(undefined);
  function schedule(msg: Command) {
    queue = queue
      .then(() => run(msg))
      .catch(() => ({ state: 'Connection unknown · check Mac Hub' }));
    return queue;
  }
  const disable = installLab(async () => {
    const ack = await schedule({ type: 'refresh' });
    return (ack as { labSequence?: number }).labSequence;
  });
  const refresh = () => {
    void schedule({ type: 'refresh' });
  };
  browser.runtime.onMessage.addListener((msg, sender, respond) => {
    if (
      sender.id !== browser.runtime.id ||
      sender.url !== browser.runtime.getURL('/popup.html') ||
      !valid(msg)
    )
      return false;
    if (msg.type === 'pause' || msg.type === 'disable') disable();
    void schedule(msg).then((result) => {
      if (!(result as { paired?: boolean }).paired) disable();
      respond(result);
    });
    return true;
  });
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'presence') refresh();
  });
  browser.permissions.onRemoved.addListener(refresh);
  browser.permissions.onAdded.addListener(refresh);
  browser.runtime.onStartup.addListener(refresh);
  void browser.alarms.get('presence').then((alarm) => {
    if (!alarm) void browser.alarms.create('presence', { periodInMinutes: 1 });
  });
});
