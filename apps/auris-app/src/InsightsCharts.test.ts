import { describe, expect, it } from 'vitest';
import { aggregateMetrics } from './InsightsCharts';
import type { Bucket } from './hub';

describe('InsightsCharts aggregateMetrics', () => {
  it('computes exact denominators and distinguishes zero responses from 0% rate', () => {
    const buckets: Bucket[] = [
      {
        start: '2026-12-07',
        end: '2026-12-13',
        week_start: '2026-12-07',
        total: 8,
        suppressed: false,
        by_outcome: {
          draft_flagged: 5,
          suggestion_accepted: 3,
          suggestion_dismissed: 1,
          unknown: 1,
        },
        by_platform: { chat_lab: 6, manual: 2 },
        by_direction: { outgoing: 7, incoming: 1 },
        by_safety: { insult: 4, exclusion: 1, safe: 3 },
      },
    ];
    const m = aggregateMetrics(buckets);
    expect(m.totalEvents).toBe(8);
    expect(m.flagged).toBe(5);
    expect(m.accepted).toBe(3);
    expect(m.dismissed).toBe(1);
    expect(m.responsesCount).toBe(4);
    expect(m.suggestionsOffered).toBe(5);
    expect(m.acceptanceRate).toBe(75);
    expect(m.platforms).toEqual({ chat_lab: 6, manual: 2 });
    expect(m.safety).toEqual({ insult: 4, exclusion: 1, safe: 3 });
  });

  it('returns null acceptanceRate when no suggestion responses exist and skips suppressed buckets', () => {
    const buckets: Bucket[] = [
      {
        start: '2026-12-01',
        end: '2026-12-06',
        week_start: null,
        total: null,
        suppressed: true,
        by_outcome: null,
        by_platform: null,
        by_direction: null,
        by_safety: null,
      },
      {
        start: '2026-12-07',
        end: '2026-12-07',
        week_start: null,
        total: 2,
        suppressed: false,
        by_outcome: { unknown: 2 },
        by_platform: { manual: 2 },
        by_direction: { incoming: 2 },
        by_safety: { safe: 2 },
      },
    ];
    const m = aggregateMetrics(buckets);
    expect(m.totalEvents).toBe(2);
    expect(m.suppressedCount).toBe(1);
    expect(m.responsesCount).toBe(0);
    expect(m.acceptanceRate).toBeNull();
  });
});
