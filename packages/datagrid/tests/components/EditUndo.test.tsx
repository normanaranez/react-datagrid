import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { DataGrid, type CellEditParams, type DataGridProps, type DataGridRef, type GridColumnDef } from '../../src';
import type { EditingInternal } from '../../src/features/editing/useCellEditing';
import { useDataGrid } from '../../src/core/useDataGrid';

interface Item {
  id: string;
  name: string;
  price: number;
}

const items: Item[] = [
  { id: 'a', name: 'Ada', price: 10 },
  { id: 'b', name: 'Bob', price: 20 },
];

const columns: GridColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Name', meta: { editable: true } },
  { accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable: true } },
];

function renderGrid(props: Partial<DataGridProps<Item>> = {}) {
  const ref = createRef<DataGridRef<Item>>();
  render(<DataGrid<Item> ref={ref} columns={columns} data={items} getRowId={(r) => r.id} height={400} {...props} />);
  return ref;
}

const cellEl = (rowId: string, colId: string) =>
  document.querySelector<HTMLElement>(`[data-row-id="${rowId}"] [role="gridcell"][data-col-id="${colId}"]`)!;

async function editCell(rowId: string, colId: string, text: string) {
  const el = cellEl(rowId, colId);
  fireEvent.mouseDown(el);
  fireEvent.mouseUp(el);
  fireEvent.keyDown(screen.getByRole('grid'), { key: 'Enter' });
  const input = await screen.findByRole('textbox', { name: /^Edit/ });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(screen.queryByRole('textbox', { name: /^Edit/ })).not.toBeInTheDocument());
}

const undoKey = () => fireEvent.keyDown(screen.getByRole('grid'), { key: 'z', ctrlKey: true });

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('undo and redo of edits', () => {
  test('Mod+Z undoes an edit through onCellEdit with source "undo"', async () => {
    const onCellEdit = vi.fn();
    renderGrid({ onCellEdit });
    await editCell('a', 'name', 'Ada L.');
    undoKey();
    await flush();
    expect(onCellEdit).toHaveBeenLastCalledWith(expect.objectContaining({ rowId: 'a', columnId: 'name', oldValue: 'Ada L.', newValue: 'Ada', source: 'undo' }));
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
  });

  test('redo re-applies it with source "redo"', async () => {
    const onCellEdit = vi.fn();
    const ref = renderGrid({ onCellEdit });
    await editCell('a', 'name', 'Ada L.');
    act(() => ref.current?.undo());
    await flush();
    act(() => ref.current?.redo());
    await flush();
    expect(onCellEdit).toHaveBeenLastCalledWith(expect.objectContaining({ oldValue: 'Ada', newValue: 'Ada L.', source: 'redo' }));
    expect(cellEl('a', 'name')).toHaveTextContent('Ada L.');
  });

  test('undo alternates correctly between an edit and a column resize', async () => {
    const onCellEdit = vi.fn();
    const ref = renderGrid({ onCellEdit });
    await editCell('a', 'name', 'First');
    act(() => ref.current?.setConfig({ columnSizing: { price: 222 } }));
    await editCell('b', 'name', 'Second');
    act(() => ref.current?.undo());
    await flush();
    expect(cellEl('b', 'name')).toHaveTextContent('Bob');
    expect(ref.current?.getConfig().columnSizing.price).toBe(222);
    act(() => ref.current?.undo());
    await flush();
    expect(ref.current?.getConfig().columnSizing.price).not.toBe(222);
    expect(cellEl('a', 'name')).toHaveTextContent('First');
    act(() => ref.current?.undo());
    await flush();
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
    act(() => ref.current?.redo());
    await flush();
    expect(cellEl('a', 'name')).toHaveTextContent('First');
    act(() => ref.current?.redo());
    await flush();
    expect(ref.current?.getConfig().columnSizing.price).toBe(222);
  });

  test('a failed save leaves no undo step', async () => {
    const onCellEdit = vi.fn((p: CellEditParams<Item>) => (p.newValue === 'Bad' ? Promise.reject(new Error('no')) : undefined));
    const ref = renderGrid({ onCellEdit });
    await editCell('a', 'name', 'Good');
    await editCell('b', 'name', 'Bad');
    await flush();
    act(() => ref.current?.undo());
    await flush();
    // The failed edit is skipped: undo reverts the successful one.
    expect(onCellEdit).toHaveBeenLastCalledWith(expect.objectContaining({ rowId: 'a', newValue: 'Ada', source: 'undo' }));
  });

  test('a batch with one failed cell undoes only the cells that saved', async () => {
    const onCellEdit = vi.fn((p: CellEditParams<Item>) => (p.rowId === 'b' && p.source !== 'undo' ? Promise.reject(new Error('no')) : undefined));
    const h = renderHook(() => useDataGrid<Item>({ columns, data: items, getRowId: (r) => r.id, onCellEdit }));
    const editing = () => h.result.current.editing as EditingInternal<Item>;
    const batch: CellEditParams<Item>[] = [
      { row: items[0] as Item, rowId: 'a', columnId: 'price', oldValue: 10, newValue: 11, source: 'paste' },
      { row: items[1] as Item, rowId: 'b', columnId: 'price', oldValue: 20, newValue: 21, source: 'paste' },
    ];
    await act(async () => {
      await editing().applyBatch(batch, true);
    });
    onCellEdit.mockClear();
    act(() => editing().undo());
    await flush();
    expect(onCellEdit).toHaveBeenCalledTimes(1);
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ rowId: 'a', columnId: 'price', newValue: 10, source: 'undo' }));
  });

  test('a failed undo save puts the step back', async () => {
    let failUndo = true;
    const onCellEdit = vi.fn((p: CellEditParams<Item>) => (p.source === 'undo' && failUndo ? Promise.reject(new Error('no')) : undefined));
    const ref = renderGrid({ onCellEdit });
    await editCell('a', 'name', 'Changed');
    act(() => ref.current?.undo());
    await flush();
    expect(cellEl('a', 'name')).toHaveTextContent('Changed');
    failUndo = false;
    act(() => ref.current?.undo());
    await flush();
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
  });

  test('a new edit clears redo', async () => {
    const onCellEdit = vi.fn();
    const ref = renderGrid({ onCellEdit });
    await editCell('a', 'name', 'One');
    act(() => ref.current?.undo());
    await flush();
    await editCell('b', 'name', 'Two');
    onCellEdit.mockClear();
    act(() => ref.current?.redo());
    await flush();
    expect(onCellEdit).not.toHaveBeenCalled();
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
  });
});

