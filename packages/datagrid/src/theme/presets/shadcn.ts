import type { GridTheme, GridTokens } from '../tokens';
import { defaultTheme } from './default';

/**
 * shadcn/ui: reads the consumer's existing shadcn CSS variables (`--background`,
 * `--border`, `--primary`…), with fallbacks so the grid still renders without them.
 * Dark mode follows whatever the app sets on `.dark`, so both modes share tokens.
 */
const tokens: GridTokens = {
  ...defaultTheme.light,
  bg: 'var(--background, #ffffff)',
  headerBg: 'var(--background, #ffffff)',
  headerText: 'var(--muted-foreground, #71717a)',
  border: 'var(--border, #e4e4e7)',
  rowHover: 'color-mix(in oklab, var(--muted, #f4f4f5) 50%, transparent)',
  rowSelected: 'var(--muted, #f4f4f5)',
  rowStripe: 'var(--background, #ffffff)',
  rangeBg: 'color-mix(in oklab, var(--primary, #18181b) 10%, transparent)',
  rangeBorder: 'var(--primary, #18181b)',
  text: 'var(--foreground, #09090b)',
  textMuted: 'var(--muted-foreground, #71717a)',
  accent: 'var(--primary, #18181b)',
  accentText: 'var(--primary-foreground, #fafafa)',
  danger: 'var(--destructive, #ef4444)',
  radius: 'var(--radius, 0.5rem)',
  font: 'inherit',
  fontSize: '14px',
  headerFontWeight: '500',
  pinnedShadow: '1px 0 0 var(--border, #e4e4e7)',
  focusRing: 'var(--ring, #a1a1aa)',
  menuBg: 'var(--popover, #ffffff)',
  menuShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1), 0 0 0 1px var(--border, #e4e4e7)',
  inputBg: 'transparent',
  inputBorder: 'var(--input, #e4e4e7)',
  overlayBg: 'color-mix(in oklab, var(--background, #ffffff) 75%, transparent)',
  skeleton: 'var(--muted, #f4f4f5)',
};

export const shadcnTheme: GridTheme = {
  name: 'shadcn',
  light: tokens,
  dark: tokens,
  density: {
    compact: { rowHeight: 33, headerHeight: 36, cellPaddingX: 8 },
    standard: { rowHeight: 41, headerHeight: 40, cellPaddingX: 8 },
    comfortable: { rowHeight: 53, headerHeight: 48, cellPaddingX: 12 },
  },
};
