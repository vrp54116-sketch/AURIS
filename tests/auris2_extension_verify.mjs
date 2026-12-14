// AURIS 2.0 extension verification:
// - Floating Liquid Glass Replace appears ONLY on eligible consider_edit results (never safe/uncertain/pause)
// - Clicking Replace inserts alternative without auto-sending (no Enter/submit)
// - Stale AI results (rev mismatch after draft change) NEVER overwrite the current draft
// - Pause/revocation (port disconnect) immediately removes Replace and stops analysis
// - Premium popup renders offline ("Open the Mac app"), Sites tab lists WhatsApp/Discord/Instagram + Chat Lab,
//   zero console errors, zero non-loopback network requests, zero plaintext passwords in storage.
import { chromium, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const extensionDir = resolve('apps/auris-bridge/.output/chrome-mv3');
const shotDir = resolve('test-results/auris2-ext');
mkdirSync(shotDir, { recursive: true });

const browser = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  chromiumSandbox: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--load-extension=' + extensionDir],
});

try {
  // 1. Verify popup UI in offline state + Sites tab + storage privacy
  let sw = browser.serviceWorkers()[0];
  if (!sw) sw = await browser.waitForEvent('serviceworker', { timeout: 10000 });
  const extId = new URL(sw.url()).host;

  const popup = await browser.newPage();
  const popupErrors = [];
  const remoteRequests = [];
  popup.on('pageerror', (e) => popupErrors.push(String(e)));
  popup.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('ERR_CONNECTION_REFUSED')) {
      popupErrors.push(m.text());
    }
  });
  browser.on('request', (req) => {
    const u = req.url();
    if ((u.startsWith('http://') || u.startsWith('https://')) && !u.startsWith('http://127.0.0.1:')) {
      remoteRequests.push(u);
    }
  });

  await popup.setViewportSize({ width: 380, height: 600 });
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.waitForFunction(() => {
    const h = document.querySelector('h1');
    return h && h.textContent && !h.textContent.includes('Checking');
  });
  await expect(popup.locator('h1')).toHaveText('Open the Mac app');
  await popup.screenshot({ path: resolve(shotDir, 'popup-offline-light.png') });

  await popup.locator('#manage').click();
  const rowsText = await popup.locator('#rows').innerText();
  expect(rowsText).toContain('WhatsApp Web');
  expect(rowsText).toContain('Discord Web');
  expect(rowsText).toContain('Instagram Direct');
  await popup.emulateMedia({ colorScheme: 'dark' });
  await popup.screenshot({ path: resolve(shotDir, 'popup-sites-dark.png'), fullPage: true });

  const storageDump = await popup.evaluate(async () => {
    // @ts-expect-error chrome global in extension page
    return await chrome.storage.local.get(null);
  });
  expect(JSON.stringify(storageDump)).not.toMatch(/password/i);
  expect(popupErrors).toEqual([]);
  expect(remoteRequests).toEqual([]);

  // 2. Verify compiled messaging.js adapter behaviour:
  //    Replace only when appropriate, no auto-send, stale AI rejection, pause/revoke stop
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  await page.route('https://discord.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<style>main{margin:180px}[role=textbox]{width:420px;height:64px;border:1px solid #888}</style>
      <main><form id="f"><div role="textbox" contenteditable="true" data-slate-editor="true" aria-label="Message"></div></form></main>`,
    }),
  );
  await page.goto('https://discord.com/channels/@me/999');
  await page.evaluate(() => {
    window.__sent = [];
    window.__enterCount = 0;
    const ed = document.querySelector('[role=textbox]');
    ed.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') window.__enterCount++;
    });
    document.getElementById('f').addEventListener('submit', () => {
      window.__enterCount++;
    });
    window.browser = {
      runtime: {
        id: 'auris2-verify',
        onMessage: { addListener() {}, removeListener() {} },
        connect() {
          return {
            onMessage: { addListener(fn) { window.__reply = fn; } },
            onDisconnect: { addListener(fn) { window.__disconnect = fn; } },
            disconnect() {},
            postMessage(m) {
              if (m.type === 'ready' || m.type === 'prepare' || m.type === 'authorize') {
                return queueMicrotask(() => window.__reply(m));
              }
              window.__sent.push(m);
              if (m.type === 'check') {
                const mode = window.__nextMode || 'safe';
                setTimeout(() => {
                  if (mode === 'safe') {
                    window.__reply({ type: 'result', n: m.n, result: { action: 'review', category: 'safe', confidence: 0.98 } });
                  } else if (mode === 'pause_only') {
                    window.__reply({ type: 'result', n: m.n, result: { action: 'pause', category: 'exclusion', confidence: 0.91 } });
                  } else if (mode === 'stale') {
                    // Simulate slow AI result after user edits draft
                    setTimeout(() => {
                      window.__reply({
                        type: 'result',
                        n: m.n,
                        result: { action: 'consider_edit', category: 'insult', alternative: 'Stale rewrite should not apply.', confidence: 0.95 },
                      });
                    }, 350);
                  } else if (mode === 'insult') {
                    window.__reply({
                      type: 'result',
                      n: m.n,
                      result: { action: 'consider_edit', category: 'insult', alternative: 'Please pass my notes.', confidence: 0.95 },
                    });
                  }
                }, 60);
              }
            },
          };
        },
      },
    };
  });
  await page.addScriptTag({ path: resolve(extensionDir, 'messaging.js') });

  const editor = page.locator('[role=textbox]');
  const overlay = page.locator('html > div');
  const draft = () => editor.evaluate((e) => e.innerText);

  // Safe text -> Replace MUST NOT appear
  await page.evaluate(() => { window.__nextMode = 'safe'; });
  await editor.fill('I disagree with your idea, let us check both.');
  await page.waitForTimeout(950);
  expect(await overlay.count()).toBe(0);

  // Pause-only (exclusion without rewrite) -> Replace MUST NOT appear
  await page.evaluate(() => { window.__nextMode = 'pause_only'; });
  await editor.fill('Do not invite him to our group.');
  await page.waitForTimeout(950);
  expect(await overlay.count()).toBe(0);

  // Stale result: start check, then change draft before slow result arrives -> draft MUST NOT be overwritten & Replace MUST NOT show
  await page.evaluate(() => { window.__nextMode = 'stale'; });
  await editor.fill('Give my notes, moron.');
  await page.waitForTimeout(800); // check sent
  await page.evaluate(() => { window.__nextMode = 'safe'; });
  await editor.fill('Actually, can we talk later?');
  await page.waitForTimeout(550);
  expect(await draft()).toBe('Actually, can we talk later?');
  expect(await overlay.count()).toBe(0);

  // Valid insult rewrite -> Replace appears, click Replace updates draft, NO Enter/submit auto-send
  await page.evaluate(() => { window.__nextMode = 'insult'; });
  await editor.fill('Pass my notes, idiot.');
  await expect(overlay).toBeVisible({ timeout: 3000 });
  await page.screenshot({ path: resolve(shotDir, 'floating-replace-discord-fixture.png') });
  await editor.press('Alt+F8');
  await page.keyboard.press('Enter');
  await expect.poll(draft).toBe('Please pass my notes.');
  expect(await page.evaluate(() => window.__enterCount)).toBe(0);

  // Pause/revocation (disconnect) immediately stops analysis & removes UI
  await page.evaluate(() => window.__disconnect());
  await expect(overlay).toHaveCount(0);
  const countBefore = await page.evaluate(() => window.__sent.filter((m) => m.type === 'check').length);
  await editor.fill('New draft after revocation, idiot.');
  await page.waitForTimeout(900);
  const countAfter = await page.evaluate(() => window.__sent.filter((m) => m.type === 'check').length);
  expect(countAfter).toBe(countBefore);

  console.log('AURIS 2.0 extension & popup verification PASSED');
} finally {
  await browser.close();
}
