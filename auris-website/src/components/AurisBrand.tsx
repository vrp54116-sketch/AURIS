import type { CSSProperties } from 'react';

export function AurisMark({
  className = 'size-7',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <path
        d="M136 376A176 176 0 1 1 376 376"
        stroke="currentColor"
        strokeWidth="38"
        strokeLinecap="round"
      />
      <path
        d="M195.2 320A92.8 92.8 0 1 1 316.8 320"
        stroke="currentColor"
        strokeOpacity="0.72"
        strokeWidth="34"
        strokeLinecap="round"
      />
      <circle cx="256" cy="248" r="44" fill="#3291FF" />
    </svg>
  );
}

export function AurisWordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-[#F4F4F5] select-none ${className}`}>
      <AurisMark className="size-7 shrink-0" />
      <span className="font-display text-[20px] leading-none tracking-[-0.02em]">
        AURIS
      </span>
    </span>
  );
}
