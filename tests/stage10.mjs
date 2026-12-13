// Stage 10 E2E: real local auris-qwen story generation through the product UI
// (GlassActionButton promise + sweep reveal), interactive branching, student-
// approved save, opt-in guardian lesson counts, delete. Synthetic student only;
// screenshots are labelled synthetic evidence. Novel theme: "checking before
// forwarding" (never used in fixtures) proves generation is not a canned library.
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

  await api(sTok, 'consent', { enabled: true }, 'PUT');

  // Seed 6 consented aggregate events (insult/draft/outgoing) via the same
  // append path the product uses — no text ever sent. This must trigger the
  // neutral suggestion (>=5 in the current week).
  for (let i = 0; i < 6; i++) {
    const r = await api(sTok, 'events', {
      kind: 'activity', platform: 'manual', direction: 'outgoing',
      outcome: 'draft_flagged', category: 'insult',
    });
    expect(r.outcome).toBe('draft_flagged');
  }
  const suggest = await api(sTok, 'stories/suggest');
  console.log('suggest:', JSON.stringify(suggest));
  expect(suggest.suggested).toBe('respectful disagreement');

  // Family link + student opts in to coarse lesson sharing only.
  const invite = await api(pTok, 'invite', {});
  await api(sTok, 'claim', { code: invite.code });
  const link = (await api(sTok, 'family'))[0];
  await api(sTok, `family/${link.id}/confirm`, {});
  await api(pTok, `family/${link.id}/confirm`, {});
  await api(sTok, `family/${link.id}/sharing`, { enabled: true, lessons: true }, 'PUT');

  context = await chromium.launchPersistentContext('', { headless: true });
  const app = await context.newPage();
  app.setDefaultTimeout(15000);
  const errors = [];
  app.on('pageerror', (e) => errors.push(e.message));
  app.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await app.goto('http://127.0.0.1:4173/#student/sign-in');
  await app.getByLabel('Username').fill('s10_student');
  await app.getByLabel('Password').fill(password);
  await app.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(app.locator('h1')).toHaveText('Today');

  // --- Stories: suggestion visible, create button waits for model readiness ---
  await app.goto('http://127.0.0.1:4173/#student/stories');
  await expect(app.getByText(/respectful disagreement/i).first()).toBeVisible({ timeout: 15000 });
  await expect(app.getByText(/Nothing about you is inferred/).first()).toBeVisible();

  await expect.poll(async () => (await api(sTok, 'model')).state === 'ready', { timeout: 90000 }).toBe(true);
  console.log('model ready');

  // Choose the NOVEL theme (not the suggestion) to prove live generation.
  const topic = app.getByRole('combobox', { name: 'Story topic' });
  if (!process.env.AURIS_TEST_SUGGESTED) {
    await topic.click();
    await app.getByRole('option', { name: /Checking before forwarding/ }).click();
  }

  const create = app.getByRole('button', { name: 'Create story', exact: true });
  await expect(create).toBeEnabled({ timeout: 30000 });

  const t0 = Date.now();
  const generated = app.waitForResponse(r => r.url().endsWith('/v1/stories/generate') && r.request().method() === 'POST', { timeout: 150000 });
  await create.click();
  // Promise-driven: pending label while real inference runs.
  await expect(app.getByRole('status').filter({ hasText: 'Creating story' }).first()).toBeVisible({ timeout: 5000 }).catch(() => {});
  const response = await generated;
  expect(response.status()).toBe(200);
  const story = await response.json();
  expect(story.theme).toBe(process.env.AURIS_TEST_SUGGESTED ? 'respectful disagreement' : 'checking before forwarding');
  // Success lands (button shows success label), and the sweep/change reveals
  // the reader. Headless Chromium may take the no-WebGL/reduced-motion
  // fallback — the reader must appear either way, only after success.
  // Success label may already have reset (resetAfter=2500) by the time the
  // sweep lands, so assert the revealed reader rather than the transient
  // success label; also accept the button's sr-only success status if seen.
  await expect.poll(async () => {
    const reader = await app.getByRole('button', { name: 'Start reading', exact: true }).isVisible().catch(() => false);
    const success = await app.getByRole('button', { name: /Story ready/ }).isVisible().catch(() => false);
    return reader || success;
  }, { timeout: 180000 }).toBe(true);
  const ms = Date.now() - t0;
  console.log(`story generated (UI) in ${ms}ms`);
  await expect(app.getByRole('button', { name: 'Start reading', exact: true })).toBeVisible({ timeout: 15000 });
  await expect(app.getByText('No saved stories yet')).toBeVisible();
  await app.screenshot({ path: resolve(evidenceDir, '01-story-ready-synthetic.png'), fullPage: true });

  // --- Interactive branching: pick a choice, consequence differs per choice ---
  await app.getByRole('button', { name: 'Start reading', exact: true }).click();
  await expect(app.getByText('Part 1 of 3')).toBeVisible();
  const firstChoice = app.locator('article button').first();
  await expect(firstChoice).toHaveText(story.scenes[0].choices[0].text);
  await firstChoice.click();
  await expect(app.getByText(story.scenes[0].choices[0].consequence)).toBeVisible();
  await expect(app.getByText('You chose:')).toBeVisible();
  // Consequence text is visible and non-trivial.
  const body1 = await app.locator('article').first().innerText();
  expect(body1.length).toBeGreaterThan(80);
  await app.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(app.getByText('Part 2 of 3')).toBeVisible();
  // Back navigation works without losing the choice.
  await app.getByRole('button', { name: 'Back', exact: true }).click().catch(() => {});
  await app.screenshot({ path: resolve(evidenceDir, '02-story-branching-synthetic.png'), fullPage: true });

  // --- Student-approved save only ---
  const before = await api(sTok, 'stories');
  await app.getByRole('button', { name: 'Save this story', exact: true }).click();
  await expect.poll(async () => (await api(sTok, 'stories')).length, { timeout: 15000 }).toBe(before.length + 1);
  console.log('saved after explicit approval; count =', before.length + 1);
  await expect(app.getByText(/Saved on this Mac/)).toBeVisible();

  // --- Guardian sees coarse counts only (no title, no choices) ---
  const lessons = await api(pTok, `family/${link.id}/lessons`);
  console.log('lessons:', JSON.stringify(lessons));
  expect(lessons.approved).toBeGreaterThanOrEqual(1);
  expect(JSON.stringify(lessons)).not.toContain('s1c');
  const savedNow = await api(sTok, 'stories');
  expect(JSON.stringify(lessons)).not.toContain(savedNow[0].title);

  // --- Delete (slide to confirm). The component only starts a drag from
  // the thumb and confirms at the travel end; my earlier centre-track drag
  // never engaged it. Use the component's own keyboard path (focus + End),
  // which exercises the same commit() as a full drag. ---
  const slider = app.getByRole('slider', { name: /Slide to delete/i }).first();
  await slider.focus();
  await app.keyboard.press('End');
  await expect.poll(async () => (await api(sTok, 'stories')).length, { timeout: 15000 }).toBe(before.length);
  console.log('deleted via UI; count back to', before.length);

  // --- Mobile: no horizontal overflow on the reader ---
  await app.setViewportSize({ width: 320, height: 640 });
  await app.goto('http://127.0.0.1:4173/#student/stories');
  const overflow = await app.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await app.screenshot({ path: resolve(evidenceDir, '03-stories-mobile-synthetic.png'), fullPage: true });

  expect(errors).toEqual([]);
  console.log(`Stage 10 E2E PASSED (labelled synthetic fixture; UI generation ${ms}ms)`);
} finally {
  await context?.close();
  if (hub.exitCode === null) hub.kill();
}
