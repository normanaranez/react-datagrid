'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RowData } from '@tanstack/react-table';
import type { CellEditParams, EditMove, GridEditingApi, GridRow } from '../../types';
import type { ColumnInfo } from '../../core/columns';
import { isSystemColumn } from '../../core/columns';
import type { GridLocale } from '../i18n/locales/en';
import { TREE_COLUMN_ID } from '../tree/treeData';
import type { OverlayStore, OverlayEntry } from './overlay';
import { createEditHistory, type EditHistoryEntry } from './editHistory';
import { planPaste } from './pastePlan';
import { parseTsv } from '../range/clipboard';
import type { CellSelectionBounds } from '@tanstack/react-table';
import { editorText, emptyValue, parseEditValue, resolveEditor, valuesEqual, type EditorKind } from './parse';

type CellRef = { rowId: string; columnId: string };
export interface BatchResult<TData> {
  saved: CellEditParams<TData>[];
  failed: CellEditParams<TData>[];
}

type BatchListener<TData> = (edits: CellEditParams<TData>[], result: BatchResult<TData>, history: boolean) => void;

/** `grid.editing` plus the hooks `DataGrid` and the undo history use. Not part of the public API. */
export interface EditingInternal<TData extends RowData> extends GridEditingApi<TData> {
  /** Writes edits to the overlay and saves them. `history` is false for undo/redo replays. */
  applyBatch: (edits: CellEditParams<TData>[], history: boolean) => Promise<BatchResult<TData>>;
  /** Called after a commit closes an editor, to move focus as Enter/Tab would. */
  setMoveHandler: (fn: ((move: EditMove, from: CellRef) => void) | null) => void;
  /** Screen-reader announcements (the grid's live region). */
  setAnnouncer: (fn: ((text: string) => void) | null) => void;
  /** Runs after each batch settles; the undo history keeps only what saved. */
  setBatchListener: (fn: BatchListener<TData> | null) => void;
  editorOf: (columnId: string) => EditorKind;
  /** Text typed to start the edit (cell mode), for the editor's first render. */
  initialText: string | undefined;
  /** Whether any column is editable: without one the grid renders no editing UI. */
  hasEditableColumns: boolean;
  clearError: (rowId: string, columnId: string) => void;
  announce: (text: string) => void;
  /** Whether any edit of the row is still saving (the row is `aria-busy`). */
  isRowSaving: (rowId: string) => boolean;
  /** Whether the cell has an open draft (row mode: every editable cell of the row being edited). */
  hasDraft: (rowId: string, columnId: string) => boolean;
  /** Checkbox columns: flips the value (a draft in row mode, otherwise a saved edit). */
  toggle: (rowId: string, columnId: string) => void;
  /** Undoes the latest step on the grid's timeline: an edit, or a layout change. */
  undo: () => void;
  redo: () => void;
  /** Whether undo/redo has a step, edit or layout. */
  canUndo: boolean;
  canRedo: boolean;
  /** Read now, not at the last render: for `ref.canUndo()` called right after `ref.undo()`. */
  canUndoNow: () => boolean;
  canRedoNow: () => boolean;
  /** Drops the edit redo steps (a newer layout change happened). */
  clearRedo: () => void;
}

/** What paste and clear act on, in the positions copy uses: rendered rows and data columns. */
export interface RangeContext<TData extends RowData> {
  rows: GridRow<TData>[];
  columnIds: string[];
  /** The selected range when more than one cell is selected, else null. */
  bounds: CellSelectionBounds | null;
  focused: { rowIndex: number; columnIndex: number } | null;
}

