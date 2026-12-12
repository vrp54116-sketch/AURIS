import { describe, expect, it } from 'vitest';
import { AURIS_CONTRACTS_STAGE } from './index.js';
describe('@auris/contracts', () => {
  it('exports the Stage 01 prep marker', () => {
    expect(AURIS_CONTRACTS_STAGE).toBe('01-prep');
  });
});
