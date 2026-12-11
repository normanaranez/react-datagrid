import { expect, test } from 'vitest';
import { en, type GridLocale } from '../../src';

test('the locale has no unused sortOrder string', () => {
  expect(en).not.toHaveProperty('sortOrder');
});

test('shortcut labels only accept known shortcut names', () => {
  const custom: Partial<GridLocale> = {
    shortcutLabels: {
      copy: 'Kopieren',
      // @ts-expect-error a misspelt action name is a type error
      cpoy: 'Kopieren',
    },
  };
  expect(custom.shortcutLabels?.copy).toBe('Kopieren');
});
