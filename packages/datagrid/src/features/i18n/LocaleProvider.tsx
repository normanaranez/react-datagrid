'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { en, type GridLocale } from './locales/en';

const LocaleContext = createContext<GridLocale>(en);

/** Merges partial overrides over English so new strings never render blank. */
export function mergeLocale(overrides?: Partial<GridLocale>, base: GridLocale = en): GridLocale {
  if (!overrides) return base;
  return {
    ...base,
    ...overrides,
    shortcutLabels: { ...base.shortcutLabels, ...overrides.shortcutLabels },
  };
}

export function LocaleProvider({ locale, children }: { locale?: Partial<GridLocale>; children: ReactNode }) {
  const value = useMemo(() => mergeLocale(locale), [locale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): GridLocale {
  return useContext(LocaleContext);
}
