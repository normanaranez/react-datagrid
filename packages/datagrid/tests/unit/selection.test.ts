import { act, renderHook } from '@testing-library/react';
import {
  countSelected,
  emptySelection,
  isRowSelected,
  selectAllAcrossPages,
  setRowsSelected,
  toggleRow,
  useRowSelection,
} from '../../src/features/selection/useRowSelection';
import type { SelectionMode, SelectionState } from '../../src';

const some = (...ids: string[]): SelectionState => ({ mode: 'some', selectedIds: ids });
const all = (...excluded: string[]): SelectionState => ({ mode: 'all', excludedIds: excluded });

describe('isRowSelected', () => {
  it('checks selectedIds in "some" mode', () => {
    expect(isRowSelected(some('a'), 'a')).toBe(true);
    expect(isRowSelected(some('a'), 'b')).toBe(false);
    expect(isRowSelected(emptySelection, 'a')).toBe(false);
  });

  it('treats every id except excludedIds as selected in "all" mode', () => {
    expect(isRowSelected(all('b'), 'a')).toBe(true);
    expect(isRowSelected(all('b'), 'b')).toBe(false);
    expect(isRowSelected(all(), 'anything-on-another-page')).toBe(true);
  });
});

describe('toggleRow', () => {
  it('does nothing in "none" mode', () => {
    const s = some('a');
    expect(toggleRow(s, 'b', 'none')).toBe(s);
  });

  it('single mode selects only the toggled row, or clears it', () => {
    expect(toggleRow(some('a'), 'b', 'single')).toEqual(some('b'));
    expect(toggleRow(some('b'), 'b', 'single')).toEqual(some());
    expect(toggleRow(all(), 'x', 'single')).toEqual(some());
  });

  it('multiple mode adds and removes ids', () => {
    expect(toggleRow(some('a'), 'b', 'multiple')).toEqual(some('a', 'b'));
    expect(toggleRow(some('a', 'b'), 'a', 'multiple')).toEqual(some('b'));
  });

  it('in "all" mode, toggling excludes and re-includes rows', () => {
    expect(toggleRow(all(), 'a', 'multiple')).toEqual(all('a'));
    expect(toggleRow(all('a', 'b'), 'a', 'multiple')).toEqual(all('b'));
  });

  it('does not mutate the input state', () => {
    const s = some('a');
    toggleRow(s, 'b', 'multiple');
    expect(s).toEqual(some('a'));
  });
});

describe('setRowsSelected', () => {
  it('adds and removes many ids in "some" mode without duplicates', () => {
    expect(setRowsSelected(some('a'), ['a', 'b', 'c'], true)).toEqual(some('a', 'b', 'c'));
    expect(setRowsSelected(some('a', 'b', 'c'), ['a', 'c', 'z'], false)).toEqual(some('b'));
  });

  it('updates excludedIds in "all" mode', () => {
    expect(setRowsSelected(all(), ['a', 'b'], false)).toEqual(all('a', 'b'));
    expect(setRowsSelected(all('a', 'b'), ['a'], true)).toEqual(all('b'));
  });

  it('is a no-op for an empty id list', () => {
    expect(setRowsSelected(some('a'), [], true)).toEqual(some('a'));
  });
});

describe('selectAllAcrossPages', () => {
  it('returns "all" mode with nothing excluded', () => {
    expect(selectAllAcrossPages()).toEqual(all());
  });

  it('works with excludedIds after deselecting a few rows', () => {
    let s = selectAllAcrossPages();
    s = toggleRow(s, 'r2', 'multiple');
    s = setRowsSelected(s, ['r5', 'r6'], false);
    expect(isRowSelected(s, 'r1')).toBe(true);
    expect(isRowSelected(s, 'r2')).toBe(false);
    expect(isRowSelected(s, 'r6')).toBe(false);
    expect(countSelected(s, 1000)).toBe(997);
  });
});

describe('countSelected', () => {
  it('counts selectedIds in "some" mode regardless of total', () => {
    expect(countSelected(some('a', 'b'), undefined)).toBe(2);
    expect(countSelected(some(), 10)).toBe(0);
  });

  it('subtracts exclusions from the total in "all" mode', () => {
    expect(countSelected(all('a'), 10)).toBe(9);
    expect(countSelected(all(), 0)).toBe(0);
  });

  it('is undefined in "all" mode without a total, and never negative', () => {
    expect(countSelected(all(), undefined)).toBeUndefined();
    expect(countSelected(all('a', 'b', 'c'), 2)).toBe(0);
  });
});

describe('useRowSelection', () => {
  const ids = ['r0', 'r1', 'r2', 'r3', 'r4'];
  const setup = (mode: SelectionMode, isSelectable: (id: string) => boolean = () => true) => {
    const onChange = vi.fn<(s: SelectionState) => void>();
    const hook = renderHook(() =>
      useRowSelection({ mode, getRowIdsAt: (i) => (ids[i] === undefined ? [] : [ids[i]]), isSelectable, onChange }),
    );
    return { ...hook, onChange };
  };
  const click = { shiftKey: false, metaKey: false, ctrlKey: false };

  it('plain click selects only that row; ctrl-click toggles; shift-click selects a range', () => {
    const { result, onChange } = setup('multiple');
    act(() => result.current.handleRowClick('r1', 1, click));
    expect(result.current.state).toEqual(some('r1'));
    act(() => result.current.handleRowClick('r3', 3, { ...click, ctrlKey: true }));
    expect(result.current.state).toEqual(some('r1', 'r3'));
    act(() => result.current.handleRowClick('r1', 1, { ...click, metaKey: true }));
    expect(result.current.state).toEqual(some('r3'));
    act(() => result.current.handleRowClick('r0', 0, { ...click, shiftKey: true }));
    expect(result.current.state).toEqual(some('r0', 'r1'));
    expect(onChange).toHaveBeenCalledTimes(4);
  });

  it('shift-range skips rows that are not selectable', () => {
    const { result } = setup('multiple', (id) => id !== 'r2');
    act(() => result.current.handleRowClick('r1', 1, click));
    act(() => result.current.handleRowClick('r3', 3, { ...click, shiftKey: true }));
    expect(result.current.state).toEqual(some('r1', 'r3'));
  });

  it('ignores clicks in "none" mode and on unselectable rows', () => {
    const { result, onChange } = setup('none');
    act(() => result.current.handleRowClick('r1', 1, click));
    expect(result.current.state).toEqual(emptySelection);
    const other = setup('multiple', () => false);
    act(() => other.result.current.toggle('r1', 1));
    expect(other.result.current.state).toEqual(emptySelection);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('toggle with shift extends from the last anchor', () => {
    const { result } = setup('multiple');
    act(() => result.current.toggle('r1', 1));
    act(() => result.current.toggle('r3', 3, true));
    expect(result.current.state).toEqual(some('r1', 'r2', 'r3'));
  });

  it('selectAllAcrossPages / setRows / clear', () => {
    const { result } = setup('multiple', (id) => id !== 'r4');
    act(() => result.current.selectAllAcrossPages());
    expect(result.current.isSelected('anything')).toBe(true);
    act(() => result.current.setRows(['r0'], false));
    expect(result.current.state).toEqual(all('r0'));
    expect(result.current.isSelected('r0')).toBe(false);
    act(() => result.current.clear());
    act(() => result.current.setRows(['r3', 'r4'], true));
    expect(result.current.state).toEqual(some('r3'));
  });
});
