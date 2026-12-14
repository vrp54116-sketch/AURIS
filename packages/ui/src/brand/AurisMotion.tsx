import { useCallback, useEffect, useState, type CSSProperties } from 'react';

/**
 * AURIS Signature motion primitives (original, additive brand layer).
 *
 * Everything here is decoration bound to genuine state: the launch logo uses
 * the exact `AurisMark` geometry, readiness reflects real Hub `ModelStatus`
 * values, and every animation freezes under `prefers-reduced-motion` and
 * pauses while off-screen or the document is hidden. No fake percentages,
 * no timers pretending work is happening, no new WebGL surfaces (SVG/CSS
 * only), and no changes to the verbatim upstream Liquid Glass files.
 */

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** True when the element is off-screen or the document is hidden, so CSS
 * animations under it can be paused instead of burning paint/CPU unseen. */
function useMotionPaused<T extends Element>() {
  // Callback ref + state so the observer re-attaches if React remounts the
  // node (e.g. ThoughtLine phase keys) instead of watching a detached node
  // and pausing its animations forever.
  const [el, setEl] = useState<T | null>(null);
  const ref = useCallback((node: T | null) => setEl(node), []);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let inView = true;
    const apply = () => setPaused(!inView || document.hidden);
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
        apply();
      },
      { threshold: 0.02 },
    );
    io.observe(el);
    const onVis = () => apply();
    document.addEventListener('visibilitychange', onVis);
    apply();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [el]);
  return { ref, paused };
}

/* ------------------------------------------------------------------ */
/* Cinematic launch logo: faithful animation of the original mark.     */
/* Outer arc draws, inner arc follows, blue centre resolves, an       */
/* optical sweep crosses, then the wordmark rises letter by letter.   */
/* ------------------------------------------------------------------ */

/** Total visual introduction budget (ms). App dismissal is capped by this;
 * it never waits on the model, and init runs in parallel underneath. */
export const LAUNCH_MS = 1200;
export const LAUNCH_STATIC_MS = 450;

const WORD = 'AURIS';

