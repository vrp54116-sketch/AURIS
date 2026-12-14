import { useId } from 'react';

type PrimaryStoryTheme =
  | 'managing frustration'
  | 'friendship and trust'
  | 'handling disagreements'
  | 'understanding different perspectives'
  | 'social exclusion'
  | 'digital responsibility'
  | 'respectful communication'
  | 'online peer pressure';

/**
 * Original AURIS Story Cover Artwork (local SVG only).
 * Derived from AURIS concentric lens geometry, optical glass forms,
 * flowing Signature blue lines, coloured vector gradients, and selective
 * continuous-line sketches. Distinct motif per topic + deterministic
 * subtle variation from `seed`.
 */

const LEGACY_MAP: Record<string, PrimaryStoryTheme> = {
  'respectful disagreement': 'handling disagreements',
  empathy: 'understanding different perspectives',
  'healthy boundaries': 'online peer pressure',
  'handling teasing': 'managing frustration',
  'asking for help': 'friendship and trust',
  'checking before forwarding': 'digital responsibility',
  'joining a group': 'social exclusion',
  'speaking up kindly': 'respectful communication',
  'making amends': 'friendship and trust',
  'including others': 'social exclusion',
};

function resolveFamily(theme: string): PrimaryStoryTheme {
  return LEGACY_MAP[theme] ?? (theme as PrimaryStoryTheme);
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const E = 'var(--sig-electric, #3291ff)';
const S = 'var(--sig-blue, #4e8ff7)';
const G = 'var(--sig-glacier, #aecfff)';
const D = 'var(--sig-deep, #145fd0)';
const M = 'var(--sig-silver, #a8b0bd)';

export function StoryCoverArt({
  theme,
  seed = '',
  variant = 'card',
  className = '',
}: {
  theme: string;
  seed?: string;
  variant?: 'card' | 'banner' | 'thumb';
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const family = resolveFamily(theme);
  const n = hashSeed(seed || theme);
  const shiftX = ((n % 17) - 8) * 1.6;
  const shiftY = (((n >> 4) % 13) - 6) * 1.4;
  const rot = ((n >> 8) % 24) - 12;

  const gGrad = `g-${uid}`;
  const gGlow = `glow-${uid}`;
  const gGlass = `glass-${uid}`;
  const gClip = `clip-${uid}`;

  return (
    <svg
      viewBox="0 0 320 180"
      fill="none"
      aria-hidden="true"
      className={`auris-story-cover auris-story-cover--${variant} ${className}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={gGrad} x1="0" y1="0" x2="320" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={D} stopOpacity="0.22" />
          <stop offset="52%" stopColor={E} stopOpacity="0.14" />
          <stop offset="100%" stopColor={G} stopOpacity="0.08" />
        </linearGradient>
        <radialGradient id={gGlow} cx="50%" cy="48%" r="58%">
          <stop offset="0%" stopColor={E} stopOpacity="0.34" />
          <stop offset="60%" stopColor={S} stopOpacity="0.12" />
          <stop offset="100%" stopColor={D} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gGlass} x1="40" y1="20" x2="280" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="50%" stopColor={G} stopOpacity="0.16" />
          <stop offset="100%" stopColor={E} stopOpacity="0.08" />
        </linearGradient>
        <clipPath id={gClip}>
          <rect x="0" y="0" width="320" height="180" rx="18" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${gClip})`}>
        <rect x="0" y="0" width="320" height="180" fill={`url(#${gGrad})`} />
        <ellipse cx={160 + shiftX} cy={90 + shiftY} rx="132" ry="86" fill={`url(#${gGlow})`} />

        {family === 'managing frustration' && (
          <g transform={`translate(${shiftX * 0.5} ${shiftY * 0.4})`}>
            {/* Concentric calming ripples settling into one steady horizon */}
            <circle cx="160" cy="78" r="66" stroke={G} strokeOpacity="0.38" strokeWidth="1.4" strokeDasharray="3 7" />
            <circle cx="160" cy="78" r="46" stroke={S} strokeOpacity="0.55" strokeWidth="2" />
            <circle cx="160" cy="78" r="28" fill={`url(#${gGlass})`} stroke={E} strokeWidth="2.2" />
            {/* Continuous-line breath wave transitioning to a calm flat horizon */}
            <path
              d="M16 112 C48 76, 72 138, 104 98 C126 70, 142 108, 164 96 C192 84, 224 94, 304 94"
              stroke={E}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M28 134 C84 126, 134 142, 198 130 C244 122, 276 130, 304 126"
              stroke={G}
              strokeWidth="1.6"
              strokeOpacity="0.7"
              strokeLinecap="round"
            />
            <circle cx="160" cy="78" r="5.5" fill={E} />
          </g>
        )}

        {family === 'friendship and trust' && (
          <g transform={`rotate(${rot * 0.25} 160 90)`}>
            {/* Twin overlapping optical glass lenses with shared luminous core */}
            <circle cx={124 + shiftX * 0.4} cy="88" r="48" fill={`url(#${gGlass})`} stroke={E} strokeWidth="2.2" />
            <circle cx={196 - shiftX * 0.4} cy="88" r="48" fill={`url(#${gGlass})`} stroke={G} strokeWidth="2.2" />
            <path
              d="M160 52 A48 48 0 0 1 160 124 A48 48 0 0 1 160 52 Z"
              fill={E}
              fillOpacity="0.22"
            />
            {/* Continuous-line connected paths */}
            <path
              d="M36 138 C78 138, 92 78, 124 88 C150 96, 170 80, 196 88 C228 98, 244 46, 286 48"
              stroke={E}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="160" cy="88" r="6" fill={G} stroke={E} strokeWidth="2" />
          </g>
        )}

        {family === 'handling disagreements' && (
          <g transform={`translate(${shiftX * 0.4} 0)`}>
            {/* Two opposing geometric planes meeting around a balanced prism */}
            <polygon
              points="46,136 144,44 144,136"
              fill={`url(#${gGlass})`}
              stroke={S}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="274,44 176,136 176,44"
              fill={`url(#${gGlass})`}
              stroke={G}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <rect
              x="146"
              y="56"
              width="28"
              height="68"
              rx="14"
              fill={E}
              fillOpacity="0.24"
              stroke={E}
              strokeWidth="2.2"
            />
            {/* Continuous dialogue arc */}
            <path
              d="M38 66 C82 32, 124 90, 160 90 C196 90, 238 148, 282 114"
              stroke={E}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="160" cy="90" r="4.5" fill={G} />
          </g>
        )}

        {family === 'understanding different perspectives' && (
          <g transform={`translate(${shiftX * 0.35} ${shiftY * 0.35})`}>
            {/* Dual optical apertures refracting a common focal point */}
            <ellipse cx="128" cy="90" rx="58" ry="38" transform="rotate(-18 128 90)" fill={`url(#${gGlass})`} stroke={E} strokeWidth="2.1" />
            <ellipse cx="192" cy="90" rx="58" ry="38" transform="rotate(18 192 90)" fill={`url(#${gGlass})`} stroke={G} strokeWidth="2.1" />
            <circle cx="160" cy="90" r="22" fill={E} fillOpacity="0.18" stroke={S} strokeWidth="1.8" />
            <path
              d="M28 90 C78 46, 124 58, 160 90 C196 122, 242 134, 292 90"
              stroke={E}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M28 90 C78 134, 124 122, 160 90 C196 58, 242 46, 292 90"
              stroke={G}
              strokeWidth="1.6"
              strokeDasharray="4 6"
              strokeLinecap="round"
            />
            <circle cx="160" cy="90" r="5" fill={E} />
          </g>
        )}

        {family === 'social exclusion' && (
          <g transform={`translate(${shiftX * 0.4} ${shiftY * 0.3})`}>
            {/* Open concentric ring inviting an outer orbit inward */}
            <path
              d="M206 54 A54 54 0 1 0 206 126"
              stroke={E}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M188 68 A34 34 0 1 0 188 112"
              stroke={G}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="158" cy="90" r="22" fill={`url(#${gGlass})`} stroke={S} strokeWidth="1.6" />
            {/* Outer orbiting node bridged cleanly inward */}
            <path
              d="M270 42 C248 64, 232 90, 188 90"
              stroke={E}
              strokeWidth="2.2"
              strokeDasharray="3 6"
              strokeLinecap="round"
            />
            <circle cx="246" cy="64" r="16" fill={`url(#${gGlass})`} stroke={E} strokeWidth="2.2" />
            <circle cx="246" cy="64" r="4.5" fill={G} />
            <circle cx="158" cy="90" r="5" fill={E} />
          </g>
        )}

        {family === 'digital responsibility' && (
          <g transform={`translate(${shiftX * 0.3} ${shiftY * 0.3})`}>
            {/* Optical verification frame + paper-plane signal trace */}
            <rect x="64" y="34" width="192" height="112" rx="22" fill={`url(#${gGlass})`} stroke={S} strokeWidth="1.8" />
            <circle cx="160" cy="90" r="44" stroke={E} strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="4 6" />
            <path
              d="M42 132 C98 128, 126 100, 152 88"
              stroke={G}
              strokeWidth="2.2"
              strokeDasharray="3 7"
              strokeLinecap="round"
            />
            {/* AURIS paper-plane silhouette + verification check arc */}
            <path d="M138 92 L222 58 L190 120 L168 102 L154 112 L156 95 Z" fill={E} fillOpacity="0.88" />
            <path d="M138 92 L222 58 L156 95 Z" fill={G} />
            <path d="M88 64 L106 64 M88 76 L116 76" stroke={M} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          </g>
        )}

        {family === 'respectful communication' && (
          <g transform={`translate(${shiftX * 0.4} ${shiftY * 0.3})`}>
            {/* Acoustic resonance arcs derived directly from AurisMark */}
            <path
              d="M114 128 A56 56 0 1 1 206 128"
              stroke={E}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M132 114 A34 34 0 1 1 188 114"
              stroke={G}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="160" cy="88" r="14" fill={`url(#${gGlass})`} stroke={E} strokeWidth="2" />
            <circle cx="160" cy="88" r="5" fill={E} />
            {/* Harmonic sound-wave lines */}
            <path
              d="M28 98 C64 76, 86 116, 120 94 M200 94 C234 72, 256 112, 292 90"
              stroke={S}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        )}

        {family === 'online peer pressure' && (
          <g transform={`translate(${shiftX * 0.3} ${shiftY * 0.3})`}>
            {/* Steady inner optical shield surrounded by deflected wave pulses */}
            <path
              d="M160 28 L216 50 V94 C216 126 190 148 160 158 C130 148 104 126 104 94 V50 Z"
              fill={`url(#${gGlass})`}
              stroke={E}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <circle cx="160" cy="90" r="24" stroke={G} strokeWidth="2.2" />
            <circle cx="160" cy="90" r="6" fill={E} />
            {/* Outer crowd pulses curving smoothly past */}
            <path
              d="M22 64 C58 46, 78 74, 96 72 M22 118 C58 134, 80 106, 98 110"
              stroke={M}
              strokeWidth="1.8"
              strokeDasharray="3 6"
              strokeLinecap="round"
            />
            <path
              d="M224 72 C244 74, 264 46, 298 64 M222 110 C242 106, 264 134, 298 118"
              stroke={S}
              strokeWidth="1.8"
              strokeDasharray="3 6"
              strokeLinecap="round"
            />
          </g>
        )}
      </g>
    </svg>
  );
}
