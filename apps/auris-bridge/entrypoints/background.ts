import { access, grant, ids, type Site } from '../platforms';
import { installLab } from '../lab-worker';
import { browser } from 'wxt/browser';
import { claim, post, sign, valid, type Command, type Pair } from '../protocol';

const local = browser.storage.local;

type SyncPayload = {
  desired_paused: boolean;
  desired_lab: boolean;
  recording: boolean;
  sync_rev: number;
  sig: string;
};

async function run(msg: Command, onDisable?: () => void) {
  await local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  let pair = (await local.get('pair')).pair as Pair | undefined;
  if (!pair && msg.type === 'pair') {
    pair = await claim(msg.code);
    if (!pair) return { state: 'Invalid, used or expired code' };
  }
  if (!pair) return { state: 'Disconnected' };
  if (msg.type === 'pause' || msg.type === 'resume') pair.paused = msg.type === 'pause';
  if (msg.type === 'forget') pair.sites = pair.sites?.filter((id) => id !== msg.site) ?? [];
  if (msg.type === 'allow' && !pair.paused && (await browser.permissions.contains(grant(msg.site))))
    pair.sites = [...new Set([...(pair.sites ?? []), msg.site])];
  for (const id of pair.sites ?? [])
    if (!(await browser.permissions.contains(grant(id))))
      pair.sites = pair.sites?.filter((key) => key !== id) ?? [];
  if (pair.lab && (msg.type === 'disable' || !(await browser.permissions.contains(access)))) {
    pair.lab = false;
  }
  if (
    msg.type === 'enable' &&
    !pair.paused &&
    pair.desiredLab &&
    (await browser.permissions.contains(access))
  ) {
    pair.lab = true;
  }
  // Reserve before fetch so even a suspended worker cannot reuse a sequence.
  pair.seq++;
  await local.set({ pair });
  const { id, key, seq, paused } = pair;
  const labGranted = !!pair.lab;
  const version = browser.runtime.getManifest().version;
  const discord = false;
  const sent = Math.floor(Date.now() / 1000);
  const proof = await sign(
    key,
    `beat:${sent}:${seq}:${version}:${+paused}:${+discord}:${+labGranted}`,
  );
  let reply;
  try {
    reply = await post('beat', {
      id,
      sent,
      seq,
      version,
      paused,
      discord,
      lab_granted: labGranted,
      proof,
    });
  } catch {
    onDisable?.();
    // Pause persists locally even if the Hub cannot acknowledge it yet.
    return {
      state: paused ? 'Connection unknown · paused locally' : 'Connection unknown · check Mac Hub',
      paired: true,
      canPause: !paused,
      ...(pair.lab ? { labGranted: true } : {}),
      ...(pair.desiredLab ? { desiredLab: true } : {}),
    };
  }
  if (!reply) {
    onDisable?.();
    await local.remove('pair');
    return { state: 'Expired or revoked · reconnect' };
  }
  const {
    state,
    ack,
    sync,
    expected_version: expectedVersion,
  } = reply as {
    state: string;
    ack: string;
    expected_version?: string;
    sync?: SyncPayload;
  };
  if (
    !['pending', 'incompatible', paused ? 'paused' : 'connected'].includes(state) ||
    ack !== (await sign(key, `ack:${proof}:${state}`))
  )
    throw new Error();
  let stateSynced = false;
  if (sync) {
    const expectedSig = await sign(
      key,
      `sync:${proof}:${+!!sync.desired_paused}:${+!!sync.desired_lab}:${+!!sync.recording}:${sync.sync_rev}`,
    );
    if (sync.sig !== expectedSig || typeof sync.sync_rev !== 'number') throw new Error();
    let changed = false;
    const nextDesiredLab = !!sync.desired_lab;
    if (pair.desiredLab !== nextDesiredLab) {
      pair.desiredLab = nextDesiredLab;
      changed = true;
    }
    if (!nextDesiredLab && pair.lab) {
      pair.lab = false;
      changed = true;
      stateSynced = true;
    }
    if (sync.sync_rev > (pair.syncRev ?? 0)) {
      pair.syncRev = sync.sync_rev;
      if (pair.paused !== !!sync.desired_paused) {
        pair.paused = !!sync.desired_paused;
        if (pair.paused) onDisable?.();
        stateSynced = true;
      }
      changed = true;
    }
    if (changed) await local.set({ pair });
  }
  if (stateSynced && state !== 'incompatible' && state !== 'pending') {
    pair.seq++;
    await local.set({ pair });
    const nextSent = Math.floor(Date.now() / 1000);
    const nextLab = !!pair.lab;
    const nextPaused = !!pair.paused;
    const nextProof = await sign(
      key,
      `beat:${nextSent}:${pair.seq}:${version}:${+nextPaused}:${+discord}:${+nextLab}`,
    );
    try {
      const ackReply = await post('beat', {
        id,
        sent: nextSent,
        seq: pair.seq,
        version,
        paused: nextPaused,
        discord,
        lab_granted: nextLab,
        proof: nextProof,
      });
      if (ackReply) {
        const expectedState = nextPaused ? 'paused' : 'connected';
        if (
          ackReply.state !== expectedState ||
          ackReply.ack !== (await sign(key, `ack:${nextProof}:${expectedState}`))
        ) {
          throw new Error();
        }
      }
    } catch {
      // Best-effort immediate confirmation; next alarm/refresh will reconcile.
    }
  }
  if (state === 'incompatible') {
    if (pair.lab) {
      pair.lab = false;
      await local.set({ pair });
    }
    onDisable?.();
    return {
      state: 'Incompatible version · update AURIS Bridge',
      paired: true,
      incompatible: true,
      ...(expectedVersion ? { expectedVersion } : {}),
    };
  }
  if (state === 'pending')
    return {
      state: 'Confirm in AURIS · ' + (await sign(key, 'compare')).slice(0, 8),
      paired: true,
    };
  const effectivePaused = pair.paused;
  return {
    state: effectivePaused ? 'Paused' : 'Connected',
    paired: true,
    paused: effectivePaused,
    ...(sync && reply.web === (await sign(key, 'web:' + proof))
      ? {
          web: true,
          sites: pair.sites ?? [],
          recording: sync.recording,
          ...(effectivePaused ? {} : { webSequence: pair.seq }),
        }
      : {}),
    ...(pair.lab ? { labGranted: true } : {}),
    ...(pair.desiredLab ? { desiredLab: true } : {}),
    ...(pair.lab && !effectivePaused ? { labSequence: seq } : {}),
  };
}

