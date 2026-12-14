import { useCallback, useEffect, useRef, useState } from 'react';
import { AurisArt, GlassButton, GlassDateReel, GlassTabs, StoryCoverArt } from '@auris/ui';
import {
  request,
  type Family,
  type HelpRequest,
  type StoryMeta,
  type StorySuggest,
  type StoryTheme,
  type Summary,
} from './hub';
import { GuardianLessons } from './Stories';
import { THEME_LABELS } from './StoryReader';
import {
  ActivityTrendChart,
  aggregateMetrics,
  BreakdownBarChart,
  CircularProgressRing,
  OutcomesDonutChart,
} from './InsightsCharts';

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

const DIRECTION_LABELS: Record<string, string> = {
  outgoing: 'Your drafts',
  incoming: 'Messages received',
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
  const d = new Date(end + 'T12:00:00');
  const dow = (d.getDay() + 6) % 7;
  const start = addDays(end, -dow);
  return { start, end: addDays(start, 6) };
}

type Range = { start: string; end: string; granularity: 'day' | 'week'; preset: 'week' | '7d' | '30d' | 'custom' };

function protectionLabel(state: NonNullable<Summary['protection']>['state']) {
  switch (state) {
    case 'active':
      return { text: 'Active', tone: 'auris-pill--active' };
    case 'paused':
      return { text: 'Paused', tone: 'auris-pill--paused' };
    case 'incompatible':
      return { text: 'Incompatible version', tone: 'auris-pill--error' };
    case 'never_seen':
      return { text: 'Never seen', tone: '' };
    default:
      return { text: 'Last seen / unknown', tone: 'auris-pill--unknown' };
  }
}

function ProtectionCard({ protection }: { protection: NonNullable<Summary['protection']> }) {
  const badge = protectionLabel(protection.state);
  return (
    <article className="auris-chart-card">
      <div className="auris-chart-head">
        <h3>Protection status</h3>
        <span className={`auris-pill ${badge.tone}`}>{badge.text}</span>
      </div>
      <p className="auris-protection-meta">
        {protection.last_seen
          ? `Last heartbeat ${new Date(protection.last_seen).toLocaleString()}`
          : 'No browser heartbeat recorded yet'}
        {protection.last_change_type
          ? ` · ${protection.last_change_type}${protection.last_change_at ? ` (${new Date(protection.last_change_at).toLocaleString()})` : ''}`
          : ''}
        {protection.version ? ` · Bridge ${protection.version}` : ''}
      </p>
      <p>
        <small>{protection.note}</small>
      </p>
    </article>
  );
}

function usePolling<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [forbidden, setForbidden] = useState(false);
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
      setForbidden(false);
    } catch (e) {
      if (!alive.current) return;
      const msg = e instanceof Error ? e.message : 'Could not reach the Mac Hub.';
      if (/sharing is off/i.test(msg)) {
        setForbidden(true);
        setOffline(false);
        setError(msg);
      } else {
        setOffline(true);
        setForbidden(false);
        setError(msg);
      }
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
  return { data, error, offline, forbidden, refresh };
}

