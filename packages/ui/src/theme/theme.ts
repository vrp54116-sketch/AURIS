import { useEffect, useSyncExternalStore } from 'react';
import { sweepFrom, sweepPage } from '../components/liquid-glass/glass-sweep';

export type Theme = 'light' | 'dark';
export type ThemePreference = Theme | 'system';

export const THEME_KEY = 'auris-theme';
export const BAR: Record<Theme, string> = { light: '#fbfbfc', dark: '#08090a' };

const listeners = new Set<() => void>();

function osTheme(): Theme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getStoredThemePreference(): Theme | null {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

const read = (): Theme => {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
};

/**
 * Exact TURN settings and wave palette from references/liquid-glass/src/site/theme.ts
 * (commit 7780238992b64e7938f45a8273a42c84c7e68f1c, MIT).
 */
export const TURN = {
  look: 'band' as const,
  gather: 620,
  hold: 1,
  strike: 1,
  snap: 440,
  release: 220,
  run: 2700,
  tight: 28,
  curve: 0.12,
  alpha: 1.1,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.15,
  tones: 0,
  soft: 1.2,
  dusk: 0.09,
};

export const PALETTE = {
  dark: {
    a: [0.6845, 0.4668, 0.5485] as [number, number, number],
    b: [0.3523, 0.3275, 0.4449] as [number, number, number],
    c: [0.5, 0.5, 0.5] as [number, number, number],
    d: [0.8777, 0.2144, 0.525] as [number, number, number],
  },
  light: {
    a: [0.2145, 0.5587, 0.8347] as [number, number, number],
    b: [0.258, 0.2285, 0.173] as [number, number, number],
    c: [0.5, 0.5, 0.5] as [number, number, number],
    d: [0.3511, 0.9302, 0.6401] as [number, number, number],
  },
};

function applyThemeAttributes(t: Theme) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', t);
  document.documentElement.style.colorScheme = t;
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
    m.setAttribute('content', BAR[t]);
  }
}

export function setTheme(t: Theme, { persist = true }: { persist?: boolean } = {}) {
  applyThemeAttributes(t);
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      // Storage may be unavailable in restricted contexts
    }
  }
  listeners.forEach((l) => l());

  if (typeof ResizeObserver !== 'undefined' && typeof document !== 'undefined') {
    const swap = new ResizeObserver(() => {
      swap.disconnect();
      if (typeof document.getAnimations === 'function') {
        for (const a of document.getAnimations()) {
          if (typeof CSSTransition !== 'undefined' && a instanceof CSSTransition) {
            a.finish();
          }
        }
      }
    });
    swap.observe(document.documentElement);
  }
}

export function resetThemeToSystem(control?: Element | null) {
  try {
    localStorage.removeItem(THEME_KEY);
  } catch {
    // ignore
  }
  const next = osTheme();
  if (control && next !== read()) {
    turnTheme(next, control, { persist: false });
  } else {
    setTheme(next, { persist: false });
  }
}

const preloadSweep = () => import('../components/liquid-glass/glass-sweep');

export const warmTheme = () => {
  void preloadSweep().catch(() => {});
};

/**
 * Turns the theme from a control using the exact upstream Sweep implementation.
 * Falls back immediately to `setTheme` under reduced motion, missing WebGL,
 * missing View Transitions API, or hidden document.
 */
export function turnTheme(t: Theme, control: Element, { persist = true }: { persist?: boolean } = {}) {
  try {
    const { at, keep, above } = sweepFrom(control, 'center');
    const played = sweepPage({
      at,
      keep,
      above,
      from: 'top',
      colors: null,
      tune: { ...TURN, palette: PALETTE[t] },
      work: Promise.resolve(),
      change: () => setTheme(t, { persist }),
    });
    if (!played) setTheme(t, { persist });
  } catch {
    setTheme(t, { persist });
  }
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => 'light' as Theme,
  );

  useEffect(() => {
    // Ensure initial DOM theme respects stored choice or OS preference
    const stored = getStoredThemePreference();
    const initial = stored ?? osTheme();
    if (read() !== initial) {
      applyThemeAttributes(initial);
      listeners.forEach((l) => l());
    }

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onOsChange = () => {
      if (!getStoredThemePreference()) {
        setTheme(mq.matches ? 'dark' : 'light', { persist: false });
      }
    };
    mq.addEventListener('change', onOsChange);
    return () => mq.removeEventListener('change', onOsChange);
  }, []);

  return [theme, setTheme];
}
