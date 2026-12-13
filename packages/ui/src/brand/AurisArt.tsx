/**
 * AURIS Signature artwork (original, decorative).
 * Small cohesive vector motifs derived from the AURIS mark geometry:
 * concentric open arcs, a flowing line and the paper-plane fold.
 * Colours come only from the Signature tokens (--sig-electric / glacier /
 * silver) so both themes stay coherent. Always aria-hidden decoration;
 * meaning is carried by adjacent text.
 */
export type AurisArtKind =
  | 'rewrite'
  | 'stories'
  | 'insights'
  | 'family'
  | 'connections'
  | 'privacy'
  | 'model'
  | 'empty';

const E = 'var(--sig-electric, #3291ff)';
const G = 'var(--sig-glacier, #aecfff)';
const S = 'var(--sig-silver, #a8b0bd)';

function Arcs() {
  return (
    <>
      <circle cx="80" cy="62" r="44" fill="none" stroke={S} strokeWidth="2" opacity="0.45" strokeDasharray="3 7" />
      <path d="M44 92a42 42 0 1 1 72 0" fill="none" stroke={E} strokeWidth="3" strokeLinecap="round" />
      <path d="M58 86a26 26 0 1 1 44 0" fill="none" stroke={G} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="80" cy="56" r="5" fill={E} />
    </>
  );
}

export function AurisArt({ kind, className = 'auris-art' }: { kind: AurisArtKind; className?: string }) {
  return (
    <svg viewBox="0 0 160 120" fill="none" aria-hidden="true" className={className}>
      {kind === 'rewrite' && (
        <>
          <path d="M14 96C44 66 58 100 80 72c14-18 30-22 44-8" stroke={S} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 8" />
          <path d="M30 38 124 18 96 84 76 62 54 78 56 52Z" fill={E} />
          <path d="M30 38 124 18 56 52Z" fill={G} opacity="0.85" />
          <path d="M96 84 76 62 124 18" stroke="#fff" strokeWidth="2" opacity="0.75" />
        </>
      )}
      {kind === 'stories' && (
        <>
          <path d="M80 34C64 22 44 22 28 30v58c16-8 36-8 52 4 16-12 36-12 52-4V30c-16-8-36-8-52 4Z" stroke={E} strokeWidth="3" strokeLinejoin="round" />
          <path d="M80 34v58" stroke={G} strokeWidth="2.5" />
          <path d="M38 44c10-4 22-4 32 1M38 60c10-4 22-4 32 1M90 45c10-5 22-5 32-1M90 61c10-5 22-5 32-1" stroke={S} strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        </>
      )}
      {kind === 'insights' && (
        <>
          <path d="M24 98h112" stroke={S} strokeWidth="2.5" strokeLinecap="round" />
          <rect x="34" y="62" width="16" height="36" rx="4" fill={G} />
          <rect x="58" y="44" width="16" height="54" rx="4" fill={E} />
          <rect x="82" y="54" width="16" height="44" rx="4" fill={E} opacity="0.72" />
          <rect x="106" y="30" width="16" height="68" rx="4" fill={E} opacity="0.9" />
          <path d="M30 40c22-14 40 8 58-4 16-11 30-10 44-2" stroke={S} strokeWidth="2" strokeLinecap="round" strokeDasharray="1 7" fill="none" />
        </>
      )}
      {kind === 'family' && (
        <>
          <circle cx="62" cy="52" r="14" stroke={E} strokeWidth="3" fill="none" />
          <circle cx="102" cy="52" r="14" stroke={G} strokeWidth="3" fill="none" />
          <path d="M34 96c6-16 16-22 28-22s22 6 28 22M74 96c6-16 16-22 28-22s22 6 28 22" stroke={S} strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M48 22a44 44 0 0 1 64 0" stroke={E} strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
        </>
      )}
      {kind === 'connections' && (
        <>
          <circle cx="60" cy="60" r="26" stroke={E} strokeWidth="3" fill="none" />
          <circle cx="100" cy="60" r="26" stroke={G} strokeWidth="3" fill="none" opacity="0.9" />
          <circle cx="80" cy="60" r="5" fill={E} />
        </>
      )}
      {kind === 'privacy' && (
        <>
          <path d="M80 16 116 30v30c0 24-16 38-36 46C60 98 44 84 44 60V30Z" stroke={E} strokeWidth="3" strokeLinejoin="round" fill="none" />
          <path d="M64 62l12 12 22-24" stroke={G} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      )}
      {kind === 'model' && (
        <>
          <Arcs />
          <path d="M20 104c30-16 52 10 76-6 18-12 34-12 46-2" stroke={G} strokeWidth="2" strokeLinecap="round" strokeDasharray="1 8" fill="none" />
        </>
      )}
      {kind === 'empty' && <Arcs />}
    </svg>
  );
}
