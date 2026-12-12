import { useEffect, useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AlarmClockIcon,
  ArrowRight02Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  MoonStarIcon,
  Notification01Icon,
  PencilIcon,
  RotateCcwIcon,
  Settings01Icon,
  Shield01Icon,
  SlidersHorizontalIcon,
  Sun01Icon,
} from '@hugeicons/core-free-icons';
import { createDateInputController } from '@ui-sdk/react/date-input';
import { Field, FieldLabel } from '@ui-sdk/react/field';

import {
  GlassActionButton,
  GlassBadge,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassCard,
  GlassSlideToConfirm,
  GlassTabs,
} from '@/components/liquid-glass';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassDialogTrigger,
} from '@/components/liquid-glass/glass-dialog';
import { GlassDateReel } from '@/components/liquid-glass/glass-date-reel';
import { GlassInput, GlassInputError } from '@/components/liquid-glass/glass-input';
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverDescription,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast';
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import {
  AurisWordmark,
  THEME_KEY,
  getStoredThemePreference,
  resetThemeToSystem,
  turnTheme,
  useTheme,
  warmTheme,
} from '@auris/ui';

type GallerySection = 'all' | 'actions' | 'controls' | 'overlays';

const COLS = 13;
const ROWS = 7;

const fade = (col: number, row: number) => {
  const distance = Math.hypot(
    (col - (COLS - 1) / 2) / (COLS / 2),
    (row - (ROWS - 1) / 2) / (ROWS / 2),
  );
  return Math.min(1, Math.max(0, (1 - distance) / 0.45));
};

function StageGrid() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-1/2 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(13,40px)]"
    >
      {Array.from({ length: COLS * ROWS }, (_, i) => (
        <span
          key={i}
          className="relative size-10"
          style={{ opacity: fade(i % COLS, Math.floor(i / COLS)) }}
        >
          <span className="absolute inset-x-0 top-0 h-px bg-black/10 dark:bg-white/10" />
          <span className="absolute inset-y-0 left-0 w-px bg-black/10 dark:bg-white/10" />
        </span>
      ))}
    </div>
  );
}

function Rivets({ at = ['tl', 'tr'] }: { at?: ('tl' | 'tr' | 'bl' | 'br')[] }) {
  const pos: Record<'tl' | 'tr' | 'bl' | 'br', React.CSSProperties> = {
    tl: { left: -0.5, top: -0.5, translate: '-50% -50%' },
    tr: { right: -0.5, top: -0.5, translate: '50% -50%' },
    bl: { left: -0.5, bottom: -0.5, translate: '-50% 50%' },
    br: { right: -0.5, bottom: -0.5, translate: '50% 50%' },
  };
  return (
    <>
      {at.map((k) => (
        <i key={k} aria-hidden className="rivet" style={pos[k]} />
      ))}
    </>
  );
}

const column =
  'relative mx-auto w-[calc(100%-1.5rem)] max-w-[1320px] border-x border-rail sm:w-[calc(100%-3rem)]';

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const offsetDate = (days: number, hour = 9) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return toIso(d);
};

