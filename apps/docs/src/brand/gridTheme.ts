import type { ComponentProps } from 'react';
import { themes, type DataGridThemeProvider, type ThemeName, type ThemeOverrides } from '@normanaranez/react-gridwise';

const font = '"Inter Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * The GridWise brand theme for every grid in the docs. Docs-only (not a library preset),
 * built from the logo palette with the contrast rules in the redesign spec:
 * light mode uses blue-700 for focus and accents, dark mode uses blue-400 / mint-400.
 */
export const gridwiseTheme: ThemeOverrides = {
  name: 'gridwise',
  light: {
    bg: '#ffffff',
    headerBg: '#f5f8ff',
    headerText: '#0b1b3f',
    border: 'rgba(11, 27, 63, 0.10)',
    rowHover: 'rgba(1, 107, 248, 0.05)',
    rowSelected: 'rgba(2, 124, 254, 0.12)',
    rowStripe: '#ffffff',
    rangeBg: 'rgba(2, 124, 254, 0.10)',
    rangeBorder: '#136cd7',
    text: '#0b1b3f',
    textMuted: 'rgba(11, 27, 63, 0.70)',
    accent: '#016bf8',
    accentText: '#ffffff',
    radius: '8px',
    font,
    fontSize: '13px',
    headerFontWeight: '600',
    pinnedShadow: '0 0 0 1px rgba(11, 27, 63, 0.10), 4px 0 8px -4px rgba(11, 27, 63, 0.18)',
    focusRing: '#136cd7',
    menuBg: '#ffffff',
    menuShadow: '0 12px 32px -12px rgba(11, 27, 63, 0.35), 0 0 0 1px rgba(11, 27, 63, 0.08)',
    inputBg: '#ffffff',
    inputBorder: 'rgba(11, 27, 63, 0.45)',
    overlayBg: 'rgba(255, 255, 255, 0.78)',
    skeleton: '#f5f8ff',
  },
  dark: {
    bg: '#010a21',
    headerBg: '#01154c',
    headerText: '#ffffff',
    border: '#002474',
    rowHover: 'rgba(10, 53, 116, 0.55)',
    rowSelected: 'rgba(2, 124, 254, 0.15)',
    rowStripe: '#010a21',
    rangeBg: 'rgba(2, 124, 254, 0.18)',
    rangeBorder: '#009af9',
    text: 'rgba(255, 255, 255, 0.88)',
    textMuted: 'rgba(255, 255, 255, 0.62)',
    accent: '#009af9',
    accentText: '#010a21',
    radius: '8px',
    font,
    fontSize: '13px',
    headerFontWeight: '600',
    pinnedShadow: '0 0 0 1px #002474, 4px 0 10px -4px rgba(0, 0, 0, 0.7)',
    focusRing: '#30f5c4',
    menuBg: '#01154c',
    menuShadow: '0 16px 40px -12px rgba(0, 0, 0, 0.8), 0 0 0 1px #002474',
    inputBg: '#010a21',
    inputBorder: '#136cd7',
    overlayBg: 'rgba(1, 10, 33, 0.78)',
    skeleton: '#01154c',
  },
};

export type DocsThemeName = ThemeName | 'gridwise';
type GridThemeInput = NonNullable<ComponentProps<typeof DataGridThemeProvider>['theme']>;

/** The docs' theme picker offers the GridWise brand theme plus the library presets. */
export function gridThemeFor(name: DocsThemeName): GridThemeInput {
  return name === 'gridwise' ? gridwiseTheme : themes[name];
}
