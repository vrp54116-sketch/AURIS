// Stage 10 live proof: disposable hub (AURIS_TEST_LAB=1 bridge_server) +
// real local auris-qwen generation for novel themes. Synthetic accounts only.
import { randomBytes } from 'node:crypto';

const origin = 'http://127.0.0.1:48731';
const headers = { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:5173' };

async function api(method, path, body, token) {
  const t0 = Date.now();
  const res = await fetch(`${origin}/v1/${path}`, {
    method,
    headers: { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json, ms: Date.now() - t0 };
}

const uname = 'live10_' + randomBytes(3).toString('hex');
let r = await api('POST', 'register', {
  username: uname, password: 'test-only passphrase-10', role: 'student',
  consent: true, grade: '7',
});
if (r.status !== 201) { console.error('register failed', r.status, JSON.stringify(r.json)); process.exit(1); }
const token = r.json.token;
console.log('registered student (synthetic)');

r = await api('GET', 'stories/suggest', null, token);
console.log(`suggest(empty history): ${r.status} suggested=${r.json.suggested} :: ${r.json.explanation}`);

for (const theme of ['checking before forwarding', 'joining a group']) {
  r = await api('POST', 'stories/generate', { consent: true, theme, language: 'en' }, token);
  console.log(`generate "${theme}": HTTP ${r.status} in ${r.ms}ms`);
  if (r.status === 200) {
    const s = r.json;
    console.log(`  title: ${s.title}`);
    console.log(`  scenes: ${s.scenes.length}, choices per scene: ${s.scenes.map(x => x.choices.length).join(',')}`);
    console.log(`  scene1 choices: ${s.scenes[0].choices.map(c => `${c.id}=${c.text}`).join(' | ')}`);
    console.log(`  reflection: ${s.reflection.slice(0, 110)}…`);
    console.log(`  next_step: ${s.next_step}`);
    const save = await api('POST', 'stories', { story: s, choices: [], completed: false }, token);
    console.log(`  save: HTTP ${save.status} id=${save.json.id || ''}`);
    r._savedId = save.json.id;
  } else {
    console.log(`  body: ${JSON.stringify(r.json).slice(0, 300)}`);
  }
}

// Hindi smoke (smaller: max 1 retry is inside server? just report)
r = await api('POST', 'stories/generate', { consent: true, theme: 'empathy', language: 'hi' }, token);
console.log(`generate empathy/hi: HTTP ${r.status} in ${r.ms}ms`);
if (r.status === 200) console.log(`  title(hi): ${r.json.title}\n  intro(hi): ${r.json.introduction.slice(0, 120)}…`);

r = await api('GET', 'stories', null, token);
console.log(`list saved: HTTP ${r.status} count=${Array.isArray(r.json) ? r.json.length : '?'}`);
console.log('DONE');
