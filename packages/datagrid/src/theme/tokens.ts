import type { ColorMode, Density } from '../types';

/** Colour, typography and elevation tokens. Each maps to a `--dg-*` CSS variable. */
export interface GridTokens {
  bg: string;
  headerBg: string;
  headerText: string;
  border: string;
  rowHover: string;
  rowSelected: string;
  rowStripe: string;
  rangeBg: string;
  rangeBorder: string;
  text: string;
  textMuted: string;
  accent: string;
  accentText: string;
  danger: string;
  radius: string;
  font: string;
  fontSize: string;
  headerFontWeight: string;
  pinnedShadow: string;
  focusRing: string;
  menuBg: string;
  menuShadow: string;
  inputBg: string;
  inputBorder: string;
  overlayBg: string;
  skeleton: string;
}

/** Sizes that change with density. */
export interface DensityTokens {
  rowHeight: number;
  headerHeight: number;
  cellPaddingX: number;
}

export interface GridTheme {
  name: string;
  light: GridTokens;
  dark: GridTokens;
  density: Record<Density, DensityTokens>;
}

/** Overrides applied on top of a base theme (the default theme when omitted). */
export interface ThemeOverrides {
  base?: GridTheme;
  name?: string;
  light?: Partial<GridTokens>;
  dark?: Partial<GridTokens>;
  density?: Partial<Record<Density, Partial<DensityTokens>>>;
}

export type ThemeInput = GridTheme | ThemeOverrides;

/** CSS variable name for each token. */
export const tokenVar: Record<keyof GridTokens, string> = {
  bg: '--dg-bg',
  headerBg: '--dg-header-bg',
  headerText: '--dg-header-text',
  border: '--dg-border',
  rowHover: '--dg-row-hover',
  rowSelected: '--dg-row-selected',
  rowStripe: '--dg-row-stripe',
  rangeBg: '--dg-range-bg',
  rangeBorder: '--dg-range-border',
  text: '--dg-text',
  textMuted: '--dg-text-muted',
  accent: '--dg-accent',
  accentText: '--dg-accent-text',
  danger: '--dg-danger',
  radius: '--dg-radius',
  font: '--dg-font',
  fontSize: '--dg-font-size',
  headerFontWeight: '--dg-header-font-weight',
  pinnedShadow: '--dg-pinned-shadow',
  focusRing: '--dg-focus-ring',
  menuBg: '--dg-menu-bg',
  menuShadow: '--dg-menu-shadow',
  inputBg: '--dg-input-bg',
  inputBorder: '--dg-input-border',
  overlayBg: '--dg-overlay-bg',
  skeleton: '--dg-skeleton',
};

export const defaultDensity: Record<Density, DensityTokens> = {
  compact: { rowHeight: 28, headerHeight: 32, cellPaddingX: 8 },
  standard: { rowHeight: 36, headerHeight: 40, cellPaddingX: 12 },
  comfortable: { rowHeight: 48, headerHeight: 52, cellPaddingX: 16 },
};

/**
 * Merges a theme input over its base: a full `GridTheme` replaces every token,
 * overrides only replace the tokens they name.
 */
export function resolveTheme(input: ThemeInput | undefined, fallback: GridTheme): GridTheme {
  if (!input) return fallback;
  const overrides: ThemeOverrides = input;
  const base = overrides.base ?? fallback;
  const density = { ...base.density };
  for (const key of Object.keys(density) as Density[]) {
    density[key] = { ...base.density[key], ...overrides.density?.[key] };
  }
  return {
    name: overrides.name ?? base.name,
    light: { ...base.light, ...overrides.light },
    dark: { ...base.dark, ...overrides.dark },
    density,
  };
}

/** Converts a theme to the CSS variables set on the grid root. */
export function themeToCssVars(theme: GridTheme, mode: ColorMode, density: Density): Record<string, string> {
  const tokens = theme[mode];
  const vars: Record<string, string> = {};
  for (const key of Object.keys(tokenVar) as (keyof GridTokens)[]) {
    vars[tokenVar[key]] = tokens[key];
  }
  const d = theme.density[density];
  vars['--dg-row-height'] = `${d.rowHeight}px`;
  vars['--dg-header-height'] = `${d.headerHeight}px`;
  vars['--dg-cell-px'] = `${d.cellPaddingX}px`;
  return vars;
}
