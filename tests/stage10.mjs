// AURIS 2.0 Stories E2E: real local auris-qwen story generation through the
// product UI (GlassActionButton promise + sweep reveal), intelligent recommendation,
// progressive interactive branching, full-page reader (Expand/Minimise/Resume/
// Escape/Font-size), student-approved save, opt-in guardian lesson counts, delete.
// Synthetic student only; screenshots are labelled synthetic evidence.
import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

const origin = 'http://127.0.0.1:48731';
const evidenceDir = resolve('test-results/stage10');
mkdirSync(evidenceDir, { recursive: true });

const hub = spawn('.venv/bin/python', ['-m', 'tests.bridge_server'], {
  cwd: 'backend',
  env: { ...process.env, AURIS_TEST_LAB: '1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let context;

async function rawApi(token, path, body, method) {
  const res = await fetch(origin + '/v1/' + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://127.0.0.1:5173',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}
async function api(token, path, body, method) {
  const res = await rawApi(token, path, body, method);
  if (!res.ok) throw Error(path + ' ' + res.status + ' ' + (await res.text()).slice(0, 200));
  return res.status === 204 ? undefined : res.json();
}

try {
  await Promise.race([
    once(hub.stdout, 'data'),
    once(hub, 'exit').then(() => { throw Error('Test Hub unavailable'); }),
  ]);

  const password = randomBytes(20).toString('hex');
  const student = await api(null, 'register', {
    username: 's10_student', role: 'student', password, grade: '7', consent: true,
  });
  const sTok = student.token;
  const parent = await api(null, 'register', {
    username: 's10_guardian', role: 'parent', password, consent: true,
  });
  const pTok = parent.token;

  // Before activity: starter recommendation must be transparent (is_starter=true)
  const starter = await api(sTok, 'stories/suggest');
  expect(starter.is_starter).toBe(true);
  expect(starter.suggested).toBeTruthy();

  await api(sTok, 'consent', { enabled: true }, 'PUT');

  // Seed 6 consented aggregate events -> personalised recommendation
  for (let i = 0; i < 6; i++) {
    const r = await api(sTok, 'events', {
      kind: 'activity', platform: 'manual', direction: 'outgoing',
      outcome: 'draft_flagged', category: 'insult',
    });
    expect(r.outcome).toBe('draft_flagged');
  }
  const suggest = await api(sTok, 'stories/suggest');
  console.log('suggest:', JSON.stringify(suggest));
  expect(suggest.suggested).toBe('respectful communication');
  expect(suggest.mode).toBe('personalised');
  expect(suggest.is_starter).toBe(false);

  // Family link + student opts in to coarse lesson sharing only.
  const invite = await api(pTok, 'invite', {});
  await api(sTok, 'claim', { code: invite.code });
  const link = (await api(sTok, 'family'))[0];
  await api(sTok, `family/${link.id}/confirm`, {});
  await api(pTok, `family/${link.id}/confirm`, {});
  await api(sTok, `family/${link.id}/sharing`, { enabled: true, lessons: true }, 'PUT');

  context = await chromium.launchPersistentContext('', { headless: true });
  const app = await context.newPage();
  app.setDefaultTimeout(20000);
  const errors = [];
  app.on('pageerror', (e) => errors.push(e.message));
  app.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await app.goto('http://127.0.0.1:4173/#student/sign-in');
  await app.getByLabel('Username').fill('s10_student');
  await app.getByLabel('Password').fill(password);
  await app.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(app.locator('h1')).toHaveText('Today');

  // --- Stories: auto-selected recommendation + Recommended badge ---
  await app.goto('http://127.0.0.1:4173/#student/stories');
  await expect(app.getByText('Recommended', { exact: true }).first()).toBeVisible({ timeout: 15000 });
  await expect(app.getByText(/Nothing about you is inferred/).first()).toBeVisible();

  await expect.poll(async () => (await api(sTok, 'model')).state === 'ready', { timeout: 90000 }).toBe(true);
  console.log('model ready');

  // Manual override to Digital responsibility
  if (!process.env.AURIS_TEST_SUGGESTED) {
    await app.getByRole('button', { name: /Digital responsibility/i }).click();
  }

  const create = app.getByRole('button', { name: 'Create story', exact: true });
  await expect(create).toBeEnabled({ timeout: 30000 });

  const t0 = Date.now();
  const generated = app.waitForResponse(r => r.url().endsWith('/v1/stories/generate') && r.request().method() === 'POST', { timeout: 150000 });
  await create.click();
  const response = await generated;
  expect(response.status()).toBe(200);
  const story = await response.json();
  expect(story.theme).toBe(process.env.AURIS_TEST_SUGGESTED ? 'respectful communication' : 'digital responsibility');
  expect(story.version).toBe(2);

  await expect(app.getByRole('button', { name: 'Start reading', exact: true })).toBeVisible({ timeout: 25000 });
  const ms = Date.now() - t0;
  console.log(`story generated (UI) in ${ms}ms`);
  await expect(app.getByText('No saved stories yet')).toBeVisible();
  await app.screenshot({ path: resolve(evidenceDir, '01-story-ready-synthetic.png'), fullPage: true });

  // --- Full-page Reader: Expand, Font size, Escape to Minimise, Resume ---
  await app.getByRole('button', { name: 'Expand full page' }).click();
  await expect(app.getByRole('dialog')).toBeVisible();
  await app.getByRole('button', { name: 'Increase text size' }).click();
  await expect(app.getByText('19px')).toBeVisible();
  await app.keyboard.press('Escape');
  await expect(app.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  await app.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(app.getByRole('dialog')).toBeVisible();

  // --- Interactive branching: pick Chapter 1 choice -> progressive Chapter 2 ---
  await app.getByRole('button', { name: 'Start reading', exact: true }).click();
  await expect(app.getByText('Chapter 1 of 3', { exact: true })).toBeVisible();
  const firstChoice = app.locator('.auris-choice-card').first();
  await expect(firstChoice).toContainText(story.nodes.ch1.choices[0].text);
  await firstChoice.click();
  await expect(app.getByText(story.nodes.ch1.choices[0].consequence)).toBeVisible();
  await expect(app.getByText('You chose:')).toBeVisible();

  const ch2Wait = app.waitForResponse(r => r.url().endsWith('/v1/stories/continue') && r.request().method() === 'POST', { timeout: 130000 });
  await app.getByRole('button', { name: /Continue to Chapter 2/ }).click();
  const ch2Res = await ch2Wait;
  expect(ch2Res.status()).toBe(200);
  await expect(app.getByText('Chapter 2 of 3', { exact: true })).toBeVisible({ timeout: 15000 });
  await app.screenshot({ path: resolve(evidenceDir, '02-story-branching-fullscreen-synthetic.png'), fullPage: true });

  // Back navigation returns to Chapter 1 without losing choice
  await app.getByRole('button', { name: 'Back a chapter' }).click();
  await expect(app.getByText('Chapter 1 of 3', { exact: true })).toBeVisible();
  await expect(app.getByText('You chose:')).toBeVisible();

  // Minimise and save to library
  await app.getByRole('button', { name: 'Minimise reader' }).click();
  await app.getByRole('button', { name: 'Show inline' }).click();

  const before = await api(sTok, 'stories');
  await app.getByRole('button', { name: 'Save this story', exact: true }).first().click();
  await expect.poll(async () => (await api(sTok, 'stories')).length, { timeout: 15000 }).toBe(before.length + 1);
  console.log('saved after explicit approval; count =', before.length + 1);

  // Navigate away to Insights -> verify Open in Stories CTA, then sign out & sign back in
  // to verify SQLite reading position + explored branch persistence across session restarts!
  await app.goto('http://127.0.0.1:4173/#student/insights');
  await expect(app.getByRole('button', { name: 'Open in Stories' })).toBeVisible({ timeout: 15000 });
  await app.getByRole('button', { name: 'Open in Stories' }).click();
  await expect(app.locator('h1')).toHaveText('Stories');
  await app.goto('http://127.0.0.1:4173/#student/settings');
  await app.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(app.getByRole('link', { name: 'Sign in' })).toBeVisible({ timeout: 15000 });
  await app.getByRole('link', { name: 'Sign in' }).click();
  await app.getByLabel('Username').fill('s10_student');
  await app.getByLabel('Password').fill(password);
  await app.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(app.locator('h1')).toHaveText('Today', { timeout: 15000 });
  await app.goto('http://127.0.0.1:4173/#student/stories');
  await expect(app.getByRole('heading', { name: 'Continue reading' })).toBeVisible({ timeout: 15000 });
  await expect(app.getByText('19px')).toHaveCount(0); // font size persisted in SQLite, opens when Resume clicked
  await app.getByRole('button', { name: 'Resume', exact: true }).first().click();
  await expect(app.getByText('19px')).toBeVisible({ timeout: 10000 });
  await app.getByRole('button', { name: 'Expand full page' }).click();
  await app.getByRole('button', { name: 'Minimise reader' }).click();
  await app.getByRole('article', { name: 'Minimised story' }).getByRole('button', { name: 'Close', exact: true }).click();

  // --- Guardian sees coarse counts only (no title, no choices) ---
  const lessons = await api(pTok, `family/${link.id}/lessons`);
  console.log('lessons:', JSON.stringify(lessons));
  expect(lessons.approved).toBeGreaterThanOrEqual(1);
  expect(JSON.stringify(lessons)).not.toContain('c1_');
  const savedNow = await api(sTok, 'stories');
  expect(JSON.stringify(lessons)).not.toContain(savedNow[0].title);

  // --- Delete via slide-to-confirm ---
  const slider = app.getByRole('slider', { name: /Slide to delete/i }).first();
  await slider.focus();
  await app.keyboard.press('End');
  await expect.poll(async () => (await api(sTok, 'stories')).length, { timeout: 15000 }).toBe(before.length);
  console.log('deleted via UI; count back to', before.length);

  // --- Mobile: no horizontal overflow ---
  await app.setViewportSize({ width: 320, height: 640 });
  await app.goto('http://127.0.0.1:4173/#student/stories');
  const overflow = await app.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await app.screenshot({ path: resolve(evidenceDir, '03-stories-mobile-synthetic.png'), fullPage: true });

  expect(errors).toEqual([]);
  console.log(`AURIS 2.0 Stories E2E PASSED (labelled synthetic fixture; UI generation ${ms}ms)`);
} finally {
  await context?.close();
  if (hub.exitCode === null) hub.kill();
}
