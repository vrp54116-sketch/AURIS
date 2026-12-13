import React from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';

import { eligible } from '../eligibility';

const style = `
:host{all:initial;display:block;font:15px/1.5 system-ui;color:#f4f4f5}
.panel{position:relative;isolation:isolate;border-radius:28px;padding:24px;background:linear-gradient(160deg,#15171c,#0c121a);border:1px solid rgba(220,230,255,.12);overflow-wrap:anywhere}
iframe{border:0;position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;border-radius:inherit}
h2{margin:0;font-size:21px;letter-spacing:-.03em}
label{display:block;margin:16px 0 6px}
button{border:none;border-radius:30px;background:#fbfbfc;color:#0b0b0c;padding:10px 16px;font:600 14px system-ui;cursor:pointer;margin:6px 6px 0 0}
button:disabled{opacity:.6;cursor:default}
button:focus-visible,input:focus-visible{outline:3px solid #3291ff;outline-offset:2px}
section{border-top:1px solid #66666e;margin-top:18px}
blockquote{margin:12px 0;font-size:18px}
`;
type Result = { category: string; explanation: string; alternative?: string; action: string };
function visible(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return (
    !document.hidden &&
    el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    r.width > 0 &&
    r.height > 0 &&
    r.top >= 0 &&
    r.bottom <= innerHeight &&
    r.left >= 0 &&
    r.right <= innerWidth &&
    document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el
  );
}
function layout() {
  if (location.pathname !== '/chat-lab/' || location.search || location.hash) return;
  const lab = document.querySelector('main[data-auris-lab="1"]');
  const editor = lab?.querySelector(':scope > section > textarea#draft');
  const incoming = lab?.querySelector(':scope > section > article > p[data-incoming]');
  const slot = lab?.querySelector(':scope > aside#assistant');
  if (
    !(editor instanceof HTMLTextAreaElement) ||
    editor.disabled ||
    editor.readOnly ||
    editor.name ||
    editor.form ||
    editor.autocomplete !== 'off' ||
    editor.maxLength !== 320 ||
    !(incoming instanceof HTMLParagraphElement) ||
    incoming.childElementCount ||
    !slot
  )
    return;
  return { editor, incoming, slot };
}

