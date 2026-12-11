'use client';
import { useEffect, useId, useRef, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import type { RowData } from '@tanstack/react-table';
import type { EditMove, GridColumnMeta, GridRow } from '../../types';
import { useGridUi } from '../../components/GridContext';
import type { EditingInternal } from './useCellEditing';
import type { EditorKind } from './parse';

export interface CellEditorHostProps<TData extends RowData> {
  row: GridRow<TData>;
  columnId: string;
  meta: GridColumnMeta;
  editor: EditorKind;
  /** Whether this editor should take focus (the active cell; in row mode, the others don't). */
  active: boolean;
}

/** The editor shown in a cell while it is edited: a built-in input, or the column's own component. */
export function CellEditor<TData extends RowData>({ row, columnId, meta, editor, active }: CellEditorHostProps<TData>) {
  const ui = useGridUi<TData>();
  const { grid } = ui;
  const editing = grid.editing as EditingInternal<TData>;
  const rowId = row.id;
  const draft = editing.getDraft(rowId, columnId);
  const error = editing.getError(rowId, columnId);
  const label = grid.locale.editCell(grid.getLabel(columnId));
  const errorId = useId();
  const ref = useRef<HTMLElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const initialText = active ? editing.initialText : undefined;

  // Focus the editor when it becomes the active one. With typed text, the caret goes after it; otherwise select all.
  useEffect(() => {
    if (!active) return;
    const el = ref.current ?? wrapperRef.current?.querySelector<HTMLElement>('input, select, textarea, [tabindex]');
    if (!el) return;
    el.focus({ preventScroll: true });
    if (el instanceof HTMLInputElement && el.type === 'text') {
      if (initialText !== undefined) el.setSelectionRange(el.value.length, el.value.length);
      else el.select();
    }
    // Only when this editor becomes active.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const finish = (move: EditMove | 'cancel') => {
    if (move === 'cancel') {
      editing.stop({ cancel: true });
      ui.focusCell(rowId, columnId);
      return;
    }
    if (editing.mode === 'row' && (move === 'next' || move === 'previous')) {
      ui.moveRowEditor(rowId, columnId, move);
      return;
    }
    editing.commit(move);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // Keys typed in an editor never reach the grid's navigation.
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      finish('cancel');
    } else if (e.key === 'Enter' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      finish(e.shiftKey ? 'up' : 'down');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      finish(e.shiftKey ? 'previous' : 'next');
    }
  };

  // Blur commits, unless focus stays in this cell (or, in row mode, in this row).
  const onBlur = (e: FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && wrapperRef.current?.contains(next)) return;
    if (editing.mode === 'row') {
      const rowEl = wrapperRef.current?.closest('[role="row"]');
      // The row's detail panel lives inside the row element but isn't part of the row edit. Only this row's panel counts:
      // a grid nested in an outer grid's panel has that panel around all of it.
      const panel = (next as Element | null)?.closest?.('[data-dg-detail]');
      if (next && rowEl?.contains(next) && !(panel && rowEl.contains(panel))) return;
    }
    if (!editing.active) return;
    if (editing.mode === 'row' || (editing.active.rowId === rowId && editing.active.columnId === columnId)) editing.commit('none');
  };

  const set = (value: unknown) => editing.setDraft(rowId, columnId, value);
  const describedBy = error ? errorId : undefined;
  const common = {
    'aria-label': label,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    className: `dg-editor ${ui.classNames.editor ?? ''}`,
  } as const;

  let input: ReactNode;
  if (typeof editor !== 'string') {
    const Custom = editor;
    input = (
      <Custom
        value={draft}
        row={row.original}
        columnId={columnId}
        onChange={set}
        onCommit={(move) => finish(move ?? 'none')}
        onCancel={() => finish('cancel')}
        {...(error ? { error } : {})}
        {...(meta.editorOptions ? { options: meta.editorOptions } : {})}
        ariaLabel={label}
        {...(initialText !== undefined ? { initialText } : {})}
      />
    );
  } else if (editor === 'select') {
    const options = meta.editorOptions ?? [];
    const index = options.findIndex((o) => Object.is(o.value, draft));
    input = (
      <select
        {...common}
        ref={(el) => {
          ref.current = el;
        }}
        value={index < 0 ? '' : String(index)}
        onChange={(e) => {
          const option = options[Number(e.target.value)];
          if (!option) return;
          set(option.value);
          if (editing.mode === 'row') return;
          editing.commit('none');
          ui.focusCell(rowId, columnId);
        }}
      >
        {index < 0 ? <option value="" disabled /> : null}
        {options.map((o, i) => (
          <option key={i} value={String(i)}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else {
    input = (
      <input
        {...common}
        ref={(el) => {
          ref.current = el;
        }}
        type={editor === 'date' ? 'date' : 'text'}
        inputMode={editor === 'number' ? 'decimal' : undefined}
        value={String(draft ?? '')}
        onChange={(e) => set(e.target.value)}
      />
    );
  }

  return (
    <div ref={wrapperRef} className="dg-editor-wrap" onKeyDown={onKeyDown} onBlur={onBlur}>
      {input}
      {error ? (
        <div id={errorId} className="dg-edit-msg">
          {error}
        </div>
      ) : null}
    </div>
  );
}
