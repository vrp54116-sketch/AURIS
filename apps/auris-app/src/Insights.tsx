import { useCallback, useEffect, useRef, useState } from 'react';
import { AurisArt, GlassDateReel, GlassTabs } from '@auris/ui';
import { request, type Family, type Summary } from './hub';
import { GuardianLessons } from './Stories';

const OUTCOME_LABELS: Record<string, string> = {
  draft_flagged: 'Draft flagged',
  suggestion_accepted: 'Suggestion accepted',
  suggestion_dismissed: 'Suggestion dismissed',
  confirmed_sent: 'Confirmed sent by you',
  unknown: 'Unknown outcome',
};
const PLATFORM_LABELS: Record<string, string> = {
  chat_lab: 'Chat Lab',
  discord: 'Discord Web',
  whatsapp: 'WhatsApp Web',
  instagram: 'Instagram Direct',
  manual: 'Manual check in AURIS',
};
const SAFETY_LABELS: Record<string, string> = {
  safe: 'Looks respectful',
  insult: 'Insult wording',
  exclusion: 'Exclusion wording',
  harassment: 'Harassment wording',
  threat: 'Threat wording',
  distress: 'Distress wording',
  uncertain: 'Uncertain',
};

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDays(value: string, days: number) {
  const d = new Date(value + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function weekBounds(end: string) {
  // Monday-start week containing `end`.
  const d = new Date(end + 'T12:00:00');
  const dow = (d.getDay() + 6) % 7; // Mon=0
  const start = addDays(end, -dow);
  return { start, end: addDays(start, 6) };
}

type Range = { start: string; end: string; granularity: 'day' | 'week' };

function BucketRow({ bucket, flags }: { bucket: Summary['buckets'][number]; flags: Summary['breakdowns_shared'] }) {
  const label = bucket.week_start
    ? `Week starting ${bucket.week_start}`
    : `${bucket.start}`;
  if (bucket.suppressed)
    return (
      <li>
        <strong>{label}</strong> · Too few recorded events to show safely. Counts under five are
        hidden so a small group cannot be singled out.
      </li>
    );
  const parts: string[] = [];
  const fmt = (map: Record<string, number> | null | undefined, labels: Record<string, string>) =>
    map
      ? Object.entries(map)
          .map(([k, v]) => `${labels[k] ?? k}: ${v}`)
          .join(' · ')
      : null;
  if (flags.outcomes && bucket.by_outcome) parts.push(fmt(bucket.by_outcome, OUTCOME_LABELS) ?? '');
  if (flags.platform && bucket.by_platform) parts.push(fmt(bucket.by_platform, PLATFORM_LABELS) ?? '');
  if (flags.direction && bucket.by_direction)
    parts.push(
      Object.entries(bucket.by_direction)
        .map(([k, v]) => `${k === 'incoming' ? 'Messages you received' : 'Your drafts'}: ${v}`)
        .join(' · '),
    );
  if (flags.safety && bucket.by_safety) parts.push(fmt(bucket.by_safety, SAFETY_LABELS) ?? '');
  return (
    <li>
      <strong>{label}</strong> · {bucket.total} recorded events
      {parts.filter(Boolean).length ? <> — {parts.filter(Boolean).join(' — ')}</> : null}
    </li>
  );
}

function shortPeriodLabel(b: Summary['buckets'][number]) {
  const raw = b.week_start ?? b.start;
  return raw.length >= 10 ? raw.slice(5) : raw;
}

function Chart({ buckets }: { buckets: Summary['buckets'] }) {
  const visible = buckets.filter((b) => typeof b.total === 'number');
  const max = Math.max(1, ...visible.map((b) => b.total ?? 0));
  const isWeekly = buckets.some((b) => Boolean(b.week_start));
  return (
    <div className="auris-chart-card">
      <div className="auris-chart-head">
        <h3>Recorded events</h3>
        <small>{isWeekly ? 'By week' : 'By day'} · counts per period</small>
      </div>
      <div className="auris-chart" role="img" aria-label={`Bar chart showing ${buckets.length} ${isWeekly ? 'weekly' : 'daily'} periods`}>
        {buckets.map((b, i) => (
          <div key={i} className="auris-bar-col" title={b.suppressed ? 'Hidden (fewer than five)' : `${shortPeriodLabel(b)}: ${b.total} recorded events`}>
            <span className="auris-bar-val">{b.suppressed ? '<5' : (b.total ?? 0)}</span>
            <span
              className={b.suppressed ? 'auris-bar auris-bar--suppressed' : 'auris-bar'}
              style={{
                height: b.suppressed ? '18%' : `${Math.max(10, Math.round(((b.total ?? 0) / max) * 82))}%`,
                animationDelay: `${Math.min(i * 50, 400)}ms`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="auris-chart-labels" aria-hidden>
        {buckets.map((b, i) => (
          <span key={i} className="auris-chart-label">
            {shortPeriodLabel(b)}
          </span>
        ))}
      </div>
    </div>
  );
}

function SummaryView({
  summary,
  extra,
}: {
  summary: Summary;
  extra?: React.ReactNode;
}) {
  const allZero = summary.buckets.every((b) => b.suppressed || b.total === 0);
  return (
    <>
      <p>
        <small>
          {summary.denominator} {summary.retention}
        </small>
      </p>
      {summary.protection && (
        <article>
          <h3>Protection status</h3>
          <p>
            {summary.protection.state === 'active'
              ? 'Active'
              : summary.protection.state === 'paused'
                ? 'Paused'
                : summary.protection.state === 'incompatible'
                  ? 'Incompatible version'
                  : summary.protection.state === 'never_seen'
                    ? 'Never seen'
                    : 'Last seen / unknown'}
            {summary.protection.last_seen
              ? ` · Last heartbeat ${new Date(summary.protection.last_seen).toLocaleString()}`
              : ' · No heartbeat recorded yet'}
            {summary.protection.last_change_type
              ? ` · Last change: ${summary.protection.last_change_type}${summary.protection.last_change_at ? ` (${new Date(summary.protection.last_change_at).toLocaleString()})` : ''}`
              : ''}
            {summary.protection.version ? ` · Bridge ${summary.protection.version}` : ''}
          </p>
          <p>
            <small>{summary.protection.note}</small>
          </p>
        </article>
      )}
      {extra}
      {allZero ? (
        <p>
          No recorded events in this period yet. Events appear here only when activity recording is
          on and a check or choice was recorded. This page never shows message text.
        </p>
      ) : (
        <>
          <Chart buckets={summary.buckets} />
          <ul className="auris-history-list">
            {summary.buckets.map((b, i) => (
              <BucketRow key={i} bucket={b} flags={summary.breakdowns_shared} />
            ))}
          </ul>
        </>
      )}
      <p>
        <small>
          AURIS does not watch everything you do, and these totals are not a score. They count only
          checks and choices you recorded with recording on. Nothing here labels you good or bad,
          and nothing is inferred about your feelings or personality.
        </small>
      </p>
    </>
  );
}

function usePolling<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const alive = useRef(true);
  const loadRef = useRef(load);
  loadRef.current = load;
  const refresh = useCallback(async () => {
    try {
      const next = await loadRef.current();
      if (!alive.current) return;
      setData(next);
      setError('');
      setOffline(false);
    } catch (e) {
      if (!alive.current) return;
      setOffline(true);
      setError(e instanceof Error ? e.message : 'Could not reach the Mac Hub.');
    }

  }, deps);
  useEffect(() => {
    alive.current = true;
    void refresh();
    const t = setInterval(() => void refresh(), 5000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive.current = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };

  }, [refresh]);
  return { data, error, offline, refresh };
}

function RangeControls({
  range,
  change,
}: {
  range: Range;
  change: (r: Range) => void;
}) {
  return (
    <div className="auris-range-controls">
      <GlassTabs
        size="lg"
        aria-label="Time grouping"
        value={range.granularity}
        onValueChange={(g) => change({ ...range, granularity: g as 'day' | 'week' })}
        options={[
          { value: 'week', label: 'By week' },
          { value: 'day', label: 'By day' },
        ]}
      />
      <div className="auris-date-reels">
        <div className="auris-date-group">
          <span className="auris-date-label">Start date</span>
          <GlassDateReel
            mode="date"
            intro={false}
            aria-label="Start date"
            value={range.start}
            max={range.end}
            min={addDays(range.end, -366)}
            onValueChange={(v) => v && change({ ...range, start: v })}
          />
        </div>
        <div className="auris-date-group">
          <span className="auris-date-label">End date</span>
          <GlassDateReel
            mode="date"
            intro={false}
            aria-label="End date"
            value={range.end}
            min={range.start}
            max={localToday()}
            onValueChange={(v) =>
              v && change({ ...range, granularity: range.granularity, end: v })
            }
          />
        </div>
      </div>
      <div className="actions">
        <button
          className="secondary"
          onClick={() => {
            const end = localToday();
            change({ start: weekBounds(end).start, end, granularity: 'week' });
          }}
        >
          This week
        </button>
        <button
          className="secondary"
          onClick={() => {
            const end = localToday();
            const start = addDays(end, -29);
            change({ start, end, granularity: 'day' });
          }}
        >
          Last 30 days
        </button>
      </div>
    </div>
  );
}

export function StudentInsights() {
  const today = localToday();
  const initial = weekBounds(today);
  const [range, setRange] = useState<Range>({
    start: initial.start,
    end: today,
    granularity: 'week',
  });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const qs = `start=${range.start}&end=${range.end}&granularity=${range.granularity}&timezone=${encodeURIComponent(tz)}`;
  const { data, error, offline } = usePolling(() => request<Summary>('insights?' + qs), [qs]);
  if (offline && !data)
    return (
      <article className="auris-empty">
        <AurisArt kind="insights" />
        <h2>Insights unavailable offline</h2>
        <p>
          The Mac Hub is not reachable, so your recorded totals cannot load right now. Nothing is
          shown from memory, and no numbers are invented. Reconnecting refreshes automatically.
        </p>
        <p role="alert">{error}</p>
      </article>
    );
  if (!data) return <p>Loading your recorded totals…</p>;
  return (
    <>
      {offline && <p role="alert">Connection lost — showing the last loaded totals.</p>}
      <RangeControls range={range} change={setRange} />
      <SummaryView summary={data} />
      <p>
        <small>
          You see exactly what any linked guardian can see, plus your own full breakdowns. Turn
          recording or a link’s sharing off any time in Settings or Family — sharing stops at
          once and earlier periods stay hidden.
        </small>
      </p>
    </>
  );
}

export function GuardianSpace() {
  const [links, setLinks] = useState<Family[]>();
  const [selected, setSelected] = useState<string>();
  const today = localToday();
  const initial = weekBounds(today);
  const [range, setRange] = useState<Range>({
    start: initial.start,
    end: today,
    granularity: 'week',
  });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const loadLinks = useCallback(async () => {
    try {
      const rows = await request<Family[]>('family');
      setLinks(rows);
      const linked = rows.find((r) => r.linked);
      if (linked) setSelected(linked.id);
    } catch {
      setLinks([]);
    }
  }, []);
  useEffect(() => {
    void loadLinks();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadLinks();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadLinks]);
  const qs = selected
    ? `family/${selected}/summary?start=${range.start}&end=${range.end}&granularity=${range.granularity}&timezone=${encodeURIComponent(tz)}`
    : '';
  const { data, error, offline } = usePolling<Summary | undefined>(
    () => (qs ? request<Summary>(qs) : Promise.resolve(undefined)),
    [qs],
  );
  const linked = (links ?? []).filter((l) => l.linked);
  if (!links) return <p>Loading linked students…</p>;
  if (!linked.length)
    return (
      <article className="auris-empty">
        <AurisArt kind="family" />
        <h2>No linked student yet</h2>
        <p>
          Family summaries appear only after a student confirms a link with you and chooses to
          share. You cannot turn sharing on yourself, and nothing is monitored unless the student
          has recording and sharing on.
        </p>
      </article>
    );
  return (
    <>
      {linked.length > 1 && (
        <GlassTabs
          size="lg"
          aria-label="Choose student"
          value={selected ?? ''}
          onValueChange={setSelected}
          options={linked.map((l) => ({ value: l.id, label: l.name }))}
        />
      )}
      {linked.length === 1 && <p>Linked student: {linked[0]!.name}</p>}
      <RangeControls range={range} change={setRange} />
      {offline && !data ? (
        <p role="alert">Mac Hub unreachable — no totals shown while offline. {error}</p>
      ) : !data ? (
        <p>Loading shared totals…</p>
      ) : (
        <>
          {offline && <p role="alert">Connection lost — showing the last loaded totals.</p>}
          <SummaryView summary={data} />
        </>
      )}
      <p>
        <small>
          Counts under five in a period are hidden. You see only the breakdowns this student chose
          to share on this link. AURIS never shows message text, names of people messaged, websites
          visited or screenshots, and it does not monitor everything.
        </small>
      </p>
      {selected && <GuardianLessons linkId={selected} />}
    </>
  );
}
