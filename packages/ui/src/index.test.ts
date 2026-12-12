import { describe, expect, it } from 'vitest';
import { AURIS_UI_STAGE } from './index.js';
describe('@auris/ui', () => {
  it('is the Stage 01 prep placeholder (Liquid Glass lands in Stage 02)', () => {
    expect(AURIS_UI_STAGE).toBe('01-prep');
  });
});
