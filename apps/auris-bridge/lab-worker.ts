import { browser, type Browser } from 'wxt/browser';
import { post, sign, type Pair } from './protocol';
import { eligible } from './eligibility';
import { access, grant, identify, lab as labURL, type Site } from './platforms';

type Message = {
  type: string;
  n: number;
  direction?: string;
  text?: string;
  outcome?: string;
  category?: string;
};

export function installLab(heartbeat: (site?: Site) => Promise<number | undefined>) {
  const ports = new Map<Browser.runtime.Port, { cleanup: () => void; site?: Site | undefined }>();
  let timer: ReturnType<typeof setInterval> | undefined;

  function shutdown(keep: Site[] = [], lab = false) {
    for (const [port, { cleanup, site }] of ports) {
      if (site ? keep.includes(site) : lab) continue;
      cleanup();
      port.disconnect();
    }
  }
  browser.permissions.onRemoved.addListener(({ origins }) => {
    for (const [port, { site, cleanup }] of ports) {
      if (origins?.includes((site ? grant(site) : access).origins[0]!)) {
        cleanup();
        port.disconnect();
      }
    }
  });
  async function enabled(site?: Site) {
    const pair = (await browser.storage.local.get('pair')).pair as Pair | undefined;
    if (site)
      return pair?.sites?.includes(site) &&
        !pair.paused &&
        (await browser.permissions.contains(grant(site)))
        ? pair
        : undefined;
    return pair?.lab && !pair.paused && (await browser.permissions.contains(access))
      ? pair
      : undefined;
  }

  browser.runtime.onConnect.addListener((port) => {
    const s = port.sender;
    const site = identify(s?.url);
    if (
      (site ? port.name !== 'messaging' : port.name !== 'chat-lab' || s?.url !== labURL) ||
      s?.id !== browser.runtime.id ||
      s.frameId !== 0 ||
      !s.tab
    )
      return port.disconnect();
    let job: AbortController | undefined;
    let prepared: { n: number; seq: number } | undefined;
    let choiceSeq: number | undefined;
    let epoch = 0;
    function cancel() {
      choiceSeq = undefined;
      epoch++;
      prepared = undefined;
      job?.abort();
      job = undefined;
    }
    function cleanup() {
      cancel();
      ports.delete(port);
      if (!ports.size) {
        clearInterval(timer);
        timer = undefined;
      }
    }
    function stop() {
      cleanup();
      port.disconnect();
    }
    const scoped = (message: string) => (site ? `web:${site}:${message}` : message);
    ports.set(port, { cleanup, site });
    port.onDisconnect.addListener(cleanup);
    async function handle(m: Message) {
      if (m.type === 'cancel') return cancel();
      if (site && m.type === 'authorize') {
        const current = epoch;
        if (!(await enabled(site)) || !(await heartbeat(site)) || !(await enabled(site)))
          return stop();
        if (current === epoch) port.postMessage({ type: 'authorize', n: m.n });
        return;
      }
      if (m.type === 'ready' || m.type === 'prepare') {
        cancel();
        const current = epoch;
        if (!(await enabled(site))) return stop();
        // Obtain a distinct signed sequence BEFORE letting the adapter read.
        const seq = await heartbeat(site);
        if (current !== epoch) return;
        if (!seq || !(await enabled(site))) return stop();
        if (current !== epoch) return;
        if (m.type === 'prepare') prepared = { n: m.n, seq };
        // One shared idle revocation check across all open lab tabs.
        timer ??= setInterval(() => void heartbeat(), 3000);
        port.postMessage({ type: m.type, n: m.n });
        return;
      }
      if (m.type === 'event') {
        const seq = choiceSeq;
        choiceSeq = undefined;
        if (!seq) return;
        // Signed student choice (already-checked draft outcome). No text
        // ever travels with this message; the Hub records it only when
        // the student's recording consent is on.
        const pair = await enabled(site);
        if (!pair) return stop();
        const { key, id } = pair;
        const outcomes = [
          'draft_flagged',
          'suggestion_accepted',
          'suggestion_dismissed',
          'confirmed_sent',
          'unknown',
        ];
        const categories = [
          'safe',
          'insult',
          'exclusion',
          'harassment',
          'threat',
          'distress',
          'uncertain',
        ];
        if (
          !outcomes.includes(m.outcome ?? '') ||
          !['incoming', 'outgoing'].includes(m.direction ?? '') ||
          !categories.includes(m.category ?? '')
        )
          return;
        const proof = await sign(
          key,
          scoped(`event:${seq}:${m.outcome}:${m.direction}:${m.category}`),
        );
        try {
          await post('event', {
            site,
            id,
            seq,
            outcome: m.outcome,
            direction: m.direction,
            category: m.category,
            proof,
          });
        } catch {
          /* Event recording is best-effort; the check flow is unaffected. */
        }
        return;
      }
      if (
        m.type !== 'check' ||
        (site && m.direction !== 'outgoing') ||
        !Number.isSafeInteger(m.n) ||
        prepared?.n !== m.n ||
        !['incoming', 'outgoing'].includes(m.direction ?? '') ||
        typeof m.text !== 'string' ||
        !eligible(m.text)
      )
        return;
      const { seq } = prepared;
      prepared = undefined;
      const controller = (job = new AbortController());
      const pair = await enabled(site);
      if (!pair) return stop();
      const { key, id } = pair;
      const proof = await sign(key, scoped(`check:${seq}:${m.direction}:${m.text}`));
      let result;
      try {
        if (controller.signal.aborted) return;
        const reply = await post(
          'check',
          { site, id, seq, proof, check: { direction: m.direction, text: m.text, consent: true } },
          AbortSignal.any([controller.signal, AbortSignal.timeout(18000)]),
        );
        if (!reply) return stop();
        if (reply.ack === (await sign(key, `result:${proof}:${reply.payload}`)))
          result = JSON.parse(reply.payload);
      } catch {
        /* Never forward exceptions or request bodies. */
      }
      if (controller.signal.aborted) return;
      job = undefined;
      if (result && m.direction === 'outgoing') choiceSeq = seq;
      port.postMessage({ type: 'result', n: m.n, result });
    }
    port.onMessage.addListener((m) => void handle(m).catch(stop));
  });
  return shutdown;
}