function RangeControls({
  range,
  change,
}: {
  range: Range;
  change: (r: Range) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);

  return (
    <div className="auris-range-controls">
      <div className="auris-period-bar">
        <div className="actions" role="group" aria-label="Time period">
          <button
            type="button"
            className={range.preset === 'week' ? 'primary' : 'secondary'}
            onClick={() => {
              const end = localToday();
              change({ start: weekBounds(end).start, end, granularity: 'week', preset: 'week' });
            }}
          >
            This week
          </button>
          <button
            type="button"
            className={range.preset === '7d' ? 'primary' : 'secondary'}
            onClick={() => {
              const end = localToday();
              change({ start: addDays(end, -6), end, granularity: 'day', preset: '7d' });
            }}
          >
            Last 7 days
          </button>
          <button
            type="button"
            className={range.preset === '30d' ? 'primary' : 'secondary'}
            onClick={() => {
              const end = localToday();
              change({ start: addDays(end, -29), end, granularity: 'day', preset: '30d' });
            }}
          >
            Last 30 days
          </button>
          <button
            type="button"
            className={customOpen ? 'primary' : 'secondary'}
            aria-expanded={customOpen}
            onClick={() => setCustomOpen((o) => !o)}
          >
            Custom dates
          </button>
        </div>

        <GlassTabs
          size="lg"
          aria-label="Time grouping"
          value={range.granularity}
          onValueChange={(g) =>
            change({ ...range, granularity: g as 'day' | 'week', preset: range.preset })
          }
          options={[
            { value: 'week', label: 'By week' },
            { value: 'day', label: 'By day' },
          ]}
        />
      </div>

      {customOpen && (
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
              onValueChange={(v) => v && change({ ...range, start: v, preset: 'custom' })}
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
              onValueChange={(v) => v && change({ ...range, end: v, preset: 'custom' })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryDashboard({
  summary,
  isGuardian,
  storiesMeta,
  extraTop,
  extraBottom,
}: {
  summary: Summary;
  isGuardian: boolean;
  storiesMeta?: StoryMeta[];
  extraTop?: React.ReactNode;
  extraBottom?: React.ReactNode;
}) {
  const m = aggregateMetrics(summary.buckets);
  const allSuppressed = isGuardian && summary.buckets.length > 0 && summary.buckets.every((b) => b.suppressed);
  const allZero = summary.buckets.every((b) => !b.suppressed && (b.total ?? 0) === 0);
  const isWeekly = summary.buckets.some((b) => Boolean(b.week_start));
  const flags = summary.breakdowns_shared;

  const storiesSaved = storiesMeta?.length ?? 0;
  const storiesDone = storiesMeta?.filter((s) => s.completed).length ?? 0;
  const storyCompletionPct = storiesSaved > 0 ? Math.round((storiesDone / storiesSaved) * 100) : null;

  return (
    <div className="auris-dashboard">
      {extraTop}

      {allSuppressed ? (
        <article className="auris-chart-card">
          <h3>No recorded events in this period yet</h3>
          <p>
            Fewer than {summary.suppression_threshold} shared events (or none) appear in this
            period. In Family Space, counts under {summary.suppression_threshold} are hidden so
            small moments cannot be singled out.
          </p>
        </article>
      ) : allZero ? (
        <article className="auris-chart-card">
          <h3>No recorded events in this period yet</h3>
          <p>
            Events appear here only when activity recording is on and a check or choice was
            recorded. This page never shows message text.
          </p>
        </article>
      ) : (
        <>
          {/* Large key metric cards */}
          <div className="auris-kpi-grid" aria-label="Key metrics">
            <div className="auris-kpi-card">
              <span className="auris-kpi-label">Recorded events</span>
              <strong className="auris-kpi-value">{m.totalEvents}</strong>
              <small className="auris-kpi-sub">
                {summary.start} to {summary.end}
              </small>
            </div>
            <div className="auris-kpi-card">
              <span className="auris-kpi-label">Suggestions offered</span>
              <strong className="auris-kpi-value">
                {!isGuardian || flags.outcomes ? m.suggestionsOffered : 'Not shared'}
              </strong>
              <small className="auris-kpi-sub">
                {!isGuardian || flags.outcomes
                  ? `${m.flagged} flagged · ${m.responsesCount} responses`
                  : 'Controlled by student'}
              </small>
            </div>
            <div className="auris-kpi-card">
              <span className="auris-kpi-label">Alternatives accepted</span>
              <strong className="auris-kpi-value">
                {!isGuardian || flags.outcomes ? m.accepted : 'Not shared'}
              </strong>
              <small className="auris-kpi-sub">
                {!isGuardian || flags.outcomes ? 'Calmer phrasing chosen' : 'Controlled by student'}
              </small>
            </div>
            <div className="auris-kpi-card">
              <span className="auris-kpi-label">Alternatives dismissed</span>
              <strong className="auris-kpi-value">
                {!isGuardian || flags.outcomes ? m.dismissed : 'Not shared'}
              </strong>
              <small className="auris-kpi-sub">
                {!isGuardian || flags.outcomes ? 'Kept own wording or paused' : 'Controlled by student'}
              </small>
            </div>
          </div>

          {/* Circular progress indicators + Activity Trend */}
          <div className="auris-analytics-row">
            {(!isGuardian || flags.outcomes) && (
              <CircularProgressRing
                valuePct={m.acceptanceRate}
                label="Acceptance rate"
                detail={`${m.accepted} of ${m.responsesCount} suggestion responses`}
                emptyLabel="No suggestion responses recorded"
              />
            )}
            {!isGuardian && (
              <CircularProgressRing
                valuePct={storyCompletionPct}
                label="Story completion"
                detail={`${storiesDone} of ${storiesSaved} saved stories finished`}
                emptyLabel="No saved stories yet"
              />
            )}
          </div>

          <ActivityTrendChart buckets={summary.buckets} isWeekly={isWeekly} />

          {/* Breakdown Charts Grid */}
          <div className="auris-charts-grid">
            {!isGuardian || flags.outcomes ? (
              <OutcomesDonutChart outcomes={m.outcomes} />
            ) : (
              <div className="auris-chart-card">
                <h3>Suggestion outcomes</h3>
                <p><small>Not shared by the student on this link.</small></p>
              </div>
            )}

            {!isGuardian || flags.safety ? (
              <BreakdownBarChart
                title="Communication themes"
                subtitle="Categories detected locally"
                data={m.safety}
                labels={SAFETY_LABELS}
                emptyText={
                  isGuardian
                    ? 'Only counts of 5 or more in a category appear when shared.'
                    : 'No communication categories recorded in this period.'
                }
              />
            ) : (
              <div className="auris-chart-card">
                <h3>Communication themes</h3>
                <p><small>Not shared by the student on this link.</small></p>
              </div>
            )}

            {!isGuardian || flags.platform ? (
              <BreakdownBarChart
                title="Protected-platform activity"
                subtitle="Where consented checks occurred"
                data={m.platforms}
                labels={PLATFORM_LABELS}
                emptyText="No platform counts recorded in this period."
              />
            ) : (
              <div className="auris-chart-card">
                <h3>Protected-platform activity</h3>
                <p><small>Not shared by the student on this link.</small></p>
              </div>
            )}

            {!isGuardian || flags.direction ? (
              <BreakdownBarChart
                title="Drafts vs. incoming checks"
                subtitle="Direction of analysed messages"
                data={m.directions}
                labels={DIRECTION_LABELS}
                emptyText="No direction breakdown recorded in this period."
              />
            ) : (
              <div className="auris-chart-card">
                <h3>Drafts vs. incoming checks</h3>
                <p><small>Not shared by the student on this link.</small></p>
              </div>
            )}
          </div>
        </>
      )}

      {extraBottom}

      {summary.protection && <ProtectionCard protection={summary.protection} />}

      <p>
        <small>
          {summary.denominator} {summary.retention} AURIS does not watch everything you do, and
          these counts are never a kindness score or psychological assessment.
        </small>
      </p>
    </div>
  );
}

export function StudentInsights({
  recording = true,
  onOpenRecommendedStory,
}: {
  recording?: boolean;
  onOpenRecommendedStory?: (theme: StoryTheme) => void;
}) {
  const today = localToday();
  const initial = weekBounds(today);
  const [range, setRange] = useState<Range>({
    start: initial.start,
    end: today,
    granularity: 'week',
    preset: 'week',
  });
  const [stories, setStories] = useState<StoryMeta[]>([]);
  const [suggest, setSuggest] = useState<StorySuggest>();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const qs = `start=${range.start}&end=${range.end}&granularity=${range.granularity}&timezone=${encodeURIComponent(tz)}`;
  const { data, error, offline, refresh } = usePolling(() => request<Summary>('insights?' + qs), [qs]);

  useEffect(() => {
    let live = true;
    request<StoryMeta[]>('stories')
      .then((rows) => { if (live) setStories(rows); })
      .catch(() => {});
    request<StorySuggest>(`stories/suggest?timezone=${encodeURIComponent(tz)}`)
      .then((s) => { if (live) setSuggest(s); })
      .catch(() => {});
    return () => { live = false; };
  }, [tz]);

  if (offline && !data) {
    return (
      <article className="auris-empty">
        <AurisArt kind="insights" />
        <h2>Insights unavailable offline</h2>
        <p>
          The Mac Hub is not reachable, so your recorded totals cannot load right now. Nothing is
          shown from memory, and no numbers are invented. Reconnecting refreshes automatically.
        </p>
        <p role="alert">{error}</p>
        <div className="actions">
          <GlassButton size="lg" onClick={() => void refresh()}>
            Retry connection
          </GlassButton>
          <a className="secondary" href="#student/diagnostics">
            Open Hub status
          </a>
        </div>
      </article>
    );
  }
  if (!data) return <p>Loading your recorded totals…</p>;

  const recommended = suggest?.suggested ?? null;

  return (
    <>
      {offline && <p role="alert">Connection lost — showing the last loaded totals.</p>}
      {!recording && (
        <article className="auris-callout">
          <strong>Activity recording is off</strong>
          <p>
            New checks are not saved to your history while recording is off. You can turn recording
            on anytime in <a href="#student/settings">Settings</a>.
          </p>
        </article>
      )}
      <RangeControls range={range} change={setRange} />
      <SummaryDashboard
        summary={data}
        isGuardian={false}
        storiesMeta={stories}
        extraBottom={
          recommended && suggest ? (
            <article className="auris-insights-story-cta">
              <div className="auris-insights-story-art">
                <StoryCoverArt theme={recommended} seed={recommended} variant="thumb" />
              </div>
              <div className="auris-insights-story-copy">
                <div className="auris-recommended-badges">
                  <span className="auris-badge-recommended">Recommended</span>
                  <span className="auris-pill">
                    {suggest.is_starter ? 'Starter pick' : 'From recent patterns'}
                  </span>
                </div>
                <h3>Practice next: {THEME_LABELS[recommended] ?? recommended}</h3>
                <p>{suggest.explanation}</p>
                <div className="actions">
                  <GlassButton
                    size="lg"
                    onClick={() => {
                      if (onOpenRecommendedStory) onOpenRecommendedStory(recommended);
                      else location.hash = '#student/stories';
                    }}
                  >
                    Open in Stories
                  </GlassButton>
                </div>
              </div>
            </article>
          ) : null
        }
      />
      <p>
        <small>
          You see exactly what any linked guardian can see, plus your own full breakdowns. Turn
          recording or a link’s sharing off any time in Settings or Family — sharing stops at once
          and earlier periods stay hidden.
        </small>
      </p>
    </>
  );
}

export function GuardianSpace() {
  const [links, setLinks] = useState<Family[]>();
  const [selected, setSelected] = useState<string>();
  const [help, setHelp] = useState<HelpRequest[]>([]);
  const today = localToday();
  const initial = weekBounds(today);
  const [range, setRange] = useState<Range>({
    start: initial.start,
    end: today,
    granularity: 'week',
    preset: 'week',
  });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const loadLinks = useCallback(async () => {
    try {
      const rows = await request<Family[]>('family');
      setLinks(rows);
      const linked = rows.find((r) => r.linked);
      if (linked) setSelected((prev) => prev ?? linked.id);
      try {
        setHelp(await request<HelpRequest[]>('family/help'));
      } catch {
        setHelp([]);
      }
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
  const { data, error, offline, forbidden, refresh: refreshSummary } = usePolling<Summary | undefined>(
    () => (qs ? request<Summary>(qs) : Promise.resolve(undefined)),
    [qs],
  );
  const linked = (links ?? []).filter((l) => l.linked);
  if (!links) return <p>Loading linked students…</p>;
  if (!linked.length) {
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
  }

  const activeLink = linked.find((l) => l.id === selected) ?? linked[0]!;
  const openHelp = help.filter((h) => h.link_id === activeLink.id && h.status === 'open');
  const sharedChips = [
    activeLink.share_outcomes && 'Outcomes',
    activeLink.share_platform && 'Platforms',
    activeLink.share_direction && 'Direction',
    activeLink.share_safety && 'Themes',
    activeLink.share_lessons && 'Story lessons',
  ].filter(Boolean) as string[];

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

      <article className="auris-chart-card">
        <div className="auris-chart-head">
          <div>
            <h2>{activeLink.name}</h2>
            <small>
              {activeLink.sharing
                ? 'Sharing enabled by student'
                : 'Sharing is currently turned off by the student'}
            </small>
          </div>
          <span className={`auris-pill ${activeLink.sharing ? 'auris-pill--active' : 'auris-pill--paused'}`}>
            {activeLink.sharing ? 'Shared view' : 'Sharing paused'}
          </span>
        </div>
        {sharedChips.length > 0 && (
          <div className="auris-reason-pills" aria-label="Shared categories">
            {sharedChips.map((chip) => (
              <span key={chip} className="auris-reason-chip">
                {chip} shared
              </span>
            ))}
          </div>
        )}
      </article>

      {openHelp.length > 0 && (
        <article className="auris-callout" aria-label="Student help requests">
          <h3>Message from {activeLink.name}</h3>
          {openHelp.map((h) => (
            <p key={h.id}>
              “{h.text}” · <small>{new Date(h.at).toLocaleString()}</small>
            </p>
          ))}
        </article>
      )}

      {selected && <GuardianLessons linkId={selected} />}

      <RangeControls range={range} change={setRange} />

      {forbidden ? (
        <article className="auris-chart-card">
          <h3>Sharing is currently off</h3>
          <p>
            {activeLink.name} has not enabled summary sharing on this link yet (or paused activity
            recording). Summaries appear only when the student opts in.
          </p>
        </article>
      ) : offline && !data ? (
        <article className="auris-chart-card">
          <h3>Mac Hub unreachable</h3>
          <p role="alert">No totals are shown while offline. {error}</p>
          <div className="actions">
            <GlassButton size="lg" onClick={() => { void loadLinks(); void refreshSummary(); }}>
              Retry connection
            </GlassButton>
            <a className="secondary" href="#parent/diagnostics">
              Open Hub status
            </a>
          </div>
        </article>
      ) : !data ? (
        <p>Loading shared totals…</p>
      ) : (
        <>
          {offline && <p role="alert">Connection lost — showing the last loaded totals.</p>}
          <SummaryDashboard summary={data} isGuardian={true} />
        </>
      )}

      <p>
        <small>
          Counts under five in a period are hidden. You see only the breakdowns this student chose
          to share on this link. AURIS never shows message text, names of people messaged, websites
          visited, or screenshots.
        </small>
      </p>
    </>
  );
}
