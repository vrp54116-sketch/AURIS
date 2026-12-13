import { Switch as SwitchControl } from '@ui-sdk/react/switch';
import { useId, useSyncExternalStore } from 'react';
import { Switch, type SwitchProps } from '../components/liquid-glass/controls/Switch';

let cachedWebGL2: boolean | null = null;
function hasWebGL2(): boolean {
  if (typeof document === 'undefined') return false;
  if (cachedWebGL2 !== null) return cachedWebGL2;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    cachedWebGL2 = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    cachedWebGL2 = false;
  }
  return cachedWebGL2;
}

const subscribe = () => () => {};
const TRACK_SIZES = {
  sm: { w: 50, h: 22, knobW: 30, knobH: 18, pad: 2 },
  md: { w: 64, h: 28, knobW: 38, knobH: 24, pad: 2 },
  lg: { w: 82, h: 36, knobW: 48, knobH: 30, pad: 3 },
} as const;

/**
 * Wraps the verbatim upstream WebGL2 `Switch` and provides an accessible CSS
 * fallback (matching upstream track/knob proportions and `--brand` `#3291ff`
 * accent) only when WebGL2 is unavailable on the current platform.
 */
export function AurisSwitch(props: SwitchProps) {
  const webgl2 = useSyncExternalStore(subscribe, hasWebGL2, () => false);
  const id = useId();
  if (webgl2) return <Switch {...props} />;

  const {
    checked = false,
    onChange,
    label = 'Notifications',
    description,
    theme,
    color,
    size = 'md',
    labelSide = 'right',
    disabled = false,
    name,
  } = props;
  const dim = TRACK_SIZES[size];
  const travel = dim.w - dim.knobW - dim.pad * 2;
  const trackBg = checked ? (color ?? '#3291FF') : undefined;

  const control = (
    <SwitchControl
      id={id}
      checked={checked}
      onCheckedChange={(next) => onChange?.(next)}
      disabled={disabled}
      name={name}
      data-auris-switch-fallback="css"
      className="relative inline-flex shrink-0 cursor-pointer items-center rounded-full border border-black/10 bg-[#c6c5c9] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-[#34353b]"
      style={{
        width: dim.w,
        height: dim.h,
        backgroundColor: trackBg,
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none block rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-transform duration-150 motion-reduce:transition-none"
        style={{
          width: dim.knobW,
          height: dim.knobH,
          transform: `translateX(${dim.pad + (checked ? travel : 0)}px)`,
        }}
      />
    </SwitchControl>
  );

  if (!label) {
    return (
      <span data-theme={theme} className="inline-flex min-h-11 items-center">
        {control}
      </span>
    );
  }

  return (
    <div
      data-theme={theme}
      className={`inline-flex min-h-11 items-center gap-3 ${labelSide === 'left' ? 'flex-row-reverse' : ''}`}
    >
      {control}
      <label htmlFor={id} className="relative flex cursor-pointer flex-col select-none">
        <span className="text-[13px] font-medium text-neutral-900 dark:text-white">{label}</span>
        {description && <span className="text-[12px] text-neutral-500">{description}</span>}
      </label>
    </div>
  );
}
