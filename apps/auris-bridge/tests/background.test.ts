import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
describe('@auris/bridge skeleton', () => {
  it('background declares no pairing/collection behaviour yet', () => {
    const src = fs.readFileSync(new URL('../entrypoints/background.ts', import.meta.url), 'utf8');
    expect(src).toContain('paired: false');
    expect(src).not.toContain('fetch(');
  });
});
