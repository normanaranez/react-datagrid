import { act, renderHook } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { useDataGrid, type UseDataGridOptions } from '../../src/core/useDataGrid';
import { OVERLAY_ACCESSOR } from '../../src/features/editing/overlay';
import type { EditingInternal } from '../../src/features/editing/useCellEditing';
import type { CellEditParams, GridColumnDef } from '../../src/types';

interface Item {
  id: string;
  name: string;
  price: number;
  team?: string;
  path?: string[];
}

const columns: GridColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable: true } },
  { accessorKey: 'team', header: 'Team', meta: { editable: true } },
];

const items: Item[] = [
  { id: 'a', name: 'Ada', price: 10, team: 'x' },
  { id: 'b', name: 'Bob', price: 20, team: 'y' },
  { id: 'c', name: 'Cy', price: 30, team: 'x' },
];

type Opts = Partial<UseDataGridOptions<Item>>;

function setup(opts: Opts = {}) {
  return renderHook((p: Opts) => useDataGrid<Item>({ columns, data: items, getRowId: (r) => r.id, ...opts, ...p }), {
    initialProps: {} as Opts,
  });
}

function deferred() {
  let resolve!: () => void;
  let reject!: (e?: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

type Hook = ReturnType<typeof setup>;
const value = (h: Hook, id: string, col: string) => h.result.current.table.getRow(id).getValue(col);

function edit(h: Hook, id: string, col: string, draft: unknown) {
  act(() => h.result.current.editing.start(id, col));
  act(() => h.result.current.editing.setDraft(id, col, draft));
  act(() => h.result.current.editing.commit());
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('edit overlay', () => {
  test('a committed value shows in the row model, sorting and export values', () => {
    const h = setup({ initialConfig: { sorting: [{ id: 'price', desc: false }] } });
    expect(h.result.current.rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    edit(h, 'a', 'price', '25');
    expect(value(h, 'a', 'price')).toBe(25);
    expect(h.result.current.rows.map((r) => r.id)).toEqual(['b', 'a', 'c']);
    const col = h.result.current.table.getColumn('price');
    expect(col?.accessorFn?.(items[0] as Item, 0)).toBe(25);
  });

  test('when data catches up the overlay entry is dropped and the source value shows', () => {
    const h = setup();
    edit(h, 'a', 'price', '25');
    expect(h.result.current.editing.getStatus('a', 'price')).toBe('saved');
    h.rerender({ data: items.map((i) => (i.id === 'a' ? { ...i, price: 25 } : i)) });
    expect(h.result.current.editing.getStatus('a', 'price')).toBeUndefined();
    expect(value(h, 'a', 'price')).toBe(25);
    h.rerender({ data: items.map((i) => (i.id === 'a' ? { ...i, price: 30 } : i)) });
    expect(value(h, 'a', 'price')).toBe(30);
  });

  test('an unrelated update to the row keeps the edited value', () => {
    const d = deferred();
    const h = setup({ onCellEdit: () => d.promise });
    edit(h, 'a', 'price', '25');
    h.rerender({ data: items.map((i) => (i.id === 'a' ? { ...i, name: 'Ada L.' } : i)) });
    expect(value(h, 'a', 'price')).toBe(25);
    expect(h.result.current.editing.getStatus('a', 'price')).toBe('saving');
  });

  test('columns without editable are not wrapped', () => {
    const h = setup();
    const fn = (id: string) => (h.result.current.table.getColumn(id)?.columnDef as { accessorFn?: unknown } | undefined)?.accessorFn as Record<symbol, unknown> | undefined;
    expect(fn('name')?.[OVERLAY_ACCESSOR]).toBeUndefined();
    expect(fn('price')?.[OVERLAY_ACCESSOR]).toBe(true);
  });

  test('a row that no longer exists loses its overlay entry', () => {
    const h = setup();
    edit(h, 'a', 'price', '25');
    h.rerender({ data: items.filter((i) => i.id !== 'a') });
    expect(h.result.current.editing.getStatus('a', 'price')).toBeUndefined();
  });
});

describe('editing state and saving', () => {
  test('commit calls onCellEdit with source "editor" and old and new values', () => {
    const onCellEdit = vi.fn();
    const h = setup({ onCellEdit });
    edit(h, 'a', 'price', '25');
    expect(onCellEdit).toHaveBeenCalledTimes(1);
    expect(onCellEdit).toHaveBeenCalledWith({
      row: items[0] as Item,
      rowId: 'a',
      columnId: 'price',
      oldValue: 10,
      newValue: 25,
      source: 'editor',
    } satisfies CellEditParams<Item>);
    expect(h.result.current.editing.active).toBeNull();
  });

  test('committing an unchanged value calls nothing', () => {
    const onCellEdit = vi.fn();
    const h = setup({ onCellEdit });
    edit(h, 'a', 'price', '10');
    expect(onCellEdit).not.toHaveBeenCalled();
    expect(h.result.current.editing.active).toBeNull();
    expect(h.result.current.editing.getStatus('a', 'price')).toBeUndefined();
  });

  test('the draft of a text-like editor starts as the value written as text', () => {
    const h = setup();
    act(() => h.result.current.editing.start('a', 'price'));
    expect(h.result.current.editing.getDraft('a', 'price')).toBe('10');
    act(() => h.result.current.editing.stop({ cancel: true }));
    act(() => h.result.current.editing.start('a', 'price', '7'));
    expect(h.result.current.editing.getDraft('a', 'price')).toBe('7');
  });

  test('validate blocks the commit and keeps the draft and error', () => {
    const onCellEdit = vi.fn();
    const cols: GridColumnDef<Item>[] = [
      { accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable: true, validate: (v) => ((v as number) < 0 ? 'Must be positive' : null) } },
    ];
    const h = setup({ columns: cols, onCellEdit });
    edit(h, 'a', 'price', '-5');
    expect(onCellEdit).not.toHaveBeenCalled();
    expect(h.result.current.editing.active).toEqual({ rowId: 'a', columnId: 'price' });
    expect(h.result.current.editing.getDraft('a', 'price')).toBe('-5');
    expect(h.result.current.editing.getError('a', 'price')).toBe('Must be positive');
    act(() => h.result.current.editing.setDraft('a', 'price', '5'));
    expect(h.result.current.editing.getError('a', 'price')).toBeUndefined();
  });

  test('text that does not parse is an invalid value', () => {
    const onCellEdit = vi.fn();
    const h = setup({ onCellEdit });
    edit(h, 'a', 'price', 'abc');
    expect(onCellEdit).not.toHaveBeenCalled();
    expect(h.result.current.editing.getError('a', 'price')).toBe('Invalid value');
  });

  test('a pending save is "saving", then "saved" when it resolves', async () => {
    const d = deferred();
    const h = setup({ onCellEdit: () => d.promise });
    edit(h, 'a', 'price', '25');
    expect(h.result.current.editing.getStatus('a', 'price')).toBe('saving');
    d.resolve();
    await flush();
    expect(h.result.current.editing.getStatus('a', 'price')).toBe('saved');
    expect(value(h, 'a', 'price')).toBe(25);
  });

  test('a rejected save reverts and stores the Error message as the cell error', async () => {
    const d = deferred();
    const h = setup({ onCellEdit: () => d.promise });
    edit(h, 'a', 'price', '25');
    d.reject(new Error('Price locked'));
    await flush();
    expect(value(h, 'a', 'price')).toBe(10);
    expect(h.result.current.editing.getStatus('a', 'price')).toBeUndefined();
    expect(h.result.current.editing.getError('a', 'price')).toBe('Price locked');
  });

  test('a rejection without a message uses editSaveFailed', async () => {
    const h = setup({ onCellEdit: () => Promise.reject('nope') });
    edit(h, 'a', 'price', '25');
    await flush();
    expect(h.result.current.editing.getError('a', 'price')).toBe("Couldn't save this change");
  });

  test('a synchronous throw counts as a failed save', async () => {
    const h = setup({
      onCellEdit: () => {
        throw new Error('Boom');
      },
    });
    edit(h, 'a', 'price', '25');
    await flush();
    expect(value(h, 'a', 'price')).toBe(10);
    expect(h.result.current.editing.getError('a', 'price')).toBe('Boom');
  });

  test('a late rejection of a superseded save does not revert the newer value', async () => {
    const first = deferred();
    const second = deferred();
    const queue = [first, second];
    const h = setup({ onCellEdit: () => queue.shift()?.promise });
    edit(h, 'a', 'price', '25');
    edit(h, 'a', 'price', '26');
    second.resolve();
    await flush();
    first.reject(new Error('stale'));
    await flush();
    expect(value(h, 'a', 'price')).toBe(26);
    expect(h.result.current.editing.getStatus('a', 'price')).toBe('saved');
    expect(h.result.current.editing.getError('a', 'price')).toBeUndefined();
  });

  test('onCellsEdit receives batches; without it each cell settles on its own', async () => {
    const onCellsEdit = vi.fn(() => Promise.reject(new Error('batch failed')));
    const h = setup({ onCellsEdit });
    const batch = (h2: Hook) => [
      { rowId: 'a', columnId: 'price', newValue: 11 },
      { rowId: 'b', columnId: 'price', newValue: 21 },
    ].map((e) => ({ ...e, row: h2.result.current.table.getRow(e.rowId).original, oldValue: value(h2, e.rowId, 'price'), source: 'paste' as const }));
    await act(async () => {
      await (h.result.current.editing as EditingInternal<Item>).applyBatch(batch(h), true);
    });
    expect(onCellsEdit).toHaveBeenCalledTimes(1);
    expect((onCellsEdit.mock.calls[0] as unknown as [CellEditParams<Item>[]])[0]).toHaveLength(2);
    expect(value(h, 'a', 'price')).toBe(10);
    expect(value(h, 'b', 'price')).toBe(20);

    const onCellEdit = vi.fn((p: CellEditParams<Item>) => (p.rowId === 'b' ? Promise.reject(new Error('no')) : undefined));
    const h2 = setup({ onCellEdit });
    await act(async () => {
      await (h2.result.current.editing as EditingInternal<Item>).applyBatch(batch(h2), true);
    });
    expect(onCellEdit).toHaveBeenCalledTimes(2);
    expect(value(h2, 'a', 'price')).toBe(11);
    expect(value(h2, 'b', 'price')).toBe(20);
    expect(h2.result.current.editing.getError('b', 'price')).toBe('no');
  });

  test('group rows, auto tree parents and system columns are never editable', () => {
    const grouped = setup({ initialConfig: { grouping: ['team'] }, showGroupPanel: true });
    const groupRow = grouped.result.current.rows.find((r) => r.getIsGrouped());
    expect(groupRow).toBeDefined();
    expect(grouped.result.current.editing.isEditable(groupRow!, 'price')).toBe(false);
    expect(grouped.result.current.editing.isEditable(grouped.result.current.table.getRow('a', true), '__select__')).toBe(false);

    const treeItems: Item[] = [{ id: 'f', name: 'file', price: 1, path: ['folder', 'file'] }];
    const tree = setup({ data: treeItems, treeData: { getDataPath: (r: Item) => r.path ?? [] } });
    const rows = tree.result.current.rows;
    const filler = rows.find((r) => r.id !== 'f');
    expect(filler).toBeDefined();
    expect(tree.result.current.editing.isEditable(filler!, 'price')).toBe(false);
    const leaf = tree.result.current.table.getRow('f', true);
    expect(tree.result.current.editing.isEditable(leaf, 'price')).toBe(true);
  });

  test('editable(row) receives the source row', () => {
    const editable = vi.fn((row: unknown) => (row as Item).id !== 'b');
    const cols: GridColumnDef<Item>[] = [{ accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable } }];
    const h = setup({ columns: cols });
    expect(h.result.current.editing.isEditable(h.result.current.table.getRow('a'), 'price')).toBe(true);
    expect(h.result.current.editing.isEditable(h.result.current.table.getRow('b'), 'price')).toBe(false);
    expect(editable).toHaveBeenCalledWith(items[0]);
  });

  test('start ignores cells that are not editable', () => {
    const h = setup();
    act(() => h.result.current.editing.start('a', 'name'));
    expect(h.result.current.editing.active).toBeNull();
  });
});
