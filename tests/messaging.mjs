// Synthetic DOM only. Playwright intercepts all requests before navigation.
// The test port models timing and authorization, never calls the Hub or a website.
import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chromium', chromiumSandbox: true });
const box =
  '<div role="textbox" contenteditable="true" data-lexical-editor="true" aria-label="Message"></div>';
const cases = [
  [
    'https://web.whatsapp.com/',
    '<main id="main"><header>Fixture</header><footer>' + box + '</footer></main>',
  ],
  [
    'https://discord.com/channels/@me/123',
    '<main><form>' + box.replace('lexical', 'slate') + '</form></main>',
  ],
  [
    'https://www.instagram.com/direct/t/123/',
    '<main><textarea aria-label="Message"></textarea></main>',
  ],
  ['https://www.instagram.com/direct/t/456/', '<main>' + box + '</main>'],
];
try {
  for (const [url, html] of cases) {
    const page = await browser.newPage();
    page.setDefaultTimeout(4500);
    await page.route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body:
          '<style>main{margin:200px}textarea,[contenteditable]{width:360px;height:60px;border:1px solid}</style><input type=search>' +
          html,
      }),
    );
    await page.goto(url);
    await page.evaluate(() => {
      window.out = [];
      window.browser = {
        runtime: {
          id: 'fixture',
          onMessage: { addListener() {}, removeListener() {} },
          connect() {
            return {
              onMessage: {
                addListener(fn) {
                  window.reply = fn;
                },
              },
              onDisconnect: {
                addListener(fn) {
                  window.stopPort = fn;
                },
              },
              disconnect() {},
              postMessage(m) {
                if (m.type === 'ready' || m.type === 'prepare' || m.type === 'authorize')
                  return queueMicrotask(() => window.reply(m));
                window.out.push(m);
                if (m.type === 'check')
                  setTimeout(
                    () =>
                      window.reply({
                        type: 'result',
                        n: m.n,
                        result:
                          m.text === 'Finish your work, moron.'
                            ? {
                                action: 'consider_edit',
                                category: 'insult',
                                alternative: 'Please finish your work.',
                                confidence: 0.96,
                              }
                            : null,
                      }),
                    180,
                  );
              },
            };
          },
        },
      };
    });
    await page.addScriptTag({ path: 'apps/auris-bridge/.output/chrome-mv3/messaging.js' });
    const editor = page.locator('[aria-label=Message]');
    const draft = () => editor.evaluate((e) => e.value ?? e.innerText);
    const checks = () => page.evaluate(() => window.out.filter((m) => m.type === 'check').length);
    const overlay = page.locator('html > div');
    await page.locator('input').fill('unrelated');
    await page.waitForTimeout(800);
    expect(await checks()).toBe(0);
    const original = 'Finish your work, moron.';
    await editor.fill(original);
    await expect.poll(checks).toBe(1);
    await editor.fill('હેલો नमस्ते');
    await page.waitForTimeout(1050);
    expect(await draft()).toBe('હેલો नमस्ते');
    await expect(overlay).toHaveCount(0);
    await editor.dispatchEvent('compositionstart');
    await editor.fill('अधूरा');
    await page.waitForTimeout(900);
    expect(await checks()).toBe(2);
    await editor.dispatchEvent('compositionend');
    await editor.fill(original);
    await expect(overlay).toBeVisible();
    await editor.press('Alt+F8');
    await page.keyboard.press('Enter');
    await expect.poll(draft).toBe('Please finish your work.');
    await expect
      .poll(() => page.evaluate(() => window.out.at(-1)?.outcome))
      .toBe('suggestion_accepted');
    await editor.press('Alt+F8');
    await page.keyboard.press('Enter');
    await expect.poll(draft).toBe(original);
    await expect(overlay).toHaveCount(0);
    await editor.fill('new');
    await editor.fill(original);
    await expect(overlay).toBeVisible();
    await page.evaluate(() => history.pushState({}, '', '/outside'));
    await expect(overlay).toHaveCount(0);
    await page.evaluate((url) => history.pushState({}, '', url), url);
    await editor.evaluate((node) => node.replaceWith(node.cloneNode(false)));
    await editor.fill('New thread');
    await editor.fill(original);
    await expect(overlay).toBeVisible();
    await page.evaluate(() => window.stopPort());
    await expect(overlay).toHaveCount(0);
    const stopped = await checks();
    await editor.fill('After revocation');
    await page.waitForTimeout(850);
    expect(await checks()).toBe(stopped);
    await page.close();
    console.log('PASS fixture', url);
  }
} finally {
  await browser.close();
}
