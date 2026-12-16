import { describe, expect, it } from 'vitest';
import { normalizeRoute } from '@/router';
import { PRODUCT_CLAIMS } from '@/data/claims';
import releases from '@/data/releases.json';

describe('auris-website routing and data integrity', () => {
  it('resolves all public routes cleanly and rejects unknown paths', () => {
    expect(normalizeRoute('/')).toBe('/');
    expect(normalizeRoute('/present/')).toBe('/present');
    expect(normalizeRoute('/download')).toBe('/download');
    expect(normalizeRoute('/details')).toBe('/details');
    expect(normalizeRoute('/credits')).toBe('/credits');
    expect(normalizeRoute('/unknown-path')).toBe('/404');
  });

  it('keeps release manifest hashes and prevents invented production URLs', () => {
    expect(releases).toHaveLength(3);
    for (const item of releases) {
      expect(item.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(item.downloadUrl).toBeNull();
    }
  });

  it('keeps claims manifest grounded and complete', () => {
    expect(PRODUCT_CLAIMS.length).toBeGreaterThanOrEqual(7);
    expect(PRODUCT_CLAIMS.some((c) => c.id === 'competition-status' && c.status === 'intended')).toBe(true);
  });
});
