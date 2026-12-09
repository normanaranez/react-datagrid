import type { GridTheme } from '../tokens';
import { defaultTheme } from './default';

const font =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';

/** Chakra UI: teal accent, gray.100 borders, uppercase-feel headers, md radius. */
export const chakraTheme: GridTheme = {
  name: 'chakra',
  light: {
    ...defaultTheme.light,
    bg: '#ffffff',
    headerBg: '#ffffff',
    headerText: '#4a5568',
    border: '#edf2f7',
    rowHover: '#f7fafc',
    rowSelected: '#e6fffa',
    rangeBg: 'rgba(49, 151, 149, 0.12)',
    rangeBorder: '#319795',
    text: '#1a202c',
    textMuted: '#718096',
    accent: '#319795',
    danger: '#e53e3e',
    radius: '0.375rem',
    font,
    fontSize: '14px',
    headerFontWeight: '700',
    focusRing: 'rgba(66, 153, 225, 0.6)',
    menuShadow: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)',
    inputBorder: '#e2e8f0',
  },
  dark: {
    ...defaultTheme.dark,
    bg: '#1a202c',
    headerBg: '#1a202c',
    headerText: '#a0aec0',
    border: '#2d3748',
    rowHover: '#2d3748',
    rowSelected: '#234e52',
    rangeBg: 'rgba(129, 230, 217, 0.16)',
    rangeBorder: '#81e6d9',
    text: 'rgba(255, 255, 255, 0.92)',
    textMuted: '#a0aec0',
    accent: '#81e6d9',
    accentText: '#1a202c',
    danger: '#fc8181',
    radius: '0.375rem',
    font,
    fontSize: '14px',
    headerFontWeight: '700',
    focusRing: 'rgba(99, 179, 237, 0.6)',
    menuBg: '#2d3748',
    inputBg: '#1a202c',
    inputBorder: '#4a5568',
    overlayBg: 'rgba(26, 32, 44, 0.75)',
    skeleton: '#2d3748',
  },
  density: {
    compact: { rowHeight: 32, headerHeight: 32, cellPaddingX: 16 },
    standard: { rowHeight: 41, headerHeight: 41, cellPaddingX: 24 },
    comfortable: { rowHeight: 57, headerHeight: 49, cellPaddingX: 32 },
  },
};
