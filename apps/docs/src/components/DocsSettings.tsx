import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DataGridThemeProvider, themes, type ThemeName, type ColorMode } from '@normanaranez/react-datagrid';

export interface DocsSettings {
  themeName: ThemeName;
  colorMode: ColorMode;
  dir: 'ltr' | 'rtl';
  setThemeName: (t: ThemeName) => void;
  setColorMode: (m: ColorMode) => void;
  setDir: (d: 'ltr' | 'rtl') => void;
}

const Ctx = createContext<DocsSettings | null>(null);

function stored<T extends string>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  return (window.localStorage.getItem(`docs:${key}`) as T | null) ?? fallback;
}

/** Docs-wide settings: grid theme preset, light/dark and text direction. */
export function DocsSettingsProvider({ children }: { children: ReactNode }) {
  const prefersDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const [themeName, setThemeName] = useState<ThemeName>(() => stored('theme', 'default'));
  const [colorMode, setColorMode] = useState<ColorMode>(() => stored('mode', prefersDark ? 'dark' : 'light'));
  const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');

  useEffect(() => {
    localStorage.setItem('docs:theme', themeName);
    localStorage.setItem('docs:mode', colorMode);
    document.documentElement.classList.toggle('dark', colorMode === 'dark');
  }, [themeName, colorMode]);

  const value = useMemo(
    () => ({ themeName, colorMode, dir, setThemeName, setColorMode, setDir }),
    [themeName, colorMode, dir],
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
    <DataGridThemeProvider theme={themes[themeName]} colorMode={colorMode}>
      <div dir={dir}>{children}</div>
    </DataGridThemeProvider>
  );
}
