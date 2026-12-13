import { browser, type Browser } from 'wxt/browser';
import { post, sign, type Pair } from './protocol';
import { eligible } from './eligibility';
import { access, lab as labURL } from './platforms';

type Message = {
  type: string;
  n: number;
  direction?: string;
  text?: string;
  outcome?: string;
  category?: string;
};


export function installLab(heartbeat: () => Promise<number | undefined>) {
  const ports = new Map<Browser.runtime.Port, () => void>();
  let timer: ReturnType<typeof setInterval> | undefined;

  function shutdown() {
    for (const [port, cleanup] of ports) {
      cleanup();
      port.disconnect();
    }
  }
  browser.permissions.onRemoved.addListener(shutdown);
  async function enabled() {
    const pair = (await browser.storage.local.get('pair')).pair as Pair | undefined;
    return pair?.lab && !pair.paused && await browser.permissions.contains(access) ? pair : undefined;
  }

  browser.runtime.onConnect.addListener((port) => {
    const s = port.sender;
    if (
      port.name !== 'chat-lab' ||
      s?.id !== browser.runtime.id ||
      s.frameId !== 0 ||
      !s.tab ||
      s.url !== labURL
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
    ports.set(port, cleanup);
    port.onDisconnect.addListener(cleanup);
    async function handle(m: Message) {
      if (m.type === 'cancel') return cancel();
      if (m.type === 'ready' || m.type === 'prepare') {
        cancel();
        const current = epoch;
        if (!(await enabled())) return shutdown();
        // Obtain a distinct signed sequence BEFORE letting the adapter read.
        const seq = await heartbeat();
        if (current !== epoch) return;
        if (!seq || !(await enabled())) return shutdown();
        if (current !== epoch) return;
        if (m.type === 'prepare') prepared = { n: m.n, seq };
        // One shared idle revocation check across all open lab tabs.
        timer ??= setInterval(
          () =>
            void heartbeat().then((ok) => {
              if (!ok) shutdown();
            }),
          3000,
        );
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
        const pair = await enabled();
        if (!pair) return shutdown();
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
          `event:${seq}:${m.outcome}:${m.direction}:${m.category}`,
        );
        try {
          await post('event', {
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
      const pair = await enabled();
      if (!pair) return shutdown();
      const { key, id } = pair;
      const proof = await sign(key, `check:${seq}:${m.direction}:${m.text}`);
      let result;
      try {
        if (controller.signal.aborted) return;
        const reply = await post(
          'check',
          { id, seq, proof, check: { direction: m.direction, text: m.text, consent: true } },
          AbortSignal.any([controller.signal, AbortSignal.timeout(18000)]),
        );
        if (!reply) return shutdown();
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
    port.onMessage.addListener((m) => void handle(m).catch(shutdown));
  });
  return shutdown;
}
