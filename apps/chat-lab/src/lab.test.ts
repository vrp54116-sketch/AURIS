import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
it('keeps synthetic chat local and leaves analysis to the extension', () => {
  const source = readFileSync(new URL('./main.tsx', import.meta.url), 'utf8');
  expect(source).toContain('Synthetic test environment');
  expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB|fetch\(|WebSocket|console\./);
});
