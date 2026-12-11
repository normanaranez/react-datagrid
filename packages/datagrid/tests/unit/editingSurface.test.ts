import { describe, expect, test } from 'vitest';
import { resolveHotkeys } from '../../src/features/hotkeys/useGridHotkeys';
import { en } from '../../src/features/i18n/locales/en';

describe('cell editing surface', () => {
  test('clearCells defaults to Delete and can be disabled', () => {
    expect(resolveHotkeys().clearCells).toBe('Delete');
    expect(resolveHotkeys({ bindings: { clearCells: null } }).clearCells).toBeUndefined();
  });

  test('editing strings are in the English locale', () => {
    expect(en.editCell('Price')).toBe('Edit Price');
    expect(en.editSaving).toBe('Saving…');
    expect(en.editSaveFailed).toBe("Couldn't save this change");
    expect(en.editInvalid('Required')).toBe('Invalid value: Required');
    expect(en.pasteSkipped(3)).toBe("3 cells weren't pasted because they aren't editable or valid");
    expect(en.pasteSkipped(1)).toBe("1 cell wasn't pasted because it isn't editable or valid");
    expect(en.cellsCleared(4)).toBe('Cleared 4 cells');
    expect(en.cellsCleared(1)).toBe('Cleared 1 cell');
    expect(en.shortcutLabels.clearCells).toBe('Clear cells');
    expect(en.shortcutLabels.edit).toBe('Edit cell');
    expect(en.shortcutLabels.cancelEdit).toBe('Cancel editing');
    expect(en.shortcutLabels.nextCell).toBe('Save and edit next cell');
  });
});
