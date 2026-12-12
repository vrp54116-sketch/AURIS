import type { CSSProperties } from 'react';

/**
 * Original minimal AURIS icon mark using only the reference palette:
 * monochrome foreground (`currentColor`: #0b0b0c light / #f4f4f5 dark) paired
 * with the upstream `--brand` focus/selection blue (#3291ff).
 * Represents calm acoustic resonance / protective aura lens without gradients or emoji.
 */
export function AurisMark({
  className = 'size-8',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {/* Outer protective aperture arc */}
      <path
        d="M8.5 23.5A11 11 0 1 1 23.5 23.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Inner resonance arc */}
      <path
        d="M12.2 20A5.8 5.8 0 1 1 19.8 20"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.72"
      />
      {/* Focal refraction node in exact upstream --brand blue (#3291ff) */}
      <circle cx="16" cy="15.5" r="2.75" fill="var(--brand, #3291ff)" />
    </svg>
  );
}

/**
 * Original minimal AURIS wordmark pairing AurisMark with Cal Sans display type.
 */
export function AurisWordmark({
  className = '',
  showBadge = false,
  badgeText = 'DEV',
}: {
  className?: string;
  showBadge?: boolean;
  badgeText?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-foreground select-none ${className}`}>
      <AurisMark className="size-7 shrink-0" />
      <span className="font-display text-[21px] leading-none tracking-[-0.02em]">
        AURIS
      </span>
      {showBadge && (
        <span className="rounded-[5px] border border-border bg-muted px-1.5 py-0.5 font-mono text-micro leading-none text-muted-foreground">
          {badgeText}
        </span>
      )}
    </span>
  );
}
