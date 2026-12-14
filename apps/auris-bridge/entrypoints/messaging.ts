import { browser } from 'wxt/browser';
import { identify, sites } from '../platforms';
import { eligible } from '../eligibility';

const controls =
  'button,a,input,textarea,select,[tabindex],[role=button],[role=link],[contenteditable=true],[aria-haspopup]';
function safeEditor(el: HTMLElement) {
  if (
    !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ||
    el.closest(
      '[hidden],[inert],[aria-hidden=true],[role=search],[role=dialog],[aria-disabled=true],[aria-readonly=true]',
    ) ||
    /search|password|comment|reply to/i.test(el.getAttribute('aria-label') ?? '')
  )
    return false;
  const r = el.getBoundingClientRect();
  if (r.width < 30 || r.height < 8 || r.bottom < 0 || r.top > innerHeight) return false;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  return (
    el.isContentEditable &&
    !el.querySelector(
      'img,video,a,[contenteditable=false],[hidden],[aria-hidden=true]:not([data-slate-zero-width])',
    )
  );
}

function read(el: HTMLElement) {
  return el instanceof HTMLTextAreaElement ? el.value : el.innerText;
}

// Use the browser editing transaction so framework beforeinput handlers and native
// undo participate. Never simulate Enter or mutate a framework's private state.
function insert(el: HTMLElement, text: string) {
  if (el instanceof HTMLTextAreaElement) el.select();
  else window.getSelection()?.selectAllChildren(el);
  document.execCommand('insertText', false, text);
}

function surface() {
  const host = document.createElement('div');
  host.style.cssText =
    'all:initial!important;position:fixed!important;z-index:2147483647!important;display:none';
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = `
    div{display:flex;align-items:center;color:#f4f4f5;background:linear-gradient(155deg,rgba(12,18,26,.94),rgba(18,42,78,.93));
    border:1px solid rgba(174,207,255,.34);border-radius:999px;backdrop-filter:blur(16px);
    box-shadow:0 8px 24px rgba(8,12,24,.3),inset 0 1px 0 rgba(255,255,255,.26);overflow:hidden}
    button{display:inline-flex;align-items:center;gap:6px;background:transparent;color:inherit;border:0;height:36px;padding:0 12px;
    font:600 13px/1 system-ui,-apple-system,sans-serif;cursor:pointer;transition:background-color 150ms cubic-bezier(0.23,1,0.32,1)}
    button:hover:not(:disabled){background:rgba(255,255,255,.14)}
    button:focus-visible{outline:2px solid #3291ff;outline-offset:-2px;background:rgba(50,145,255,.2)}
    button:disabled{opacity:.72;cursor:default}
    button+button{border-left:1px solid rgba(174,207,255,.22);padding:0 11px;font-size:15px}
    .mark{display:inline-flex;width:16px;height:16px;flex:none}
    @media(prefers-reduced-motion:no-preference){div{animation:aurisAppear .2s cubic-bezier(0.23,1,0.32,1)}
    @keyframes aurisAppear{from{opacity:0;transform:translateY(4px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}}`;
  const bar = document.createElement('div');
  const action = document.createElement('button'),
    close = document.createElement('button');
  const mark = document.createElement('span');
  mark.className = 'mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML =
    '<svg viewBox="0 0 32 32" fill="none" width="16" height="16"><path d="M8.5 23.5A11 11 0 1 1 23.5 23.5" stroke="#f4f4f5" stroke-width="2.6" stroke-linecap="round"/><path d="M12.2 20A5.8 5.8 0 1 1 19.8 20" stroke="#aecfff" stroke-width="2.4" stroke-linecap="round"/><circle cx="16" cy="15.5" r="3" fill="#3291ff"/></svg>';
  const label = document.createElement('span');
  action.append(mark, label);
  action.setAttribute('aria-live', 'polite');
  close.textContent = '×';
  close.ariaLabel = 'Dismiss AURIS suggestion';
  bar.append(action, close);
  root.append(style, bar);
  function setText(text: string) {
    label.textContent = text;
  }
  function place(el: HTMLElement) {
    const r = el.getBoundingClientRect();
    host.style.setProperty('pointer-events', 'none', 'important');
    for (const y of [r.top - 42, r.bottom + 8]) {
      const x = Math.min(innerWidth - 166, Math.max(6, r.right - 160));
      if (x < 0 || y < 4 || y + 36 > innerHeight) continue;
      // Reject even partial overlaps with visible interactive elements.
      const near = document.elementsFromPoint(x + 75, y + 17);
      if (!near.length || near.some((n) => n.matches(controls))) continue;
      let blocked = false;
      for (let i = 0; i < 160 && !blocked; i += 6)
        for (const j of [2, 10, 18, 26, 33]) {
          if (document.elementFromPoint(x + i, y + j)?.closest(controls)) {
            blocked = true;
            break;
          }
        }
      if (blocked) continue;
      host.style.setProperty('left', x + 'px', 'important');
      host.style.setProperty('top', y + 'px', 'important');
      host.style.setProperty('pointer-events', 'auto', 'important');
      host.style.setProperty('display', 'block', 'important');
      if (!host.isConnected) document.documentElement.append(host);
      return true;
    }
    host.style.setProperty('display', 'none', 'important');
    return false;
  }
  return { host, action, close, place, setText };
}