export default defineUnlistedScript(() => {
  if (location.href !== 'http://127.0.0.1:5174/chat-lab/' || window !== top) return;
  const port = browser.runtime.connect({ name: 'chat-lab' });
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  let mounted: ReturnType<typeof mount> | undefined;
  let revision = 0;
  function sync() {
    const next = layout();
    if (mounted && (!next || !mounted.matches(next))) {
      mounted.dispose();
      mounted = undefined;
    }
    if (next && !mounted) mounted = mount(next);
  }
  const observer = new MutationObserver(sync);
  function close() {
    lifetime.abort();
    observer.disconnect();
    mounted?.dispose();
    mounted = undefined;
    port.disconnect();
  }
  port.onDisconnect.addListener(close);
  addEventListener('pagehide', close, options);
  port.onMessage.addListener((m) => {
    if (m.type === 'ready') {
      const container = document.getElementById('root');
      if (!container) return close();
      observer.observe(document.body, { childList: true });
      observer.observe(container, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          'id',
          'name',
          'autocomplete',
          'maxlength',
          'disabled',
          'readonly',
          'data-auris-lab',
          'data-incoming',
        ],
      });
      addEventListener('hashchange', sync, options);
      (window as Window & { navigation?: EventTarget }).navigation?.addEventListener(
        'currententrychange',
        sync,
        options,
      );
      sync();
    } else if (m.n === revision) mounted?.receive(m);
  });
  port.postMessage({ type: 'ready' });

  function mount({ editor, incoming, slot }: NonNullable<ReturnType<typeof layout>>) {
    const host = document.createElement('auris-check');
    const root = createRoot(host.attachShadow({ mode: 'open' }));
    slot.append(host);
    const listeners = new AbortController();
    const opts = { signal: listeners.signal };
    let composing = false,
      opt = false,
      busy = false,
      received = false,
      blurred = false;
    let message = '',
      snapshot = '',
      result: Result | undefined;
    function matches(next = layout()) {
      return (
        next?.editor === editor &&
        next.incoming === incoming &&
        next.slot === slot &&
        host.parentNode === slot
      );
    }
    function reveal() {
      if (blurred) incoming.style.removeProperty('filter');
      blurred = false;
    }
    function reset() {
      revision++;
      if (busy && !lifetime.signal.aborted) port.postMessage({ type: 'cancel' });
      busy = false;
      snapshot = message = '';
      result = undefined;
      reveal();
    }
    function invalidate() {
      reset();
      render();
    }
    editor.addEventListener(
      'compositionstart',
      () => {
        composing = true;
        invalidate();
      },
      opts,
    );
    editor.addEventListener(
      'compositionend',
      () => {
        composing = false;
        invalidate();
      },
      opts,
    );
    editor.addEventListener('input', invalidate, opts);
    const edits = new MutationObserver(invalidate);
    edits.observe(incoming, { characterData: true, subtree: true, childList: true });
    document.addEventListener('visibilitychange', invalidate, opts);

    function start(isIncoming: boolean) {
      if (busy || composing || !matches() || (isIncoming && !opt)) return;
      reset();
      received = isIncoming;
      if (!received) editor.focus();
      busy = true;
      render();
      port.postMessage({ type: 'prepare', n: revision });
    }
    function current() {
      return matches() && !composing && (received ? opt && visible(incoming) : visible(editor));
    }
    function read() {
      return received ? incoming.innerText : editor.value;
    }
    function receive(m: { type: string; result?: Result }) {
      if (!busy) return;
      if (!current()) {
        reset();
        message = 'Bring the message fully into view and try again.';
        return render();
      }
      if (m.type === 'prepare') {
        // A second pointer down on a disabled check button can blur to body.
        if (!received && document.activeElement === document.body)
          editor.focus({ preventScroll: true });
        if (!received && document.activeElement !== editor) return invalidate();
        snapshot = read();
        if (eligible(snapshot)) {
          port.postMessage({
            type: 'check',
            n: revision,
            direction: received ? 'incoming' : 'outgoing',
            text: snapshot,
          });
          return;
        }
        reset();
        message = 'Use a short fictional message without links, codes or sensitive details.';
      } else {
        if (snapshot !== read()) return invalidate();
        busy = false;
        result = m.result;
        if (!result) message = 'Check unavailable. Check your local model and try again.';
        if (!result?.alternative || received) snapshot = '';
      }
      render();
    }
    function replace() {
      const next = result?.alternative;
      if (!next || received || !current() || editor.value !== snapshot) return invalidate();
      const { selectionStart: a, selectionEnd: b, selectionDirection: d } = editor;
      editor.focus();
      if (!matches() || editor.value !== snapshot) return invalidate();
      editor.select();
      // Chrome's native edit transaction preserves Undo and emits input.
      const ok = document.execCommand('insertText', false, next);
      editor.setSelectionRange(a, b, d);
      reset();
      message = ok
        ? 'Draft edited. Use your usual Undo shortcut to restore it.'
        : 'Could not edit. Please type the change yourself.';
      render();
      return ok && editor.value === next;
    }
    function action(label: string, fn: () => void, disabled = false) {
      return (
        <button
          disabled={disabled}
          onClick={(e) => {
            if (e.isTrusted && e.detail < 2) fn();
          }}
        >
          {label}
        </button>
      );
    }
    function render() {
      const flag =
        received && result && ['insult', 'exclusion', 'harassment'].includes(result.category);
      root.render(
        <>
          <style>{style}</style>
          <div className="panel">
            <iframe
              src={browser.runtime.getURL('/glass.html')}
              title="Card surface"
              tabIndex={-1}
              aria-hidden="true"
            />
            <h2>AURIS · Local check</h2>
            <p>Check one message on this Mac. No history saved. You decide what to post.</p>
            {action('Check draft', () => start(false), busy || composing)}
            <label>
              <input
                type="checkbox"
                checked={opt}
                onChange={(e) => {
                  if (e.isTrusted) {
                    opt = e.target.checked;
                    invalidate();
                  }
                }}
              />{' '}
              Allow incoming checks
            </label>
            {opt && action('Check visible example', () => start(true), busy || !visible(incoming))}
            <section aria-live="polite">
              {busy && <p>Checking locally…</p>}
              {message && <p>{message}</p>}
              {result && (
                <>
                  <p>
                    <strong>
                      {result.category === 'uncertain'
                        ? 'Unsure'
                        : result.category === 'safe'
                          ? 'Looks respectful'
                          : 'Pause for a moment'}
                    </strong>
                  </p>
                  <p>{result.explanation}</p>
                  {!received &&
                    result.category !== 'safe' &&
                    result.category !== 'uncertain' &&
                    action('I will send as written', () => {
                      port.postMessage({
                        type: 'event',
                        n: revision,
                        outcome: 'confirmed_sent',
                        direction: 'outgoing',
                        category: result!.category,
                      });
                      message = 'Noted. This choice is counted only if recording is on.';
                      render();
                    })}
                  {!received &&
                    result.alternative &&
                    action('I will not send this', () => {
                      port.postMessage({
                        type: 'event',
                        n: revision,
                        outcome: 'suggestion_dismissed',
                        direction: 'outgoing',
                        category: result!.category,
                      });
                      message = 'Dismissed. You can keep editing your draft.';
                      render();
                    })}
                  {result.action === 'seek_support' && (
                    <p>
                      Talk to a trusted adult. Use the service’s report option if needed. For
                      immediate danger, get urgent local help.
                    </p>
                  )}
                  {flag && (
                    <>
                      <p>
                        You could reply with a boundary, such as “Please speak to me respectfully.”
                      </p>
                      {action(blurred ? 'Reveal' : 'Blur example', () => {
                        if (blurred) reveal();
                        else if (current()) {
                          incoming.style.filter = 'blur(6px)';
                          blurred = true;
                        }
                        render();
                      })}
                    </>
                  )}
                  {!received && result.alternative && (
                    <>
                      <blockquote dir="auto">{result.alternative}</blockquote>
                      {action('Use suggestion', () => {
                        const category = result!.category;
                        if (!replace()) return;
                        port.postMessage({
                          type: 'event',
                          n: revision,
                          outcome: 'suggestion_accepted',
                          direction: 'outgoing',
                          category,
                        });
                      })}
                    </>
                  )}
                </>
              )}
              {(busy || result || message) && action(busy ? 'Cancel' : 'Dismiss', invalidate)}
            </section>
          </div>
        </>,
      );
    }
    addEventListener(
      'scroll',
      () => {
        if (opt) render();
      },
      { ...opts, passive: true },
    );
    render();
    return {
      matches,
      receive,
      dispose() {
        listeners.abort();
        edits.disconnect();
        reset();
        root.unmount();
        host.remove();
      },
    };
  }
});