export function LaunchLogo({
  size = 112,
  reduced = false,
  className = '',
}: {
  size?: number;
  reduced?: boolean;
  className?: string;
}) {
  const { ref, paused } = useMotionPaused<HTMLDivElement>();
  return (
    <div
      ref={ref}
      data-anim-paused={paused || undefined}
      className={`auris-launch ${reduced ? 'is-static' : ''} ${className}`}
    >
      <div className="launch-sweepwrap" style={{ width: size, height: size }}>
        <svg
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="launch-icon"
          style={{ width: size, height: size }}
        >
          {/* Subtle resting guide arcs so frame 0 reads clearly as the AURIS lens. */}
          <path
            d="M8.5 23.5A11 11 0 1 1 23.5 23.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.14"
          />
          <path
            d="M12.2 20A5.8 5.8 0 1 1 19.8 20"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.1"
          />
          {/* Same paths as AurisMark (packages/ui/src/brand/AurisBrand.tsx). */}
          <path
            className="launch-arc launch-arc-outer"
            d="M8.5 23.5A11 11 0 1 1 23.5 23.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength={100}
          />
          <path
            className="launch-arc launch-arc-inner"
            d="M12.2 20A5.8 5.8 0 1 1 19.8 20"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.72"
            pathLength={100}
          />
          <circle className="launch-centre" cx="16" cy="15.5" r="2.75" fill="var(--brand, #3291ff)" />
        </svg>
        <span className="launch-sweep" aria-hidden="true" />
      </div>
      <span className="launch-wordmark" aria-hidden="true">
        {WORD.split('').map((letter, i) => (
          <span
            key={i}
            className="launch-letter"
            style={{ '--launch-delay': `${360 + i * 45}ms` } as CSSProperties}
          >
            {letter}
          </span>
        ))}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Model readiness: concentric logo geometry driven by real Hub        */
/* ModelStatus states. Pending = slow aperture rotation (genuinely    */
/* still working); ready only shown when the Hub reports `ready`.     */
/* ------------------------------------------------------------------ */

export type ModelVisualState =
  | 'idle'
  | 'checking'
  | 'starting'
  | 'verifying'
  | 'registering'
  | 'loading'
  | 'ready'
  | 'error'
  | 'offline'
  | 'timeout';

export function modelStatusLabel(state: ModelVisualState): string {
  switch (state) {
    case 'checking':
      return 'Checking local model…';
    case 'starting':
      return 'Starting Ollama…';
    case 'verifying':
      return 'Verifying local model files…';
    case 'registering':
      return 'Registering auris-qwen…';
    case 'loading':
      return 'Warming up auris-qwen…';
    case 'ready':
      return 'AI ready · auris-qwen';
    case 'error':
      return 'Local model unavailable';
    case 'offline':
      return 'AI unavailable';
    case 'timeout':
      return 'Model startup timed out';
    default:
      return 'Local AI · auris-qwen';
  }
}

const PENDING: ReadonlySet<ModelVisualState> = new Set([
  'checking',
  'starting',
  'verifying',
  'registering',
  'loading',
]);

export function ModelReadinessMark({
  state,
  size = 44,
  className = '',
}: {
  state: ModelVisualState;
  size?: number;
  className?: string;
}) {
  const { ref, paused } = useMotionPaused<HTMLSpanElement>();
  const pending = PENDING.has(state);
  const failed = state === 'error' || state === 'offline' || state === 'timeout';
  return (
    <span
      ref={ref}
      data-anim-paused={paused || undefined}
      className={`auris-readiness-mark is-${state} ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" style={{ width: size, height: size }}>
        <g className={pending ? 'readiness-spin' : undefined} style={{ transformOrigin: '32px 32px' }}>
          <path
            className="readiness-arc readiness-arc-outer"
            d="M14 44A20 20 0 1 1 50 44"
            strokeWidth="4"
            strokeLinecap="round"
            pathLength={100}
          />
        </g>
        <g
          className={pending ? 'readiness-spin-rev' : undefined}
          style={{ transformOrigin: '32px 32px' }}
        >
          <path
            className="readiness-arc readiness-arc-inner"
            d="M21 40A11.5 11.5 0 1 1 43 40"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.72"
            pathLength={100}
          />
        </g>
        {failed ? (
          <circle
            className="readiness-centre-ring"
            cx="32"
            cy="31"
            r="5"
            strokeWidth="2.5"
            fill="none"
          />
        ) : (
          <circle className="readiness-centre" cx="32" cy="31" r="5" fill="var(--brand, #3291ff)" />
        )}
      </svg>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Rewrite thought line: a tangled line resolving into one smooth      */
/* curve, bound to the real analysis lifecycle. Success motion only   */
/* plays on a validated successful response — never on failure.       */
/* ------------------------------------------------------------------ */

export type ThoughtPhase = 'idle' | 'analysing' | 'success' | 'error' | 'cancelled';

export function ThoughtLine({
  phase,
  className = '',
}: {
  phase: ThoughtPhase;
  className?: string;
}) {
  const { ref, paused } = useMotionPaused<SVGSVGElement>();
  return (
    <svg
      ref={ref}
      data-anim-paused={paused || undefined}
      viewBox="0 0 320 64"
      fill="none"
      aria-hidden="true"
      className={`auris-thought-line thought-${phase} ${className}`}
      role="presentation"
    >
      {/* Phase key lives on the group (restarts path animations) while the
          svg node — and its visibility observer — stays mounted. */}
      <g key={phase}>
      <path
        className="thought-strand"
        d="M12 30C36 50 56 14 82 38C104 58 120 16 146 36C170 54 190 18 216 38C240 56 268 22 308 34"
        stroke="var(--sig-silver, #a8b0bd)"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.5"
        pathLength={100}
      />
      <path
        className="thought-tangled"
        d="M12 38C34 8 52 60 74 34C92 12 104 52 126 36C140 18 156 54 178 34C198 16 210 56 232 36C256 16 278 48 308 32"
        stroke="var(--sig-electric, #3291ff)"
        strokeWidth="2.5"
        strokeLinecap="round"
        pathLength={100}
      />
      {/* Bright progress trace drawn over the always-visible tangled line
          while analysing, so progress reads even in the first frames. */}
      <path
        className="thought-trace"
        d="M12 38C34 8 52 60 74 34C92 12 104 52 126 36C140 18 156 54 178 34C198 16 210 56 232 36C256 16 278 48 308 32"
        stroke="var(--sig-glacier, #aecfff)"
        strokeWidth="2.5"
        strokeLinecap="round"
        pathLength={100}
      />
      <path
        className="thought-smooth"
        d="M12 34C84 20 150 46 214 30C250 22 282 30 308 28"
        stroke="var(--sig-electric, #3291ff)"
        strokeWidth="2.5"
        strokeLinecap="round"
        pathLength={100}
      />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Pairing connection: two concentric-arc sets approaching. The       */
/* halves only settle together in the `connected` state, which       */
/* callers may pass solely after a verified pairing succeeded.        */
/* ------------------------------------------------------------------ */

export type ConnectState = 'idle' | 'pending' | 'connected' | 'failed';

export function ConnectArcs({
  state,
  className = '',
}: {
  state: ConnectState;
  className?: string;
}) {
  const { ref, paused } = useMotionPaused<SVGSVGElement>();
  return (
    <svg
      ref={ref}
      data-anim-paused={paused || undefined}
      viewBox="0 0 160 80"
      fill="none"
      aria-hidden="true"
      className={`auris-connect-arcs is-${state} ${className}`}
      role="presentation"
    >
      <g className="connect-side connect-left">
        <path
          d="M25 57A24 24 0 1 1 59 57"
          stroke="var(--sig-electric, #3291ff)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M31 51A15 15 0 1 1 53 51"
          stroke="var(--sig-glacier, #aecfff)"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.85"
        />
      </g>
      <g className="connect-side connect-right">
        <path
          d="M101 57A24 24 0 1 1 135 57"
          stroke="var(--sig-glacier, #aecfff)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M107 51A15 15 0 1 1 129 51"
          stroke="var(--sig-electric, #3291ff)"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.85"
        />
      </g>
      {state === 'failed' ? (
        <circle cx="80" cy="40" r="5" fill="none" stroke="var(--kind-removed, #b4234a)" strokeWidth="2.5" />
      ) : (
        <circle className="connect-dot" cx="80" cy="40" r="5" fill="var(--sig-electric, #3291ff)" />
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Story pending artwork: flowing brand lines + concentric arcs shown */
/* only while the genuine generation promise is pending.              */
/* ------------------------------------------------------------------ */

export function StoryFlowArt({ className = '' }: { className?: string }) {
  const { ref, paused } = useMotionPaused<SVGSVGElement>();
  return (
    <svg
      ref={ref}
      data-anim-paused={paused || undefined}
      viewBox="0 0 320 96"
      fill="none"
      aria-hidden="true"
      className={`auris-story-flow ${className}`}
      role="presentation"
    >
      <path
        d="M28 66A28 28 0 1 1 84 66"
        stroke="var(--sig-electric, #3291ff)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M40 61A16 16 0 1 1 72 61"
        stroke="var(--sig-glacier, #aecfff)"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.85"
      />
      <circle cx="56" cy="52" r="4" fill="var(--sig-electric, #3291ff)" />
      <path
        className="story-flow-line story-flow-line-1"
        d="M96 30C150 12 210 52 264 28C286 18 302 24 314 30"
        stroke="var(--sig-electric, #3291ff)"
        strokeWidth="2.5"
        strokeLinecap="round"
        pathLength={100}
      />
      <path
        className="story-flow-line story-flow-line-2"
        d="M96 52C152 34 214 72 268 48C288 39 302 44 314 50"
        stroke="var(--sig-glacier, #aecfff)"
        strokeWidth="2.25"
        strokeLinecap="round"
        pathLength={100}
      />
      <path
        className="story-flow-line story-flow-line-3"
        d="M96 74C150 58 212 90 264 68C286 59 302 64 314 70"
        stroke="var(--sig-silver, #a8b0bd)"
        strokeWidth="2"
        strokeLinecap="round"
        pathLength={100}
      />
    </svg>
  );
}