export default defineUnlistedScript(() => {
  const id = identify(location.href);
  if (!id || window !== top) return;
  const world = globalThis as typeof globalThis & { aurisClose?: () => void };
  world.aurisClose?.();
  const site = sites[id];
  const port = browser.runtime.connect({ name: 'messaging' });
  const life = new AbortController(),
    opts = { signal: life.signal };
  const ui = surface();
  let editor: HTMLElement | undefined,
    route = '',
    header: Element | null = null;
  let rev = 0,
    timer = 0,
    composing = false,
    writing = false,
    ready = false,
    pending = false;
  let snapshot = '',
    alternative = '',
    category = '',
    undo = false;
  let listeners = new AbortController();
  let authorization: ((ok: boolean) => void) | undefined;
  const resize = new ResizeObserver(layout);
  function find() {
    if (!ready || document.hidden || !site.path.test(location.pathname)) return;
    const matches = Array.from(document.querySelectorAll<HTMLElement>(site.selector)).filter(
      safeEditor,
    );
    if (matches.length === 1) return matches[0];
    return;
  }
  function valid() {
    return (
      editor &&
      !composing &&
      editor === find() &&
      location.href === route &&
      (id !== 'whatsapp' || (header && header === document.querySelector('#main header'))) &&
      (document.activeElement === editor || document.activeElement === ui.host)
    );
  }
  function reset() {
    rev++;
    clearTimeout(timer);
    authorization?.(false);
    authorization = undefined;
    if (pending && !life.signal.aborted) port.postMessage({ type: 'cancel' });
    snapshot = alternative = category = '';
    undo = pending = false;
    ui.host.remove();
  }
  const identity = new MutationObserver(() => focusOrReset());
  function detach() {
    resize.disconnect();
    identity.disconnect();
    listeners.abort();
    reset();
    editor = undefined;
    header = null;
    composing = false;
  }
  function changed(e: Event) {
    if (writing || !e.isTrusted) return;
    reset();
    if (composing || (e instanceof InputEvent && e.isComposing)) return;
    timer = window.setTimeout(() => {
      if (!valid()) return;
      pending = true;
      port.postMessage({ type: 'prepare', n: rev });
    }, 700);
  }
  function focus() {
    if (document.activeElement === ui.host) return;
    if (editor && valid()) return;
    detach();
    const target = document.activeElement;
    if (!(target instanceof HTMLElement) || !target.matches(site.selector)) return;
    const el = find();
    if (!el || target !== el) return;
    if (id === 'whatsapp') {
      header = document.querySelector('#main header');
      if (!header) return;
      identity.observe(header, { childList: true, subtree: true, characterData: true });
    }
    editor = el;
    route = location.href;
    resize.observe(el);
    listeners = new AbortController();
    const options = { signal: listeners.signal };
    el.addEventListener(
      'compositionstart',
      () => {
        composing = true;
        reset();
      },
      options,
    );
    el.addEventListener(
      'compositionend',
      (e) => {
        composing = false;
        changed(e);
      },
      options,
    );
    el.addEventListener('input', changed, options);
    el.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) reset();
        if (e.key === 'Escape') reset();
        if (e.key === 'F8' && e.altKey && ui.host.isConnected) ui.action.focus();
      },
      options,
    );
  }
  function event(outcome: string) {
    port.postMessage({ type: 'event', direction: 'outgoing', category, outcome });
  }
  ui.close.onclick = (e) => {
    if (!e.isTrusted) return;
    if (!undo && alternative && valid() && editor && read(editor) === snapshot)
      event('suggestion_dismissed');
    reset();
    editor?.focus();
  };
  ui.action.onclick = async (e) => {
    if (!e.isTrusted || !editor || !alternative || !valid() || read(editor) !== snapshot)
      return reset();
    const el = editor,
      n = rev,
      before = snapshot,
      next = alternative;
    ui.setText('Checking…');
    ui.action.disabled = true;
    el.focus({ preventScroll: true });
    const allowed = await new Promise<boolean>((resolve) => {
      authorization = resolve;
      port.postMessage({ type: 'authorize', n });
    });
    if (!allowed || n !== rev) return;
    if (!valid() || rev !== n || read(el) !== before || document.activeElement !== el)
      return reset();
    writing = true;
    try {
      insert(el, next);
    } catch {
      /* The verification below reports a rejected edit. */
    } finally {
      writing = false;
    }

    await new Promise((resolve) => setTimeout(resolve, 180));
    if (n !== rev || !valid()) return;
    ui.action.disabled = false;
    if (read(el) !== next) {
      alternative = '';
      ui.setText('Check draft');
      ui.action.disabled = true;
      timer = window.setTimeout(reset, 2500);
      return;
    }
    if (undo) return reset();
    event('suggestion_accepted');
    undo = true;
    snapshot = next;
    alternative = before;
    ui.setText('Undo');
    ui.action.title = 'Restore previous draft';
    timer = window.setTimeout(reset, 12000);
  };
  port.onMessage.addListener((m) => {
    if (m.type === 'ready') {
      ready = true;
      focus();
      return;
    }
    if (m.n !== rev) return;
    if (!editor || !valid()) return reset();
    if (m.type === 'authorize') {
      authorization?.(true);
      authorization = undefined;
      return;
    }
    if (m.type === 'prepare') {
      snapshot = read(editor);
      if (!eligible(snapshot) || !/[\p{L}]/u.test(snapshot)) return reset();
      port.postMessage({ type: 'check', direction: 'outgoing', text: snapshot, n: rev });
      return;
    }
    pending = false;
    const r = m.result;
    if (
      read(editor) !== snapshot ||
      r?.action !== 'consider_edit' ||
      r.uncertain ||
      !(r.confidence >= 0.85) ||
      !['insult', 'harassment'].includes(r.category) ||
      typeof r.alternative !== 'string' ||
      !eligible(r.alternative) ||
      r.alternative === snapshot
    )
      return reset();
    alternative = r.alternative;
    category = r.category;
    ui.action.disabled = false;
    ui.setText('Replace');
    ui.action.title = 'Replace draft · Alt+F8 to focus';
    ui.place(editor);
  });
  let frame = 0;
  function layout() {
    if (!editor || frame || composing) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!editor) return;
      if (composing) return;
      if (!valid() || (snapshot && !writing && !ui.action.disabled && read(editor) !== snapshot))
        return focusOrReset();
      if (alternative) ui.place(editor);
    });
  }
  function focusOrReset() {
    detach();
    focus();
  }
  // Only compare geometry while an offer is visible. Anchor changes can
  // occur without a scroll or a resize (for example, a reply tray opens).
  let anchor = '';
  const interval = setInterval(() => {
    if (editor && !composing && !writing) {
      if (!valid()) focusOrReset();
      else if (snapshot && !ui.action.disabled && read(editor) !== snapshot) reset();
      else if (alternative) {
        const rect = editor.getBoundingClientRect();
        const next = [rect.top, rect.right, rect.bottom].join(',');
        if (next !== anchor) {
          anchor = next;
          layout();
        }
      }
    }
  }, 350);
  document.addEventListener('focusin', focus, opts);
  document.addEventListener('visibilitychange', focusOrReset, opts);
  addEventListener('scroll', layout, { ...opts, capture: true, passive: true });
  addEventListener('resize', layout, opts);
  addEventListener('popstate', detach, opts);
  const probe = (m: unknown, _s: unknown, respond: (r: unknown) => void) => {
    if (m === 'composer') respond({ found: !!find(), pending });
    return false;
  };
  browser.runtime.onMessage.addListener(probe);
  function close() {
    life.abort();
    detach();
    clearInterval(interval);
    cancelAnimationFrame(frame);
    browser.runtime.onMessage.removeListener(probe);
    port.disconnect();
  }
  world.aurisClose = close;
  port.onDisconnect.addListener(close);
  addEventListener('pagehide', close, opts);
  port.postMessage({ type: 'ready', n: 0 });
});