export default function App() {
  const [theme] = useTheme();
  const [section, setSection] = useState<GallerySection>('all');
  const [storedOverride, setStoredOverride] = useState<'stored' | 'os'>(() =>
    getStoredThemePreference() ? 'stored' : 'os',
  );

  // Runtime environment inspection (honest capability state, never mocked)
  const [capabilities, setCapabilities] = useState({
    webgl2: false,
    reducedMotion: false,
    viewTransitions: false,
  });

  useEffect(() => {
    const canvas = document.createElement('canvas');
    let webgl2 = false;
    try {
      webgl2 = Boolean(canvas.getContext('webgl2'));
    } catch {
      webgl2 = false;
    }
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const viewTransitions = typeof document.startViewTransition === 'function';
    setCapabilities({ webgl2, reducedMotion, viewTransitions });
  }, []);

  useEffect(() => {
    setStoredOverride(getStoredThemePreference() ? 'stored' : 'os');
  }, [theme]);

  // Interactive gallery state
  const [simulateError, setSimulateError] = useState(false);
  const [actionResetKey, setActionResetKey] = useState(0);
  const [actionStatus, setActionStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');

  const [slideResetKey, setSlideResetKey] = useState(0);
  const [slideStatus, setSlideStatus] = useState<'idle' | 'confirmed'>('idle');

  const [permissionAllowed, setPermissionAllowed] = useState(false);
  const [explicitReview, setExplicitReview] = useState(true);
  const [sensitivity, setSensitivity] = useState(65);
  const [grade, setGrade] = useState<string | null>('grade-7');

  const [phrase, setPhrase] = useState('');
  const [phraseValid, setPhraseValid] = useState(true);
  const [phraseFeedback, setPhraseFeedback] = useState('');

  const [popoverNote, setPopoverNote] = useState<string | null>(null);
  const [dialogTitle, setDialogTitle] = useState('Safe preview workspace');

  const [dateController] = useState(createDateInputController);
  const initialDate = useMemo(() => offsetDate(1, 9), []);
  const [reelValue, setReelValue] = useState<string | null>(initialDate);

  const handleToggleTheme = (event: React.MouseEvent<HTMLElement>) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    turnTheme(next, event.currentTarget);
    setStoredOverride('stored');
  };

  const handleResetThemeToOs = (event: React.MouseEvent<HTMLButtonElement>) => {
    resetThemeToSystem(event.currentTarget);
    setStoredOverride('os');
  };

  const runAction = () =>
    new Promise<void>((resolve, reject) => {
      setActionStatus('pending');
      window.setTimeout(() => {
        if (simulateError) {
          setActionStatus('error');
          toast.error('Simulated check failed', {
            description: 'Error state verified — toggle off "Simulate error" and retry.',
          });
          reject(new Error('Simulated gallery check error'));
          return;
        }
        setActionStatus('success');
        toast.success('Check completed', {
          description: 'GlassActionButton resolved from real async Promise.',
        });
        resolve();
      }, 650);
    });

  const runSlideConfirm = () =>
    new Promise<void>((resolve) => {
      window.setTimeout(() => {
        setSlideStatus('confirmed');
        toast.success('Confirmed via slide', {
          description: 'Deliberate gesture completed.',
        });
        resolve();
      }, 450);
    });

  const validatePhrase = (nextValue: string) => {
    const trimmed = nextValue.trim();
    const ok = trimmed.length >= 3;
    setPhraseValid(ok);
    setPhraseFeedback(
      ok ? `Validated "${trimmed}" (${trimmed.length} chars).` : 'Enter at least 3 characters.',
    );
    return ok;
  };

  const showSection = (target: Exclude<GallerySection, 'all'>) =>
    section === 'all' || section === target;

  const formattedReel = reelValue ? new Date(reelValue) : null;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <GlassToaster title="Gallery notifications" />

      {/* Top development-only notice band */}
      <div className="border-b border-rail bg-muted/60">
        <div className={`${column} flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-caption text-muted-foreground sm:px-6`}>
          <span>
            <strong className="font-medium text-foreground">Development-Only Design System Gallery</strong>
            {' '}— Stage 02 Liquid Glass verification (not production data)
          </span>
          <span className="font-mono text-micro">
            WebGL2: {capabilities.webgl2 ? 'active' : 'css-fallback'} · Motion:{' '}
            {capabilities.reducedMotion ? 'reduced' : 'full'} · Theme: {theme} ({storedOverride})
          </span>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-rail">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-background/85 backdrop-blur-xl backdrop-saturate-150"
        />
        <div className={`${column} flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6`}>
          <Rivets at={['bl', 'br']} />
          <a
            href="#top"
            aria-label="AURIS Design System Gallery"
            className="flex items-center rounded-lg focus-visible:outline-2"
          >
            <AurisWordmark showBadge badgeText="DEV · STAGE 02" />
          </a>

          <div className="order-3 flex w-full justify-center md:order-2 md:w-auto">
            <GlassTabs<GallerySection>
              aria-label="Gallery sections"
              size="sm"
              value={section}
              onValueChange={setSection}
              options={[
                { value: 'all', label: 'All' },
                { value: 'actions', label: 'Actions' },
                { value: 'controls', label: 'Controls' },
                { value: 'overlays', label: 'Overlays' },
              ]}
            />
          </div>

          <div className="order-2 flex items-center gap-2 md:order-3">
            <button
              type="button"
              onClick={handleResetThemeToOs}
              className="press inline-flex h-9 cursor-pointer items-center rounded-full border border-border bg-surface px-3 text-caption font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              title={`Clear ${THEME_KEY} and follow OS color scheme`}
            >
              Match OS
            </button>
            <GlassButton
              size="sm"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onPointerEnter={warmTheme}
              onFocus={warmTheme}
              onClick={handleToggleTheme}
              icon={
                <HugeiconsIcon
                  icon={theme === 'dark' ? Sun01Icon : MoonStarIcon}
                />
              }
            >
              <span className="hidden sm:inline">
                {theme === 'dark' ? 'Light' : 'Dark'}
              </span>
            </GlassButton>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Intro & Tokens Summary */}
        <section className="border-b border-rail">
          <div className={`${column} px-4 py-8 sm:px-6 sm:py-12`}>
            <Rivets at={['bl', 'br']} />
            <div className="flex flex-col gap-3">
              <p className="font-mono text-caption text-muted-foreground">
                AURIS Visual System · Pinned Liquid Glass (7780238)
              </p>
              <h1 className="font-display text-[32px] leading-[1.08] tracking-[-0.02em] text-foreground sm:text-[40px]">
                Component Gallery
              </h1>
              <p className="max-w-[64ch] text-lead text-muted-foreground">
                Interactive verification of the verbatim upstream WebGL2 components, local{' '}
                <code className="rounded-[5px] border border-border bg-muted px-1 py-px font-mono text-[0.86em] text-foreground">
                  Cal Sans
                </code>{' '}
                +{' '}
                <code className="rounded-[5px] border border-border bg-muted px-1 py-px font-mono text-[0.86em] text-foreground">
                  Geist
                </code>{' '}
                typography, and the{' '}
                <code className="rounded-[5px] border border-border bg-muted px-1 py-px font-mono text-[0.86em] text-foreground">
                  sweepPage
                </code>{' '}
                theme transition.
              </p>
            </div>
          </div>
        </section>

        {/* Section 1: Actions, Buttons, Toolbar, Slide */}
        {showSection('actions') && (
          <section aria-labelledby="heading-actions" className="border-b border-rail">
            <div className={`${column} px-4 py-8 sm:px-6 sm:py-10`}>
              <Rivets at={['bl', 'br']} />
              <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 id="heading-actions" className="font-display text-title text-foreground">
                    Buttons, Async Action &amp; Slide
                  </h2>
                  <p className="text-body-sm text-muted-foreground">
                    Clear glass refracts the grid backdrop; tinted glass adopts CSS background colours.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
                {/* Clear & Tinted Buttons + Toolbar + Badge */}
                <div className="relative isolate flex min-h-[260px] min-w-0 flex-col items-center justify-center gap-5 overflow-hidden rounded-[28px] bg-stage p-4 sm:p-6">
                  <StageGrid />
                  <div className="relative flex flex-wrap items-center justify-center gap-3">
                    <GlassButton
                      size="lg"
                      icon={<HugeiconsIcon icon={ArrowRight02Icon} />}
                      onClick={() => toast('Clear GlassButton pressed')}
                    >
                      Clear Glass
                    </GlassButton>
                    <GlassButton
                      size="lg"
                      material="tinted"
                      className="bg-[#3291ff] text-white"
                      onClick={() => toast.info('Tinted GlassButton pressed')}
                    >
                      Primary Action
                    </GlassButton>
                    <div className="relative inline-flex items-center rounded-xl border border-border bg-surface px-4 py-2 text-ui font-medium text-foreground">
                      Preview Frame
                      <GlassBadge className="-top-2.5 -right-3 !absolute bg-[#3291ff] text-white">
                        Dev
                      </GlassBadge>
                    </div>
                  </div>

                  <GlassButtonGroup aria-label="Preview toolbar" size="md">
                    <GlassButtonGroupItem
                      aria-label="Copy token summary"
                      onClick={() => toast.success('Copied token reference')}
                    >
                      <HugeiconsIcon icon={Copy01Icon} />
                    </GlassButtonGroupItem>
                    <GlassButtonGroupSeparator />
                    <GlassButtonGroupItem
                      aria-label="Adjust preview"
                      onClick={() => toast('Preview controls active')}
                    >
                      <HugeiconsIcon icon={SlidersHorizontalIcon} />
                    </GlassButtonGroupItem>
                    <GlassButtonGroupItem
                      aria-label="Open settings notice"
                      onClick={() => toast('No production settings connected in Stage 02')}
                    >
                      <HugeiconsIcon icon={Settings01Icon} />
                    </GlassButtonGroupItem>
                  </GlassButtonGroup>
                </div>

                {/* Single GlassActionButton (success + error states) + GlassSlideToConfirm */}
                <div className="relative isolate flex min-h-[260px] min-w-0 flex-col items-center justify-center gap-6 overflow-hidden rounded-[28px] bg-stage p-4 sm:p-6">
                  <StageGrid />
                  <div className="flex flex-col items-center gap-3">
                    <GlassActionButton
                      resetKey={actionResetKey}
                      size="lg"
                      material="tinted"
                      className="bg-neutral-900 text-white transition-colors duration-300 data-[state=success]:bg-[#007044] data-[state=success]:text-white dark:bg-white dark:text-neutral-900 dark:data-[state=success]:bg-[#4fd6a0] dark:data-[state=success]:text-neutral-950"
                      pendingLabel="Running check"
                      successLabel="Verified"
                      errorLabel="Try again"
                      onAction={runAction}
                    >
                      Run Action Check
                    </GlassActionButton>

                    <div className="flex flex-wrap items-center justify-center gap-4 text-ui">
                      <Checkbox
                        size="sm"
                        label="Simulate error"
                        checked={simulateError}
                        onChange={(checked) => {
                          setSimulateError(checked);
                          setActionStatus('idle');
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setActionResetKey((n) => n + 1);
                          setActionStatus('idle');
                        }}
                        className="press inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-caption font-medium text-foreground hover:bg-muted"
                      >
                        <HugeiconsIcon icon={RotateCcwIcon} className="size-3.5" />
                        Reset action
                      </button>
                      <span
                        data-testid="action-status"
                        className="font-mono text-micro text-muted-foreground"
                      >
                        state: {actionStatus}
                      </span>
                    </div>
                  </div>

                  <div className="flex w-full max-w-xs flex-col items-center gap-2">
                    <GlassSlideToConfirm
                      key={slideResetKey}
                      size="md"
                      pendingLabel="Confirming"
                      successLabel="Confirmed"
                      errorLabel="Retry slide"
                      fillClassName="bg-[#3291ff] text-white"
                      onConfirm={runSlideConfirm}
                    >
                      Slide to confirm
                    </GlassSlideToConfirm>
                    <div className="flex items-center gap-3 text-caption text-muted-foreground">
                      <span data-testid="slide-status" className="font-mono text-micro">
                        slide: {slideStatus}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSlideResetKey((n) => n + 1);
                          setSlideStatus('idle');
                        }}
                        className="cursor-pointer underline underline-offset-4 hover:text-foreground"
                      >
                        Reset slide
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section 2: Cards, Permission Toggle, Inputs & Pickers */}
        {showSection('controls') && (
          <section aria-labelledby="heading-controls" className="border-b border-rail">
            <div className={`${column} px-4 py-8 sm:px-6 sm:py-10`}>
              <Rivets at={['bl', 'br']} />
              <div className="mb-6">
                <h2 id="heading-controls" className="font-display text-title text-foreground">
                  Cards, Permission Toggle &amp; Controls
                </h2>
                <p className="text-body-sm text-muted-foreground">
                  All controls are interactive and bound to local component state.
                </p>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
                {/* GlassCards over structured non-gradient backdrop */}
                <div className="relative isolate flex min-h-[320px] min-w-0 flex-col items-center justify-center gap-4 overflow-hidden rounded-[28px] bg-stage p-4 sm:p-6">
                  <StageGrid />
                  {/* Solid reference-palette anchor circles behind GlassCard so refraction is tangible without gradients */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute top-8 left-8 -z-10 size-24 rounded-full bg-[#3291ff]/75"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute right-10 bottom-8 -z-10 size-20 rounded-full bg-[#007044]/65 dark:bg-[#4fd6a0]/55"
                  />

                  <GlassCard className="w-full max-w-md p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-caption font-medium text-muted-foreground">
                          Frosted GlassCard
                        </span>
                        <h3 className="text-body font-semibold text-foreground">
                          Platform Capability Check
                        </h3>
                      </div>
                      <HugeiconsIcon
                        icon={Shield01Icon}
                        className="size-5 shrink-0 text-[#3291ff]"
                      />
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-2 text-caption">
                      <div className="rounded-xl border border-border bg-background/60 px-3 py-2">
                        <dt className="text-muted-foreground">Renderer</dt>
                        <dd className="font-mono font-medium text-foreground">
                          {capabilities.webgl2 ? 'WebGL2 active' : 'CSS fallback'}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-border bg-background/60 px-3 py-2">
                        <dt className="text-muted-foreground">ViewTransition</dt>
                        <dd className="font-mono font-medium text-foreground">
                          {capabilities.viewTransitions ? 'supported' : 'fallback'}
                        </dd>
                      </div>
                    </dl>
                  </GlassCard>

                  <GlassCard
                    material="tinted"
                    className="w-full max-w-md border border-border bg-surface p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-ui font-medium text-foreground">Tinted Surface Card</p>
                        <p className="text-caption text-muted-foreground">
                          Uses surface token (#ffffff / #0d0e10) for crisp long-form reading.
                        </p>
                      </div>
                      <HugeiconsIcon
                        icon={CheckmarkCircle02Icon}
                        className="size-5 shrink-0 text-[var(--kind-new)]"
                      />
                    </div>
                  </GlassCard>
                </div>

                {/* Permission Toggle, Checkbox, Slider, Input, Select */}
                <div className="flex min-w-0 flex-col justify-between gap-5 rounded-[28px] bg-stage p-4 sm:p-6">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
                      <Switch
                        label="Example site permission"
                        description="Dev-only toggle — no browser extension active"
                        checked={permissionAllowed}
                        onChange={(next) => {
                          setPermissionAllowed(next);
                          toast(next ? 'Preview permission allowed' : 'Preview permission paused');
                        }}
                      />
                      <span
                        data-testid="permission-status"
                        className="rounded-full border border-border bg-muted px-2.5 py-1 font-mono text-micro text-foreground"
                      >
                        {permissionAllowed ? 'Allowed' : 'Paused'}
                      </span>
                    </div>

                    <div className="rounded-2xl border border-border bg-surface p-4">
                      <Checkbox
                        label="Require explicit user review before applying"
                        description="Reflects AURIS consent-first control semantics"
                        checked={explicitReview}
                        onChange={setExplicitReview}
                      />
                    </div>

                    <div className="rounded-2xl border border-border bg-surface px-4 py-3">
                      <RangeSlider
                        label="Preview sensitivity"
                        min={0}
                        max={100}
                        step={5}
                        value={sensitivity}
                        onChange={setSensitivity}
                        showValue
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field invalid={!phraseValid} className="flex flex-col gap-2">
                      <FieldLabel className="text-sm font-medium text-foreground">
                        Sample draft input
                      </FieldLabel>
                      <GlassInput
                        value={phrase}
                        onValueChange={(v) => {
                          setPhrase(v);
                          if (!phraseValid && v.trim().length >= 3) {
                            setPhraseValid(true);
                            setPhraseFeedback('');
                          }
                        }}
                        placeholder="Type at least 3 chars…"
                        clearable
                        shake={!phraseValid}
                      />
                      <GlassInputError match={!phraseValid}>
                        Enter at least 3 characters to validate.
                      </GlassInputError>
                      <div className="flex items-center gap-2">
                        <GlassButton
                          size="sm"
                          onClick={() => validatePhrase(phrase)}
                        >
                          Validate input
                        </GlassButton>
                        {phraseFeedback && (
                          <span className="text-caption text-muted-foreground">
                            {phraseFeedback}
                          </span>
                        )}
                      </div>
                    </Field>

                    <div className="flex flex-col gap-2">
                      <GlassSelect
                        className="!w-full"
                        label="Reading level (dev)"
                        placeholder="Select level"
                        value={grade}
                        onValueChange={setGrade}
                        options={[
                          { value: 'grade-6', label: 'Grade 6' },
                          { value: 'grade-7', label: 'Grade 7' },
                          { value: 'grade-8', label: 'Grade 8' },
                        ]}
                      />
                      <p className="font-mono text-micro text-muted-foreground">
                        selected: {grade ?? 'none'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section 3: Date Reel, Dialog, Popover, Toast */}
        {showSection('overlays') && (
          <section aria-labelledby="heading-overlays">
            <div className={`${column} px-4 py-8 sm:px-6 sm:py-10`}>
              <Rivets at={['bl', 'br']} />
              <div className="mb-6">
                <h2 id="heading-overlays" className="font-display text-title text-foreground">
                  Date Reel, Dialog, Popover &amp; Toast
                </h2>
                <p className="text-body-sm text-muted-foreground">
                  UI SDK keyboard/focus/ARIA primitives paired with upstream Liquid Glass surfaces.
                </p>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
                {/* Date Reel */}
                <div className="flex min-h-[340px] min-w-0 flex-col items-center justify-center gap-4 overflow-hidden rounded-[28px] bg-stage p-4 sm:p-5">
                  <GlassDateReel
                    aria-label="Preview reminder schedule"
                    controller={dateController}
                    defaultValue={initialDate}
                    minuteStep={5}
                    onValueChange={setReelValue}
                  />
                  <div className="flex flex-wrap justify-center gap-2">
                    <GlassButton
                      size="sm"
                      material="tinted"
                      className="bg-[#3291ff] text-white"
                      onClick={() => {
                        const d = new Date();
                        d.setHours(Math.min(23, d.getHours() + 1), 0, 0, 0);
                        dateController.setValue(toIso(d));
                      }}
                    >
                      In 1 hour
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      onClick={() => dateController.setValue(offsetDate(1, 9))}
                    >
                      Tomorrow, 9:00
                    </GlassButton>
                  </div>
                  <p
                    aria-live="polite"
                    data-testid="date-reel-readout"
                    className="font-mono text-caption text-muted-foreground tabular-nums"
                  >
                    {formattedReel
                      ? formattedReel.toLocaleString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                      : 'Select a date'}
                  </p>
                </div>

                {/* Dialog, Popover & Toast */}
                <div className="relative isolate flex min-h-[340px] min-w-0 flex-col items-center justify-center gap-5 overflow-hidden rounded-[28px] bg-stage p-4 sm:p-6">
                  <StageGrid />
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <GlassDialog>
                      <GlassDialogTrigger
                        size="lg"
                        icon={<HugeiconsIcon icon={PencilIcon} />}
                        iconPosition="start"
                      >
                        {dialogTitle}
                      </GlassDialogTrigger>
                      <GlassDialogContent>
                        <GlassDialogTitle>Rename Preview Item</GlassDialogTitle>
                        <GlassDialogDescription>
                          Updates only the local Stage 02 gallery label.
                        </GlassDialogDescription>
                        <form
                          method="dialog"
                          className="flex flex-col gap-4"
                          onSubmit={(event) => {
                            const next = String(
                              new FormData(event.currentTarget).get('label') ?? '',
                            ).trim();
                            if (next) {
                              setDialogTitle(next);
                              toast.success('Updated gallery label', { description: next });
                            }
                          }}
                        >
                          <input
                            name="label"
                            aria-label="Preview label"
                            defaultValue={dialogTitle}
                            required
                            autoComplete="off"
                            className="-mx-2 h-12 rounded-full bg-current/8 px-5 outline-none placeholder:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
                          />
                          <GlassDialogFooter>
                            <GlassDialogClose>Cancel</GlassDialogClose>
                            <GlassDialogClose type="submit" variant="solid">
                              Save
                            </GlassDialogClose>
                          </GlassDialogFooter>
                        </form>
                      </GlassDialogContent>
                    </GlassDialog>

                    <GlassPopover>
                      <GlassPopoverTrigger>
                        <HugeiconsIcon icon={AlarmClockIcon} />
                        {popoverNote ?? 'Reminder preset'}
                      </GlassPopoverTrigger>
                      <GlassPopoverContent>
                        <GlassPopoverTitle>Quick Preset</GlassPopoverTitle>
                        <GlassPopoverDescription>
                          Choose a reminder cadence for this gallery preview.
                        </GlassPopoverDescription>
                        <div className="flex flex-col gap-1.5">
                          {['Daily check-in', 'Weekly summary', 'Paused'].map((choice) => (
                            <GlassPopoverClose
                              key={choice}
                              className="justify-start px-4"
                              onClick={() => setPopoverNote(choice)}
                            >
                              {choice}
                            </GlassPopoverClose>
                          ))}
                        </div>
                      </GlassPopoverContent>
                    </GlassPopover>

                    <GlassButton
                      size="lg"
                      icon={<HugeiconsIcon icon={Notification01Icon} />}
                      iconPosition="start"
                      onClick={() =>
                        toast.info('Gallery notification', {
                          description: `Theme: ${theme} · WebGL2: ${capabilities.webgl2 ? 'on' : 'fallback'}`,
                        })
                      }
                    >
                      Trigger Toast
                    </GlassButton>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
