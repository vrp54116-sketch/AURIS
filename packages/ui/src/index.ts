export const AURIS_UI_STAGE = '02-design';

// Re-export verbatim upstream Liquid Glass index & building blocks
export * from './components/liquid-glass/index';

// Re-export individual Liquid Glass primitives (each imported from its own upstream file)
export {
  GlassDialog,
  GlassDialogTrigger,
  GlassDialogContent,
  GlassDialogIcon,
  GlassDialogTitle,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogClose,
  createAlertDialogController,
  createConfirm,
  createDialogController,
  type GlassDialogProps,
  type GlassDialogTriggerProps,
  type GlassDialogContentProps,
  type GlassDialogCloseProps,
} from './components/liquid-glass/glass-dialog';

export {
  GlassDateReel,
  DATE_REEL,
  type GlassDateReelProps,
  type GlassDateReelMode,
} from './components/liquid-glass/glass-date-reel';

export {
  GlassSelect,
  type GlassSelectProps,
  type GlassSelectOption,
} from './components/liquid-glass/glass-select';

export {
  GlassPopover,
  GlassPopoverTrigger,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverDescription,
  GlassPopoverClose,
  type GlassPopoverProps,
  type GlassPopoverTriggerProps,
  type GlassPopoverContentProps,
  type GlassPopoverCloseProps,
} from './components/liquid-glass/glass-popover';

export {
  GlassInput,
  GlassInputError,
  INPUT_SHAKE,
  INPUT_ERROR,
  type GlassInputProps,
  type GlassInputErrorProps,
  type GlassInputSize,
} from './components/liquid-glass/glass-input';

export {
  GlassToaster,
  GlassToast,
  GlassToastTitle,
  GlassToastDescription,
  GlassToastAction,
  GlassToastClose,
  createToaster,
  toast,
  type GlassToasterProps,
  type GlassToastProps,
  type GlassToastData,
} from './components/liquid-glass/glass-toast';

export {
  sweepFrom,
  sweepPage,
  pullPage,
  warmSweep,
  SWEEP,
  SWEEP_CSS,
  type SweepFrom,
  type SweepLook,
  type SweepWave,
  type SweepOptions,
} from './components/liquid-glass/glass-sweep';

export { Switch, type SwitchProps } from './components/liquid-glass/controls/Switch';
export { Checkbox, type CheckboxProps } from './components/liquid-glass/controls/Checkbox';
export { RangeSlider, type RangeSliderProps } from './components/liquid-glass/controls/RangeSlider';

// AURIS theme provider (wrapping exact upstream Sweep TURN & PALETTE) and original brand
export {
  useTheme,
  setTheme,
  turnTheme,
  warmTheme,
  resetThemeToSystem,
  getStoredThemePreference,
  THEME_KEY,
  BAR,
  TURN,
  PALETTE,
  type Theme,
  type ThemePreference,
} from './theme/theme';

export { AurisMark, AurisWordmark } from './brand/AurisBrand';
export { AurisArt, type AurisArtKind } from './brand/AurisArt';
export { StoryCoverArt } from './brand/StoryCoverArt';
export { AurisSwitch } from './brand/AurisSwitch';
export {
  ConnectArcs,
  LAUNCH_MS,
  LAUNCH_STATIC_MS,
  LaunchLogo,
  ModelReadinessMark,
  StoryFlowArt,
  ThoughtLine,
  modelStatusLabel,
  useReducedMotion,
  type ConnectState,
  type ModelVisualState,
  type ThoughtPhase,
} from './brand/AurisMotion';
