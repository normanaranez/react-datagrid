'use client';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { SelectionMode, SelectionState } from '../../types';

/* Pure selection operations (unit-tested). */

export const emptySelection: SelectionState = { mode: 'some', selectedIds: [] };

export function isRowSelected(state: SelectionState, id: string): boolean {
  return state.mode === 'all' ? !state.excludedIds.includes(id) : state.selectedIds.includes(id);
}

export function toggleRow(state: SelectionState, id: string, mode: SelectionMode): SelectionState {
  if (mode === 'none') return state;
  const selected = isRowSelected(state, id);
  if (mode === 'single') return { mode: 'some', selectedIds: selected ? [] : [id] };
  if (state.mode === 'all') {
    return {
      mode: 'all',
      excludedIds: selected ? [...state.excludedIds, id] : state.excludedIds.filter((x) => x !== id),
    };
  }
  return {
    mode: 'some',
    selectedIds: selected ? state.selectedIds.filter((x) => x !== id) : [...state.selectedIds, id],
  };
}

export function setRowsSelected(state: SelectionState, ids: readonly string[], value: boolean): SelectionState {
  if (state.mode === 'all') {
    const excluded = new Set(state.excludedIds);
    for (const id of ids) {
      if (value) excluded.delete(id);
      else excluded.add(id);
    }
    return { mode: 'all', excludedIds: [...excluded] };
  }
  const selected = new Set(state.selectedIds);
  for (const id of ids) {
    if (value) selected.add(id);
    else selected.delete(id);
  }
  return { mode: 'some', selectedIds: [...selected] };
}

export function selectAllAcrossPages(): SelectionState {
  return { mode: 'all', excludedIds: [] };
}

/** Number of selected rows. `totalCount` is needed to count `mode: 'all'`. */
export function countSelected(state: SelectionState, totalCount: number | undefined): number | undefined {
  if (state.mode === 'some') return state.selectedIds.length;
  return totalCount === undefined ? undefined : Math.max(0, totalCount - state.excludedIds.length);
}

export interface RowSelectionApi {
  state: SelectionState;
  isSelected: (id: string) => boolean;
  /** Click semantics: plain click selects only this row, Ctrl/Cmd toggles, Shift selects a range. */
  handleRowClick: (id: string, index: number, event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => void;
  toggle: (id: string, index?: number, shiftKey?: boolean) => void;
  setRows: (ids: readonly string[], value: boolean) => void;
  selectAllAcrossPages: () => void;
  clear: () => void;
  setState: (state: SelectionState) => void;
  /** Sets the anchor for the next Shift-click range (used by group rows, which select through `setRows`). */
  setAnchor: (index: number) => void;
}

export function useRowSelection(options: {
  mode: SelectionMode;
  /** Row ids at a visible index: one id for a data row, a collapsed group's rows, nothing for an open group. */
  getRowIdsAt: (index: number) => string[];
  isSelectable: (id: string) => boolean;
  onChange?: (state: SelectionState) => void;
}): RowSelectionApi {
  const { mode, getRowIdsAt, isSelectable, onChange } = options;
  const [state, setStateRaw] = useState<SelectionState>(emptySelection);
  const anchor = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const setState = useCallback((next: SelectionState) => {
    setStateRaw(next);
    onChangeRef.current?.(next);
  }, []);

  const selectedSet = useMemo(
    () => new Set(state.mode === 'all' ? state.excludedIds : state.selectedIds),
    [state],
  );
  const isSelected = useCallback(
    (id: string) => (state.mode === 'all' ? !selectedSet.has(id) : selectedSet.has(id)),
    [state.mode, selectedSet],
  );

  const rangeIds = useCallback(
    (from: number, to: number) => {
      const ids: string[] = [];
      for (let i = Math.min(from, to); i <= Math.max(from, to); i++) {
        for (const id of getRowIdsAt(i)) if (isSelectable(id)) ids.push(id);
      }
      return ids;
    },
    [getRowIdsAt, isSelectable],
  );

  const toggle = useCallback<RowSelectionApi['toggle']>(
    (id, index, shiftKey) => {
      if (mode === 'none' || !isSelectable(id)) return;
      if (shiftKey && mode === 'multiple' && anchor.current !== null && index !== undefined) {
        setState(setRowsSelected(state, rangeIds(anchor.current, index), true));
        return;
      }
      if (index !== undefined) anchor.current = index;
      setState(toggleRow(state, id, mode));
    },
    [mode, isSelectable, rangeIds, setState, state],
  );

  const handleRowClick = useCallback<RowSelectionApi['handleRowClick']>(
    (id, index, event) => {
      if (mode === 'none' || !isSelectable(id)) return;
      if (event.shiftKey && mode === 'multiple' && anchor.current !== null) {
        setState(setRowsSelected(emptySelection, rangeIds(anchor.current, index), true));
        return;
      }
      anchor.current = index;
      if ((event.metaKey || event.ctrlKey) && mode === 'multiple') {
        setState(toggleRow(state, id, mode));
        return;
      }
      setState({ mode: 'some', selectedIds: [id] });
    },
    [mode, isSelectable, rangeIds, setState, state],
  );

  return {
    state,
    isSelected,
    handleRowClick,
    toggle,
    setRows: (ids, value) => setState(setRowsSelected(state, ids.filter(isSelectable), value)),
    selectAllAcrossPages: () => setState(selectAllAcrossPages()),
    clear: () => setState(emptySelection),
    setState,
    setAnchor: (index) => {
      anchor.current = index;
    },
  };
}
