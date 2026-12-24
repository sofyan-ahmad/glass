import { useEffect, useState } from 'react';

export type Appearance = 'light' | 'dark' | 'system';

export interface Theme {
  appearance: Appearance;
  accent: string;
  /** Backdrop blur in px. */
  blur: number;
  /** Corner radius of surfaces in px; the others follow it. */
  radius: number;
  capsules: boolean;
}

export const DEFAULT_THEME: Theme = {
  appearance: 'system',
  accent: '#1f5eff',
  blur: 24,
  radius: 14,
  capsules: false,
};

const KEY = 'glass-playground-theme';
/** The theme the page was opened with, before this script chose one. */
const hostTheme = document.documentElement.dataset.theme;

/** What a visitor chose last time, checked field by field: storage may hold anything. */
function load(): Theme {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Theme>;
    const { appearance, accent, blur, radius, capsules } = saved;
    return {
      appearance:
        appearance === 'light' || appearance === 'dark' ? appearance : DEFAULT_THEME.appearance,
      accent: /^#[0-9a-f]{6}$/i.test(accent ?? '') ? accent! : DEFAULT_THEME.accent,
      blur: typeof blur === 'number' ? blur : DEFAULT_THEME.blur,
      radius: typeof radius === 'number' ? radius : DEFAULT_THEME.radius,
      capsules: capsules === true,
    };
  } catch {
    return DEFAULT_THEME; // no storage in this window, or not ours
  }
}

/** The custom properties a theme sets: what the page applies, and what the visitor copies. */
export function themeTokens(theme: Theme): Record<string, string> {
  return {
    '--lg-accent': theme.accent,
    '--lg-accent-strong': `color-mix(in srgb, ${theme.accent} 85%, black)`,
    '--lg-blur': `${theme.blur}px`,
    '--lg-radius-sm': `${Math.round(theme.radius * 0.7)}px`,
    '--lg-radius-md': `${theme.radius}px`,
    '--lg-radius-lg': `${Math.round(theme.radius * 1.15)}px`,
    '--lg-radius-xl': `${Math.round(theme.radius * 1.45)}px`,
    ...(theme.capsules && { '--lg-btn-radius': '9999px' }),
  };
}

export function useTheme() {
  const [theme, setTheme] = useState(load);

  useEffect(() => {
    const root = document.documentElement;
    const tokens = themeTokens(theme);
    for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value);
    if (!theme.capsules) root.style.removeProperty('--lg-btn-radius');
    try {
      localStorage.setItem(KEY, JSON.stringify(theme));
    } catch {
      // Not kept for next time; everything else still works.
    }
  }, [theme]);

  useEffect(() => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const system = hostTheme ?? (dark.matches ? 'dark' : 'light');
      document.documentElement.dataset.theme =
        theme.appearance === 'system' ? system : theme.appearance;
    };
    apply();
    dark.addEventListener('change', apply);
    return () => dark.removeEventListener('change', apply);
  }, [theme.appearance]);

  const change = (part: Partial<Theme>) => setTheme((last) => ({ ...last, ...part }));
  return { theme, change };
}