/** The layout (config) history, so edits and layout changes share one undo timeline. */
export interface TimelineHistory {
  peekUndoSeq: () => number | undefined;
  peekRedoSeq: () => number | undefined;
  undo: () => void;
  redo: () => void;
  clearRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

interface EditState {
  active: CellRef | null;
  activeRowId: string | null;
  initialText: string | undefined;
  drafts: Map<string, unknown>;
  errors: Map<string, string>;
}

const EMPTY_STATE: EditState = { active: null, activeRowId: null, initialText: undefined, drafts: new Map(), errors: new Map() };
const keyOf = (rowId: string, columnId: string) => `${rowId}\u0000${columnId}`;
const TEXTUAL = new Set<EditorKind>(['text', 'number', 'date']);
const isThenable = (v: unknown): v is PromiseLike<unknown> =>
  !!v && (typeof v === 'object' || typeof v === 'function') && typeof (v as { then?: unknown }).then === 'function';

export interface UseCellEditingArgs<TData extends RowData> {
  store: OverlayStore;
  getColumnInfo: (id: string) => ColumnInfo | undefined;
  columnIds: string[];
  /** Any row by id, including rows inside collapsed groups; undefined when it no longer exists. */
  getRow: (id: string) => GridRow<TData> | undefined;
  /**
   * A row's data from the source, for rows the row model doesn't hold right now (a closed server group, a tree node
   * hidden by a filter). `gone` is true only when the source can say the row no longer exists (client data).
   */
  getSourceRow?: (id: string) => { row: TData | undefined; gone: boolean };
  isGroupRow: (row: GridRow<TData>) => boolean;
  isFiller: (original: TData) => boolean;
  isServerNode: (original: unknown) => boolean;
  mode: 'cell' | 'row';
  onCellEdit: ((params: CellEditParams<TData>) => Promise<void> | void) | undefined;
  onCellsEdit: ((edits: CellEditParams<TData>[]) => Promise<void> | void) | undefined;
  locale: GridLocale;
  /** Shared timeline counter (also used by the layout history). */
  nextSeq: () => number;
  /** The layout history; omitted when only edits are undoable. */
  configHistory?: TimelineHistory;
  /** The range and focused cell, read when paste or clear runs. */
  getRangeContext?: () => RangeContext<TData>;
}

const HISTORY_LIMIT = 50;

export function useCellEditing<TData extends RowData>(args: UseCellEditingArgs<TData>): EditingInternal<TData> {
  const { store, locale, mode } = args;
  const argsRef = useRef(args);
  argsRef.current = args;

  const [state, setStateRaw] = useState<EditState>(EMPTY_STATE);
  const stateRef = useRef(state);
  const setState = useCallback((next: EditState | ((s: EditState) => EditState)) => {
    const value = typeof next === 'function' ? next(stateRef.current) : next;
    stateRef.current = value;
    setStateRaw(value);
  }, []);

  const moveHandler = useRef<((move: EditMove, from: CellRef) => void) | null>(null);
  const announcer = useRef<((text: string) => void) | null>(null);
  const batchListener = useRef<BatchListener<TData> | null>(null);
  const tokenCounter = useRef(0);
  /** Latest token per cell: a rejection only shows its error if no newer edit replaced it. */
  const latestToken = useRef(new Map<string, number>());
  /** Every edit of a cell still relevant to a fallback: a failed save shows the newest earlier one that didn't fail. */
  const saveRecords = useRef(new Map<string, { token: number; entry: OverlayEntry; state: 'pending' | 'saved' | 'failed' }[]>());
  const historyRef = useRef<ReturnType<typeof createEditHistory> | null>(null);
  historyRef.current ??= createEditHistory(HISTORY_LIMIT, () => argsRef.current.nextSeq());
  const history = historyRef.current;

  const announce = useCallback((text: string) => announcer.current?.(text), []);

  const editorOf = useCallback((columnId: string) => resolveEditor(argsRef.current.getColumnInfo(columnId)?.meta ?? {}), []);

  const isEditable = useCallback((row: GridRow<TData>, columnId: string) => {
    const a = argsRef.current;
    if (isSystemColumn(columnId) || columnId === TREE_COLUMN_ID) return false;
    if (a.isGroupRow(row) || a.isServerNode(row.original) || a.isFiller(row.original)) return false;
    const editable = a.getColumnInfo(columnId)?.meta.editable;
    if (!editable) return false;
    return typeof editable === 'function' ? !!editable(row.original) : true;
  }, []);

  const setErrors = useCallback(
    (fn: (errors: Map<string, string>) => void) =>
      setState((s) => {
        const errors = new Map(s.errors);
        fn(errors);
        return { ...s, errors };
      }),
    [setState],
  );

  const applyBatch = useCallback(
    async (edits: CellEditParams<TData>[], recordHistory: boolean): Promise<BatchResult<TData>> => {
      const a = argsRef.current;
      const tokens = edits.map((e) => {
        const token = ++tokenCounter.current;
        const row = a.getRow(e.rowId);
        const read = store.readers.get(e.columnId);
        const base = row && read ? read(row.original, row.index) : e.oldValue;
        const key = keyOf(e.rowId, e.columnId);
        latestToken.current.set(key, token);
        const entry: OverlayEntry = { value: e.newValue, base, status: 'saved', token };
        const records = saveRecords.current.get(key) ?? [];
        records.push({ token, entry, state: 'pending' });
        saveRecords.current.set(key, records);
        store.set(e.rowId, e.columnId, entry);
        return token;
      });
      setErrors((errors) => {
        for (const e of edits) errors.delete(keyOf(e.rowId, e.columnId));
      });
      let step: EditHistoryEntry | undefined;
      if (recordHistory && edits.length) {
        step = history.push(edits.map(({ rowId, columnId, oldValue, newValue }) => ({ rowId, columnId, oldValue, newValue })));
        a.configHistory?.clearRedo();
      }

      const settle = (i: number, error: unknown | null) => {
        const e = edits[i] as CellEditParams<TData>;
        const token = tokens[i] as number;
        const key = keyOf(e.rowId, e.columnId);
        const records = saveRecords.current.get(key) ?? [];
        const record = records.find((r) => r.token === token);
        if (record) record.state = error === null ? 'saved' : 'failed';
        const entry = store.get(e.rowId, e.columnId);
        if (entry?.token === token) {
          if (error === null) {
            if (entry.status !== 'saved') store.set(e.rowId, e.columnId, { ...entry, status: 'saved' });
          } else {
            // Fall back to the newest earlier edit of this cell that hasn't failed, in its current state.
            const fallback = records.filter((r) => r.token < token && r.state !== 'failed').at(-1);
            if (fallback) store.set(e.rowId, e.columnId, { ...fallback.entry, status: fallback.state === 'pending' ? 'saving' : 'saved' });
            else store.delete(e.rowId, e.columnId, token);
          }
        }
        const isLatest = latestToken.current.get(key) === token;
        // Once nothing is in flight, only the latest edit that didn't fail is worth keeping, and no token needs tracking.
        if (!records.some((r) => r.state === 'pending')) {
          const keep = records.filter((r) => r.state !== 'failed').at(-1);
          if (keep) saveRecords.current.set(key, [keep]);
          else saveRecords.current.delete(key);
          latestToken.current.delete(key);
        }
        if (error === null) return;
        if (!isLatest) return;
        const message = error instanceof Error && error.message ? error.message : locale.editSaveFailed;
        setErrors((errors) => errors.set(key, message));
      };
      const markSaving = (i: number) => {
        const e = edits[i] as CellEditParams<TData>;
        const entry = store.get(e.rowId, e.columnId);
        if (entry && entry.token === tokens[i]) store.set(e.rowId, e.columnId, { ...entry, status: 'saving' });
      };

      const saved: CellEditParams<TData>[] = [];
      const failed: CellEditParams<TData>[] = [];
      const call = (fn: () => unknown): Promise<unknown> | { sync: unknown } => {
        try {
          const r = fn();
          return isThenable(r) ? Promise.resolve(r) : { sync: null };
        } catch (error) {
          return { sync: error ?? new Error('') };
        }
      };

      const useBatch = !!a.onCellsEdit && (edits.length > 1 || edits[0]?.source !== 'editor');
      let announcedSaving = false;
      const saving = () => {
        if (!announcedSaving) announce(locale.editSaving);
        announcedSaving = true;
      };

      if (useBatch) {
        const r = call(() => a.onCellsEdit?.(edits));
        let error: unknown = null;
        if ('sync' in r) error = r.sync;
        else {
          edits.forEach((_, i) => markSaving(i));
          saving();
          try {
            await r;
          } catch (e) {
            error = e ?? new Error('');
          }
        }
        edits.forEach((_, i) => settle(i, error));
        (error === null ? saved : failed).push(...edits);
      } else if (a.onCellEdit) {
        const results = await Promise.all(
          edits.map(async (e, i) => {
            const r = call(() => a.onCellEdit?.(e));
            if ('sync' in r) return r.sync;
            markSaving(i);
            saving();
            try {
              await r;
              return null;
            } catch (err) {
              return err ?? new Error('');
            }
          }),
        );
        results.forEach((err, i) => {
          settle(i, err);
          (err === null ? saved : failed).push(edits[i] as CellEditParams<TData>);
        });
      } else {
        saved.push(...edits);
      }
      if (failed.length) {
        const first = failed[0] as CellEditParams<TData>;
        announce(stateRef.current.errors.get(keyOf(first.rowId, first.columnId)) ?? locale.editSaveFailed);
      }
      if (step && failed.length) {
        if (saved.length) history.keepOnly(step.id, saved);
        else history.removeById(step.id);
      }
      const result = { saved, failed };
      batchListener.current?.(edits, result, recordHistory);
      return result;
    },
    [store, locale, setErrors, announce, history],
  );

  const replay = useCallback(
    (step: EditHistoryEntry, direction: 'undo' | 'redo') => {
      const a = argsRef.current;
      const ordered = direction === 'undo' ? [...step.edits].reverse() : step.edits;
      const params = ordered.flatMap((e): CellEditParams<TData>[] => {
        const original = a.getRow(e.rowId)?.original ?? a.getSourceRow?.(e.rowId).row;
        if (original === undefined) return [];
        const [oldValue, newValue] = direction === 'undo' ? [e.newValue, e.oldValue] : [e.oldValue, e.newValue];
        return [{ row: original, rowId: e.rowId, columnId: e.columnId, oldValue, newValue, source: direction }];
      });
      const epoch = history.epoch();
      void applyBatch(params, false).then((r) => {
        if (r.failed.length) history.restoreFailed(step, r.failed, direction, epoch);
      });
    },
    [applyBatch, history],
  );

  /**
   * Takes the next edit step whose rows still exist. Steps whose rows are all gone are dropped, so one press always
   * undoes something; cells of gone rows are dropped from a step. "Gone" means the data source says so: a row hidden
   * by a closed group or a filter still exists, and while server data reloads nothing counts as gone.
   */
  const takeLive = useCallback(
    (take: () => EditHistoryEntry | undefined): EditHistoryEntry | undefined => {
      const isGone = (id: string) => {
        const a = argsRef.current;
        return !a.getRow(id) && !!a.getSourceRow?.(id).gone;
      };
      for (let step = take(); step; step = take()) {
        const live = step.edits.filter((e) => !isGone(e.rowId));
        if (!live.length) {
          history.removeById(step.id);
          continue;
        }
        if (live.length < step.edits.length) history.keepOnly(step.id, live);
        return { ...step, edits: live };
      }
      return undefined;
    },
    [history],
  );

  // Edits and layout changes share one timeline: each step has a number, and the larger one goes first.
  const undo = useCallback(() => {
    const config = argsRef.current.configHistory;
    for (;;) {
      const editSeq = history.peekUndoSeq();
      const configSeq = config?.peekUndoSeq();
      if (editSeq === undefined || (configSeq !== undefined && configSeq > editSeq)) {
        config?.undo();
        return;
      }
      // One step at a time, so a layout step older than a dropped edit step still gets its turn.
      const step = takeLive(() => (history.peekUndoSeq() === editSeq ? history.undo() : undefined));
      if (step) {
        replay(step, 'undo');
        return;
      }
    }
  }, [history, replay, takeLive]);

  const redo = useCallback(() => {
    const config = argsRef.current.configHistory;
    for (;;) {
      const editSeq = history.peekRedoSeq();
      const configSeq = config?.peekRedoSeq();
      if (editSeq === undefined || (configSeq !== undefined && configSeq > editSeq)) {
        config?.redo();
        return;
      }
      const step = takeLive(() => (history.peekRedoSeq() === editSeq ? history.redo() : undefined));
      if (step) {
        replay(step, 'redo');
        return;
      }
    }
  }, [history, replay, takeLive]);

  /**
   * Parses and validates one cell's draft. Returns the edit, null for "no change", or the error to show. A draft the
   * user left as it was is "no change" without validating it: an old value that breaks a newer rule mustn't block a save.
   */
  const resolveDraft = useCallback(
    (
      rowId: string,
      columnId: string,
      source: CellEditParams<TData>['source'],
    ): CellEditParams<TData> | null | { error: string; spoken: string } => {
      const a = argsRef.current;
      const row = a.getRow(rowId);
      if (!row) return null;
      const meta = a.getColumnInfo(columnId)?.meta ?? {};
      const editor = resolveEditor(meta);
      const draft = stateRef.current.drafts.get(keyOf(rowId, columnId));
      const oldValue = row.getValue(columnId);
      const untouched = TEXTUAL.has(editor) ? String(draft ?? '') === editorText(oldValue, editor, locale.code) : valuesEqual(oldValue, draft);
      if (untouched) return null;
      const read = store.readers.get(columnId);
      const parsed = TEXTUAL.has(editor)
        ? parseEditValue(String(draft ?? ''), {
            editor,
            meta,
            row: row.original,
            source: read ? read(row.original, row.index) : undefined,
            localeCode: locale.code,
          })
        : ({ ok: true, value: draft } as const);
      if (!parsed.ok) return { error: locale.invalidValue, spoken: locale.invalidValue };
      const message = meta.validate?.(parsed.value, row.original);
      if (message) return { error: message, spoken: locale.editInvalid(message) };
      if (valuesEqual(oldValue, parsed.value)) return null;
      return { row: row.original, rowId, columnId, oldValue, newValue: parsed.value, source };
    },
    [store, locale],
  );

  // Closing drops the drafts' validation errors too: a cancelled value leaves nothing behind.
  const close = useCallback(
    () =>
      setState((s) => {
        const errors = new Map(s.errors);
        for (const key of s.drafts.keys()) errors.delete(key);
        return { ...s, active: null, activeRowId: null, initialText: undefined, drafts: new Map(), errors };
      }),
    [setState],
  );

  // The row being edited is gone (deleted, or replaced by new data): the edit ends, its draft is dropped.
  useEffect(() => {
    const id = stateRef.current.active?.rowId;
    if (id !== undefined && !argsRef.current.getRow(id)) close();
  });

  /** `moveFocus` false: a new edit is starting elsewhere, so focus goes there, not back to this cell. */
  const commitWith = useCallback(
    (move: EditMove, moveFocus: boolean) => {
      const s = stateRef.current;
      const from = s.active;
      if (!from) return;
      if (mode === 'row' && s.activeRowId) {
        const cells = [...s.drafts.keys()].map((k) => k.split('\u0000') as [string, string]);
        const edits: CellEditParams<TData>[] = [];
        // Validate every cell, so the user sees all that's wrong at once, then focus the first.
        const invalid: { rowId: string; columnId: string; error: string; spoken: string }[] = [];
        for (const [rowId, columnId] of cells) {
          const r = resolveDraft(rowId, columnId, 'row');
          if (r && 'error' in r) invalid.push({ rowId, columnId, ...r });
          else if (r) edits.push(r);
        }
        const first = invalid[0];
        if (first) {
          setErrors((errors) => {
            for (const c of invalid) errors.set(keyOf(c.rowId, c.columnId), c.error);
          });
          announce(first.spoken);
          setState((st) => ({ ...st, active: { rowId: first.rowId, columnId: first.columnId } }));
          return;
        }
        close();
        if (edits.length) void applyBatch(edits, true);
      } else {
        const r = resolveDraft(from.rowId, from.columnId, 'editor');
        if (r && 'error' in r) {
          setErrors((errors) => errors.set(keyOf(from.rowId, from.columnId), r.error));
          announce(r.spoken);
          return;
        }
        close();
        if (r) void applyBatch([r], true);
      }
      if (moveFocus) moveHandler.current?.(move, from);
    },
    [mode, resolveDraft, close, applyBatch, setState, setErrors, announce],
  );
  const commit = useCallback((move: EditMove = 'none') => commitWith(move, true), [commitWith]);

  const stop = useCallback(
    (options?: { cancel?: boolean }) => {
      if (!stateRef.current.active) return;
      if (options?.cancel) close();
      else commit('none');
    },
    [close, commit],
  );

  const draftFor = useCallback(
    (row: GridRow<TData>, columnId: string, initialText: string | undefined) => {
      const editor = resolveEditor(argsRef.current.getColumnInfo(columnId)?.meta ?? {});
      if (!TEXTUAL.has(editor)) return row.getValue(columnId);
      return initialText ?? editorText(row.getValue(columnId), editor, locale.code);
    },
    [locale.code],
  );

  const start = useCallback(
    (rowId: string, columnId: string, initialText?: string) => {
      const a = argsRef.current;
      const row = a.getRow(rowId);
      if (!row || !isEditable(row, columnId)) return;
      // A checkbox has no editor to open in cell mode (it toggles instead); an active edit there would be invisible.
      if (mode === 'cell' && editorOf(columnId) === 'checkbox') return;
      const s = stateRef.current;
      if (s.active) {
        if (mode === 'row' && s.activeRowId === rowId) {
          setState((st) => ({ ...st, active: { rowId, columnId } }));
          return;
        }
        if (s.active.rowId === rowId && s.active.columnId === columnId) return;
        commitWith('none', false);
        if (stateRef.current.active) return;
      }
      const drafts = new Map<string, unknown>();
      if (mode === 'row') {
        for (const id of a.columnIds) if (isEditable(row, id)) drafts.set(keyOf(rowId, id), draftFor(row, id, id === columnId ? initialText : undefined));
      } else {
        drafts.set(keyOf(rowId, columnId), draftFor(row, columnId, initialText));
      }
      setState((st) => {
        const errors = new Map(st.errors);
        for (const k of drafts.keys()) errors.delete(k);
        return { active: { rowId, columnId }, activeRowId: mode === 'row' ? rowId : null, initialText, drafts, errors };
      });
    },
    [mode, isEditable, editorOf, commitWith, draftFor, setState],
  );

  const setDraft = useCallback(
    (rowId: string, columnId: string, value: unknown) =>
      setState((s) => {
        const key = keyOf(rowId, columnId);
        if (!s.drafts.has(key)) return s;
        const drafts = new Map(s.drafts).set(key, value);
        const errors = new Map(s.errors);
        errors.delete(key);
        return { ...s, drafts, errors };
      }),
    [setState],
  );

  const toggle = useCallback(
    (rowId: string, columnId: string) => {
      const a = argsRef.current;
      const row = a.getRow(rowId);
      if (!row || !isEditable(row, columnId)) return;
      const key = keyOf(rowId, columnId);
      const s = stateRef.current;
      if (s.drafts.has(key)) {
        setDraft(rowId, columnId, !s.drafts.get(key));
        return;
      }
      const oldValue = row.getValue(columnId);
      const newValue = !oldValue;
      const message = a.getColumnInfo(columnId)?.meta.validate?.(newValue, row.original);
      if (message) {
        setErrors((errors) => errors.set(key, message));
        announce(locale.editInvalid(message));
        return;
      }
      void applyBatch([{ row: row.original, rowId, columnId, oldValue, newValue, source: 'editor' }], true);
    },
    [isEditable, setDraft, setErrors, announce, locale, applyBatch],
  );

  /** Parses and validates text for one cell; undefined when it can't be written there. */
  const pasteValue = useCallback(
    (row: GridRow<TData>, columnId: string, text: string): { ok: true; value: unknown } | undefined => {
      const meta = argsRef.current.getColumnInfo(columnId)?.meta ?? {};
      const read = store.readers.get(columnId);
      const parsed = parseEditValue(text, {
        editor: resolveEditor(meta),
        meta,
        row: row.original,
        source: read ? read(row.original, row.index) : undefined,
        localeCode: locale.code,
      });
      if (!parsed.ok || meta.validate?.(parsed.value, row.original)) return undefined;
      return parsed;
    },
    [store, locale],
  );

  const paste = useCallback(
    (text: string) => {
      const ctx = argsRef.current.getRangeContext?.();
      if (!ctx) return;
      const plan = planPaste({
        matrix: parseTsv(text),
        bounds: ctx.bounds,
        focused: ctx.focused,
        rowCount: ctx.rows.length,
        columnCount: ctx.columnIds.length,
      });
      let skipped = 0;
      const edits: CellEditParams<TData>[] = [];
      for (const cell of plan.cells) {
        const row = ctx.rows[cell.rowIndex];
        const columnId = ctx.columnIds[cell.columnIndex];
        const parsed = row && columnId && isEditable(row, columnId) ? pasteValue(row, columnId, cell.text) : undefined;
        if (!row || !columnId || !parsed) {
          skipped++;
          continue;
        }
        const oldValue = row.getValue(columnId);
        if (valuesEqual(oldValue, parsed.value)) continue;
        edits.push({ row: row.original, rowId: row.id, columnId, oldValue, newValue: parsed.value, source: 'paste' });
      }
      if (edits.length) void applyBatch(edits, true);
      if (skipped) announce(locale.pasteSkipped(skipped));
    },
    [isEditable, pasteValue, applyBatch, announce, locale],
  );

  const clear = useCallback(() => {
    const ctx = argsRef.current.getRangeContext?.();
    if (!ctx) return;
    const b = ctx.bounds ?? (ctx.focused && { minRowIndex: ctx.focused.rowIndex, maxRowIndex: ctx.focused.rowIndex, minColumnIndex: ctx.focused.columnIndex, maxColumnIndex: ctx.focused.columnIndex });
    if (!b) return;
    const edits: CellEditParams<TData>[] = [];
    let cleared = 0;
    for (let r = b.minRowIndex; r <= b.maxRowIndex; r++) {
      const row = ctx.rows[r];
      if (!row) continue;
      for (let c = b.minColumnIndex; c <= b.maxColumnIndex; c++) {
        const columnId = ctx.columnIds[c];
        if (!columnId || !isEditable(row, columnId)) continue;
        cleared++;
        const newValue = emptyValue(editorOf(columnId));
        const oldValue = row.getValue(columnId);
        if (!valuesEqual(oldValue, newValue)) edits.push({ row: row.original, rowId: row.id, columnId, oldValue, newValue, source: 'clear' });
      }
    }
    if (edits.length) void applyBatch(edits, true);
    if (cleared) announce(locale.cellsCleared(cleared));
  }, [isEditable, editorOf, applyBatch, announce, locale]);

  const clearError = useCallback((rowId: string, columnId: string) => setErrors((e) => e.delete(keyOf(rowId, columnId))), [setErrors]);

  const hasEditableColumns = args.columnIds.some((id) => !!args.getColumnInfo(id)?.meta.editable);

  return useMemo(
    (): EditingInternal<TData> => ({
      mode,
      active: state.active,
      activeRowId: state.activeRowId,
      initialText: state.initialText,
      isEditable,
      start,
      stop,
      commit,
      getDraft: (rowId, columnId) => state.drafts.get(keyOf(rowId, columnId)),
      setDraft,
      getError: (rowId, columnId) => state.errors.get(keyOf(rowId, columnId)),
      getStatus: (rowId, columnId) => store.get(rowId, columnId)?.status,
      isRowSaving: (rowId) => store.isRowSaving(rowId),
      paste,
      clear,
      applyBatch,
      setMoveHandler: (fn) => {
        moveHandler.current = fn;
      },
      setAnnouncer: (fn) => {
        announcer.current = fn;
      },
      setBatchListener: (fn) => {
        batchListener.current = fn;
      },
      editorOf,
      hasEditableColumns,
      clearError,
      announce,
      hasDraft: (rowId, columnId) => state.drafts.has(keyOf(rowId, columnId)),
      toggle,
      undo,
      redo,
      canUndo: history.peekUndoSeq() !== undefined || !!args.configHistory?.canUndo,
      canRedo: history.peekRedoSeq() !== undefined || !!args.configHistory?.canRedo,
      canUndoNow: () => history.peekUndoSeq() !== undefined || argsRef.current.configHistory?.peekUndoSeq() !== undefined,
      canRedoNow: () => history.peekRedoSeq() !== undefined || argsRef.current.configHistory?.peekRedoSeq() !== undefined,
      clearRedo: history.clearRedo,
    }),
    // store.version: statuses come from the store, so the API object changes with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, state, isEditable, start, stop, commit, setDraft, applyBatch, editorOf, hasEditableColumns, clearError, announce, toggle, undo, redo, history, paste, clear, store.version, args.configHistory?.canUndo, args.configHistory?.canRedo],
  );
}
