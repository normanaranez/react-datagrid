import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DataGridThemeProvider, themes, type ThemeName, type ColorMode } from '@normanaranez/react-gridwise';
import { gridThemeFor, type DocsThemeName } from '../brand/gridTheme';

export type { DocsThemeName };
export type ColorPreference = 'system' | 'light' | 'dark';

export interface DocsSettings {
  themeName: DocsThemeName;
  /** What the reader chose; `system` follows the OS. */
  colorPreference: ColorPreference;
  /** The mode in effect right now. */
  colorMode: ColorMode;
  dir: 'ltr' | 'rtl';
  setThemeName: (t: DocsThemeName) => void;
  setColorPreference: (p: ColorPreference) => void;
  /** Shortcut for an explicit light or dark choice. */
  setColorMode: (m: ColorMode) => void;
  setDir: (d: 'ltr' | 'rtl') => void;
}

const Ctx = createContext<DocsSettings | null>(null);

function stored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  const v = window.localStorage.getItem(`docs:${key}`) as T | null;
  return v && allowed.includes(v) ? v : fallback;
}

const THEME_NAMES = ['gridwise', ...(Object.keys(themes) as ThemeName[])] as const;

function systemDark() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

/** Docs-wide settings: grid theme preset, light/dark and text direction. */
export function DocsSettingsProvider({ children }: { children: ReactNode }) {
  const [themeName, setThemeName] = useState<DocsThemeName>(() => stored('theme', THEME_NAMES, 'gridwise'));
  // Same storage key and rule as the inline script in index.html, so React agrees with the first paint.
  const [colorPreference, setColorPreference] = useState<ColorPreference>(() =>
    stored('mode', ['system', 'light', 'dark'] as const, 'system'),
  );
  const [isSystemDark, setSystemDark] = useState(systemDark);
  const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const colorMode: ColorMode = colorPreference === 'system' ? (isSystemDark ? 'dark' : 'light') : colorPreference;

  useEffect(() => {
    localStorage.setItem('docs:theme', themeName);
  }, [themeName]);
  useEffect(() => {
    localStorage.setItem('docs:mode', colorPreference);
  }, [colorPreference]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', colorMode === 'dark');
  }, [colorMode]);

  const value = useMemo<DocsSettings>(
    () => ({
      themeName,
      colorPreference,
      colorMode,
      dir,
      setThemeName,
      setColorPreference,
      setColorMode: setColorPreference,
      setDir,
    }),
    [themeName, colorPreference, colorMode, dir],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDocsSettings(): DocsSettings {
  const v = useContext(Ctx);
  if (!v) throw new Error('DocsSettingsProvider missing');
  return v;
}

/** Applies the docs theme switcher to every grid inside. */
export function ExampleFrame({ children }: { children: ReactNode }) {
  const { themeName, colorMode, dir } = useDocsSettings();
  return (
    <DataGridThemeProvider theme={gridThemeFor(themeName)} colorMode={colorMode}>
      <div dir={dir}>{children}</div>
    </DataGridThemeProvider>
  );
}
