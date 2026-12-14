// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  AURIS_UI_STAGE,
  AurisMark,
  AurisWordmark,
  ConnectArcs,
  LAUNCH_MS,
  LAUNCH_STATIC_MS,
  LaunchLogo,
  ModelReadinessMark,
  StoryFlowArt,
  StoryCoverArt,
  ThoughtLine,
  modelStatusLabel,
  BAR,
  GlassActionButton,
  GlassBadge,
  GlassButton,
  GlassButtonGroup,
  GlassCard,
  GlassDateReel,
  GlassDialog,
  GlassInput,
  GlassPopover,
  GlassSelect,
  GlassSlideToConfirm,
  GlassTabs,
  GlassToaster,
  PALETTE,
  RangeSlider,
  Switch,
  Checkbox,
  THEME_KEY,
  TURN,
  setTheme,
  turnTheme,
} from './index.js';

describe('@auris/ui', () => {
  it('exports Stage 02 verbatim Liquid Glass components and AURIS brand/theme', () => {
    expect(AURIS_UI_STAGE).toBe('02-design');
    expect(GlassButton).toBeTypeOf('function');
    expect(GlassActionButton).toBeTypeOf('function');
    expect(GlassTabs).toBeTypeOf('function');
    expect(GlassBadge).toBeTypeOf('function');
    expect(GlassSlideToConfirm).toBeTypeOf('function');
    expect(GlassCard).toBeTypeOf('function');
    expect(GlassButtonGroup).toBeTypeOf('function');
    expect(GlassDialog).toBeTypeOf('function');
    expect(GlassDateReel).toBeTypeOf('function');
    expect(GlassSelect).toBeTypeOf('function');
    expect(GlassPopover).toBeTypeOf('function');
    expect(GlassInput).toBeTypeOf('function');
    expect(GlassToaster).toBeTypeOf('function');
    expect(Switch).toBeTypeOf('function');
    expect(Checkbox).toBeTypeOf('function');
    expect(RangeSlider).toBeTypeOf('function');
    expect(AurisMark).toBeTypeOf('function');
    expect(AurisWordmark).toBeTypeOf('function');
    expect(StoryCoverArt).toBeTypeOf('function');
  });

  it('exports Signature motion primitives bound to real model states', () => {
    expect(LaunchLogo).toBeTypeOf('function');
    expect(ModelReadinessMark).toBeTypeOf('function');
    expect(ThoughtLine).toBeTypeOf('function');
    expect(ConnectArcs).toBeTypeOf('function');
    expect(StoryFlowArt).toBeTypeOf('function');
    expect(LAUNCH_MS).toBeGreaterThanOrEqual(800);
    expect(LAUNCH_MS).toBeLessThanOrEqual(1500);
    expect(LAUNCH_STATIC_MS).toBeLessThan(LAUNCH_MS);
    expect(modelStatusLabel('ready')).toContain('auris-qwen');
    expect(modelStatusLabel('loading')).toContain('Warming up');
    expect(modelStatusLabel('registering')).toContain('Registering');
    expect(modelStatusLabel('offline')).toContain('unavailable');
    expect(modelStatusLabel('idle')).toContain('auris-qwen');
  });

  it('preserves exact upstream TURN and PALETTE values and falls back cleanly without WebGL/ViewTransition', () => {
    expect(TURN.look).toBe('band');
    expect(TURN.gather).toBe(620);
    expect(TURN.run).toBe(2700);
    expect(PALETTE.dark.a).toEqual([0.6845, 0.4668, 0.5485]);
    expect(PALETTE.light.a).toEqual([0.2145, 0.5587, 0.8347]);
    expect(BAR).toEqual({ light: '#fbfbfc', dark: '#08090a' });

    const btn = document.createElement('button');
    document.body.appendChild(btn);
    setTheme('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem(THEME_KEY)).toBe('light');

    turnTheme('dark', btn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    btn.remove();
  });
});
