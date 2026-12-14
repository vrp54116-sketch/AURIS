import { useId, useState } from 'react';
import type { Summary } from './hub';

export type ComputedMetrics = {
  totalEvents: number;
  visibleTotal: number;
  suppressedCount: number;
  flagged: number;
  accepted: number;
  dismissed: number;
  confirmedSent: number;
  unknownOutcome: number;
  suggestionsOffered: number;
  responsesCount: number;
  acceptanceRate: number | null; // null when denominator === 0
  outcomes: Record<string, number>;
  platforms: Record<string, number>;
  directions: Record<string, number>;
  safety: Record<string, number>;
};

export function aggregateMetrics(buckets: Summary['buckets']): ComputedMetrics {
  let totalEvents = 0;
  let visibleTotal = 0;
  let suppressedCount = 0;
  const outcomes: Record<string, number> = {};
  const platforms: Record<string, number> = {};
  const directions: Record<string, number> = {};
  const safety: Record<string, number> = {};

  for (const b of buckets) {
    if (b.suppressed) {
      suppressedCount += 1;
      continue;
    }
    const t = b.total ?? 0;
    totalEvents += t;
    visibleTotal += t;
    if (b.by_outcome) {
      for (const [k, v] of Object.entries(b.by_outcome)) outcomes[k] = (outcomes[k] ?? 0) + v;
    }
    if (b.by_platform) {
      for (const [k, v] of Object.entries(b.by_platform)) platforms[k] = (platforms[k] ?? 0) + v;
    }
    if (b.by_direction) {
      for (const [k, v] of Object.entries(b.by_direction)) directions[k] = (directions[k] ?? 0) + v;
    }
    if (b.by_safety) {
      for (const [k, v] of Object.entries(b.by_safety)) safety[k] = (safety[k] ?? 0) + v;
    }
  }

  const flagged = outcomes.draft_flagged ?? 0;
  const accepted = outcomes.suggestion_accepted ?? 0;
  const dismissed = outcomes.suggestion_dismissed ?? 0;
  const confirmedSent = outcomes.confirmed_sent ?? 0;
  const unknownOutcome = outcomes.unknown ?? 0;
  const responsesCount = accepted + dismissed;
  const suggestionsOffered = Math.max(flagged, responsesCount);
  const acceptanceRate = responsesCount > 0 ? Math.round((accepted / responsesCount) * 100) : null;

  return {
    totalEvents,
    visibleTotal,
    suppressedCount,
    flagged,
    accepted,
    dismissed,
    confirmedSent,
    unknownOutcome,
    suggestionsOffered,
    responsesCount,
    acceptanceRate,
    outcomes,
    platforms,
    directions,
    safety,
  };
}

function shortDate(b: Summary['buckets'][number]): string {
  const raw = b.week_start ?? b.start;
  return raw.length >= 10 ? raw.slice(5) : raw;
}

export function CircularProgressRing({
  valuePct,
  label,
  detail,
  emptyLabel = 'No data',
}: {
  valuePct: number | null;
  label: string;
  detail: string;
  emptyLabel?: string;
}) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const dash = valuePct !== null ? (Math.max(0, Math.min(100, valuePct)) / 100) * c : 0;

  return (
    <div className="auris-kpi-ring-card">
      <svg
        viewBox="0 0 76 76"
        className="auris-ring-svg"
        role="img"
        aria-label={valuePct !== null ? `${label}: ${valuePct}%` : `${label}: ${emptyLabel}`}
      >
        <circle cx="38" cy="38" r={r} className="auris-ring-track" strokeWidth="6" fill="none" />
        {valuePct !== null && (
          <circle
            cx="38"
            cy="38"
            r={r}
            className="auris-ring-fill"
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            transform="rotate(-90 38 38)"
          />
        )}
        <text x="38" y="43" textAnchor="middle" className="auris-ring-label">
          {valuePct !== null ? `${valuePct}%` : '—'}
        </text>
      </svg>
      <div className="auris-kpi-ring-meta">
        <strong>{label}</strong>
        <small>{valuePct !== null ? detail : emptyLabel}</small>
      </div>
    </div>
  );
}

