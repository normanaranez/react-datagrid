import type { GridTheme } from '../tokens';
import { defaultTheme } from './default';

const font =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif';

/** Ant Design: 14px text, #1677ff primary, 8px radius and light borders. */
export const antdTheme: GridTheme = {
  name: 'antd',
  light: {
    ...defaultTheme.light,
    bg: '#ffffff',
    headerBg: '#fafafa',
    headerText: 'rgba(0, 0, 0, 0.88)',
    border: '#f0f0f0',
    rowHover: '#fafafa',
    rowSelected: '#e6f4ff',
    rangeBg: 'rgba(22, 119, 255, 0.10)',
    rangeBorder: '#1677ff',
    text: 'rgba(0, 0, 0, 0.88)',
    textMuted: 'rgba(0, 0, 0, 0.45)',
    accent: '#1677ff',
    danger: '#ff4d4f',
    radius: '8px',
    font,
    fontSize: '14px',
    headerFontWeight: '600',
    pinnedShadow: 'inset 10px 0 8px -8px rgba(5, 5, 5, 0.06)',
    focusRing: '#1677ff',
    menuShadow:
      '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
    inputBorder: '#d9d9d9',
  },
  dark: {
    ...defaultTheme.dark,
    bg: '#141414',
    headerBg: '#1d1d1d',
    headerText: 'rgba(255, 255, 255, 0.85)',
    border: '#303030',
    rowHover: '#262626',
    rowSelected: '#111a2c',
    rangeBg: 'rgba(22, 104, 220, 0.2)',
    rangeBorder: '#1668dc',
    text: 'rgba(255, 255, 255, 0.85)',
    textMuted: 'rgba(255, 255, 255, 0.45)',
    accent: '#1668dc',
    accentText: '#ffffff',
    danger: '#dc4446',
    radius: '8px',
    font,
    fontSize: '14px',
    focusRing: '#1668dc',
    menuBg: '#1f1f1f',
    inputBg: '#141414',
    inputBorder: '#424242',
    overlayBg: 'rgba(20, 20, 20, 0.75)',
    skeleton: '#303030',
  },
  density: {
    compact: { rowHeight: 39, headerHeight: 39, cellPaddingX: 8 },
    standard: { rowHeight: 47, headerHeight: 47, cellPaddingX: 8 },
    comfortable: { rowHeight: 55, headerHeight: 55, cellPaddingX: 16 },
  },
};
