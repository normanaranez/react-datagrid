'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { ColorMode, Density } from '../types';
import type { ThemeInput } from './tokens';

export interface ThemeContextValue {
  theme?: ThemeInput;
  colorMode?: ColorMode;
  density?: Density;
}

const ThemeContext = createContext<ThemeContextValue>({});

/** Applies a theme to every `DataGrid` below it. A grid's own `theme` prop wins. */
export function DataGridThemeProvider({
  theme,
  colorMode,
  density,
  children,
}: ThemeContextValue & { children: ReactNode }) {
  const value: ThemeContextValue = {};
  if (theme) value.theme = theme;
  if (colorMode) value.colorMode = colorMode;
  if (density) value.density = density;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeContext(): ThemeContextValue {
  return useContext(ThemeContext);
}
