import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
function check(label, cmd, args = ['--version']) {
  try {
    const out = execFileSync(cmd, args, { encoding: 'utf8' }).trim().split('\n')[0];
    console.log(`OK   ${label}: ${out}`);
  } catch {
    failures += 1;
    console.log(`FAIL ${label}: not found or failed (${cmd} ${args.join(' ')})`);
  }
}
check('node', 'node');
check('pnpm', 'pnpm');
check('python3', 'python3');
check('rustc', 'rustc');
check('cargo', 'cargo');
check('git', 'git');
check('ollama', 'ollama');
// Java prints version to stderr; execFileSync still returns stdout only, so probe separately.
try { console.log(`OK   java: ${execFileSync('java', ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim() || '(present)'}`); }
catch (e) { try { console.log(`OK   java: ${String(e.stderr || '').trim().split('\n')[0]}`); } catch { failures += 1; console.log('FAIL java: not found'); } }

const gguf = join(root, 'models', 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf');
if (existsSync(gguf)) console.log(`OK   model GGUF: ${statSync(gguf).size} bytes at models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf (path relative to repo root)`);
else { failures += 1; console.log('FAIL model GGUF missing at models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf'); }
console.log(process.env.ANDROID_HOME ? `OK   ANDROID_HOME=${process.env.ANDROID_HOME}` : 'WARN ANDROID_HOME unset (SDK root is a Stage 11 config decision; see docs/ENVIRONMENT_INVENTORY.md)');
process.exit(failures ? 1 : 0);