export default defineBackground(() => {
  let queue = Promise.resolve<unknown>(undefined);
  let onDisable: ((keep?: Site[], lab?: boolean) => void) | undefined;
  function schedule(msg: Command) {
    queue = queue
      .then(async () => {
        const result = await run(msg, onDisable);
        const web = 'webSequence' in result && result.webSequence ? result.sites : [];
        for (const id of ids) {
          const key = 'auris-' + id;
          const current = await browser.scripting.getRegisteredContentScripts({ ids: [key] });
          if (web?.includes(id)) {
            if (!current.length) {
              const matches = grant(id).origins;
              await browser.scripting.registerContentScripts([
                { id: key, matches, js: ['messaging.js'], persistAcrossSessions: false },
              ]);
              for (const tab of await browser.tabs.query({ url: matches }))
                if (tab.id)
                  await browser.scripting
                    .executeScript({ target: { tabId: tab.id }, files: ['/messaging.js'] })
                    .catch(() => undefined);
            }
          } else if (current.length)
            await browser.scripting.unregisterContentScripts({ ids: [key] });
        }
        const registered = await browser.scripting.getRegisteredContentScripts({
          ids: ['auris-lab'],
        });
        const enabled =
          'labSequence' in result &&
          !!result.labSequence &&
          (await browser.permissions.contains(access));
        onDisable?.(web, enabled);
        if (!enabled) {
          if (registered.length)
            await browser.scripting.unregisterContentScripts({ ids: ['auris-lab'] });
        } else if (!registered.length) {
          await browser.scripting.registerContentScripts([
            {
              id: 'auris-lab',
              matches: ['http://127.0.0.1/chat-lab/'],
              js: ['lab.js'],
              persistAcrossSessions: false,
            },
          ]);
        }
        return result;
      })
      .catch(() => {
        onDisable?.();
        return { state: 'Connection unknown · check Mac Hub' };
      });
    return queue;
  }
  const disable = installLab(async (site?: Site) => {
    const ack = await schedule({ type: 'refresh' });
    if (site) return (ack as { webSequence?: number }).webSequence;
    return (ack as { labSequence?: number }).labSequence;
  });
  onDisable = disable;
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
    if (msg.type === 'pause') disable();
    void schedule(msg).then((result) => {
      if (!(result as { paired?: boolean }).paired) disable();
      respond(result);
    });
    return true;
  });
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'presence') refresh();
  });
  browser.permissions.onRemoved.addListener((removed) => {
    for (const site of ids)
      if (removed.origins?.includes(grant(site).origins[0]!))
        void schedule({ type: 'forget', site });
    refresh();
  });
  browser.permissions.onAdded.addListener(refresh);
  browser.runtime.onStartup.addListener(refresh);
  void browser.alarms.get('presence').then((alarm) => {
    if (!alarm) void browser.alarms.create('presence', { periodInMinutes: 1 });
  });
});