export function ActivityTrendChart({
  buckets,
  isWeekly,
}: {
  buckets: Summary['buckets'];
  isWeekly: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const [hovered, setHovered] = useState<number | null>(null);
  const vals = buckets.map((b) => (b.suppressed ? 0 : (b.total ?? 0)));
  const maxVal = Math.max(1, ...vals);
  const yMid = Math.ceil(maxVal / 2);
  const W = 560;
  const H = 190;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const points = buckets.map((b, i) => {
    const x =
      buckets.length <= 1
        ? padL + plotW / 2
        : padL + (i / (buckets.length - 1)) * plotW;
    const v = b.suppressed ? 0 : (b.total ?? 0);
    const y = padT + plotH - (v / maxVal) * plotH;
    return { x, y, v, suppressed: b.suppressed, label: shortDate(b), bucket: b };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1]!.x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0]!.x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const gradId = `area-${uid}`;
  const activePoint = hovered !== null ? points[hovered] : null;
  const labelStride = buckets.length > 10 ? Math.ceil(buckets.length / 6) : 1;

  return (
    <div className="auris-chart-card">
      <div className="auris-chart-head">
        <div>
          <h3>Activity over time</h3>
          <small>{isWeekly ? 'Weekly' : 'Daily'} recorded events · real counts only</small>
        </div>
        {activePoint && (
          <span className="auris-pill" aria-live="polite">
            {activePoint.label}:{' '}
            {activePoint.suppressed ? 'Hidden (<5)' : `${activePoint.v} events`}
          </span>
        )}
      </div>

      <div className="auris-svg-chart-wrap">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="auris-trend-svg"
          role="img"
          aria-label={`Activity over time chart across ${buckets.length} ${isWeekly ? 'weekly' : 'daily'} periods, peak ${maxVal} recorded events`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--sig-electric, #3291ff)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--sig-electric, #3291ff)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal gridlines + accurate Y axis ticks */}
          {[
            { val: maxVal, y: padT },
            { val: yMid, y: padT + plotH / 2 },
            { val: 0, y: padT + plotH },
          ].map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padL}
                y1={tick.y}
                x2={W - padR}
                y2={tick.y}
                className="auris-gridline"
                strokeDasharray={tick.val === 0 ? undefined : '3 5'}
              />
              <text x={padL - 8} y={tick.y + 4} textAnchor="end" className="auris-axis-text">
                {tick.val}
              </text>
            </g>
          ))}

          {/* Area & Animated Line */}
          {points.length > 1 && (
            <>
              <path d={areaPath} fill={`url(#${gradId})`} className="auris-area-fill" />
              <path
                d={linePath}
                fill="none"
                stroke="var(--sig-electric, #3291ff)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={100}
                className="auris-line-draw"
              />
            </>
          )}

          {/* Data nodes + X axis labels */}
          {points.map((p, i) => (
            <g key={i}>
              {buckets.length === 1 && !p.suppressed && (
                <rect
                  x={p.x - 16}
                  y={p.y}
                  width="32"
                  height={Math.max(4, padT + plotH - p.y)}
                  rx="6"
                  fill="var(--sig-electric, #3291ff)"
                  fillOpacity="0.85"
                />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={hovered === i ? 6 : 4.2}
                className={p.suppressed ? 'auris-dot auris-dot--suppressed' : 'auris-dot'}
                tabIndex={0}
                aria-label={`${p.label}: ${p.suppressed ? 'Hidden (under 5)' : `${p.v} events`}`}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
              />
              {(i % labelStride === 0 || i === points.length - 1) && (
                <text x={p.x} y={H - 10} textAnchor="middle" className="auris-axis-text">
                  {p.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>

      {/* Accessible text/table alternative */}
      <details className="auris-chart-details">
        <summary>View period breakdown</summary>
        <ul className="auris-compact-list">
          {buckets.map((b, i) => (
            <li key={i}>
              <span>{b.week_start ? `Week of ${b.week_start}` : b.start}</span>
              <strong>{b.suppressed ? 'Hidden (<5)' : `${b.total ?? 0} events`}</strong>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

const OUTCOME_SEGMENTS: { key: string; label: string; color: string }[] = [
  { key: 'suggestion_accepted', label: 'Alternatives accepted', color: 'var(--sig-electric, #3291ff)' },
  { key: 'suggestion_dismissed', label: 'Alternatives dismissed', color: 'var(--sig-silver, #a8b0bd)' },
  { key: 'draft_flagged', label: 'Drafts paused', color: 'var(--sig-glacier, #aecfff)' },
  { key: 'confirmed_sent', label: 'Confirmed sent', color: 'var(--sig-deep, #145fd0)' },
  { key: 'unknown', label: 'Other checks', color: 'var(--muted-foreground, #66666e)' },
];

export function OutcomesDonutChart({
  outcomes,
}: {
  outcomes: Record<string, number>;
}) {
  const entries = OUTCOME_SEGMENTS.map((seg) => ({
    ...seg,
    count: outcomes[seg.key] ?? 0,
  })).filter((e) => e.count > 0);
  const total = entries.reduce((sum, e) => sum + e.count, 0);

  if (total === 0) {
    return (
      <div className="auris-chart-card">
        <h3>Suggestion outcomes</h3>
        <p>
          <small>No outcome counts recorded in this period yet.</small>
        </p>
      </div>
    );
  }

  const r = 42;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="auris-chart-card">
      <div className="auris-chart-head">
        <h3>Suggestion outcomes</h3>
        <small>{total} outcome events</small>
      </div>
      <div className="auris-donut-layout">
        <svg
          viewBox="0 0 116 116"
          className="auris-donut-svg"
          role="img"
          aria-label={`Donut chart of ${total} outcome events`}
        >
          <circle cx="58" cy="58" r={r} className="auris-ring-track" strokeWidth="14" fill="none" />
          {entries.map((seg) => {
            const len = (seg.count / total) * circ;
            const el = (
              <circle
                key={seg.key}
                cx="58"
                cy="58"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="14"
                strokeDasharray={`${len} ${circ - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 58 58)"
              />
            );
            offset += len;
            return el;
          })}
          <text x="58" y="56" textAnchor="middle" className="auris-donut-total">
            {total}
          </text>
          <text x="58" y="71" textAnchor="middle" className="auris-donut-sub">
            events
          </text>
        </svg>

        <ul className="auris-legend-list">
          {entries.map((seg) => (
            <li key={seg.key}>
              <span className="auris-legend-swatch" style={{ background: seg.color }} aria-hidden />
              <span className="auris-legend-name">{seg.label}</span>
              <strong className="auris-legend-val">
                {seg.count} ({Math.round((seg.count / total) * 100)}%)
              </strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function BreakdownBarChart({
  title,
  subtitle,
  data,
  labels,
  emptyText,
}: {
  title: string;
  subtitle: string;
  data: Record<string, number>;
  labels: Record<string, string>;
  emptyText: string;
}) {
  const rows = Object.entries(data)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, [, v]) => s + v, 0);
  const max = Math.max(1, ...rows.map(([, v]) => v));

  if (rows.length === 0) {
    return (
      <div className="auris-chart-card">
        <h3>{title}</h3>
        <p>
          <small>{emptyText}</small>
        </p>
      </div>
    );
  }

  return (
    <div className="auris-chart-card">
      <div className="auris-chart-head">
        <h3>{title}</h3>
        <small>{subtitle}</small>
      </div>
      <ul className="auris-hbar-list" aria-label={title}>
        {rows.map(([key, count], idx) => {
          const widthPct = Math.max(8, Math.round((count / max) * 100));
          const sharePct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <li key={key} className="auris-hbar-row">
              <div className="auris-hbar-meta">
                <span>{labels[key] ?? key}</span>
                <strong>
                  {count} <small>({sharePct}%)</small>
                </strong>
              </div>
              <div className="auris-hbar-track" aria-hidden="true">
                <div
                  className="auris-hbar-fill"
                  style={{
                    width: `${widthPct}%`,
                    opacity: idx === 0 ? 1 : Math.max(0.45, 0.9 - idx * 0.12),
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
