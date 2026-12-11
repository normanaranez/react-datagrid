import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { DataGrid, type CellEditParams, type DataGridProps, type DataGridRef, type GridColumnDef } from '../../src';

interface Item {
  id: string;
  name: string;
  price: number;
  dept: string;
  sku: string;
}

const items: Item[] = [
  { id: 'a', name: 'Ada', price: 10, dept: 'Sales', sku: 'A1' },
  { id: 'b', name: 'Bob', price: 20, dept: 'Sales', sku: 'B1' },
  { id: 'c', name: 'Cy', price: 30, dept: 'Sales', sku: 'C1' },
  { id: 'd', name: 'Di', price: 40, dept: 'Tech', sku: 'D1' },
];

const columns: GridColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Name', meta: { editable: true } },
  {
    accessorKey: 'price',
    header: 'Price',
    meta: { dataType: 'number', editable: true, validate: (v) => (typeof v === 'number' && v < 0 ? 'No negatives' : null) },
  },
  { accessorKey: 'dept', header: 'Department' },
  { accessorKey: 'sku', header: 'SKU' },
];

function renderGrid(props: Partial<DataGridProps<Item>> = {}) {
  const ref = createRef<DataGridRef<Item>>();
  const onCellsEdit = vi.fn<(edits: CellEditParams<Item>[]) => void>();
  render(
    <DataGrid<Item>
      ref={ref}
      columns={columns}
      data={items}
      getRowId={(r) => r.id}
      height={400}
      onCellsEdit={onCellsEdit}
      {...props}
    />,
  );
  return { ref, onCellsEdit };
}

const gridEl = () => screen.queryByRole('grid') ?? screen.getByRole('treegrid');
const cellEl = (rowId: string, colId: string) =>
  document.querySelector<HTMLElement>(`[data-row-id="${rowId}"] [role="gridcell"][data-col-id="${colId}"]`)!;
const focusCell = (el: HTMLElement) => {
  fireEvent.mouseDown(el);
  fireEvent.mouseUp(el);
};
const extendDown = (times = 1) => {
  for (let i = 0; i < times; i++) fireEvent.keyDown(gridEl(), { key: 'ArrowDown', shiftKey: true });
};
const extendRight = () => fireEvent.keyDown(gridEl(), { key: 'ArrowRight', shiftKey: true });
const paste = (target: Element, text: string) =>
  fireEvent.paste(target, { clipboardData: { getData: (type: string) => (type === 'text/plain' ? text : '') } });
const announcer = () => document.querySelector('.dg-sr[role="status"]');
const editsOf = (fn: { mock: { calls: CellEditParams<Item>[][][] } }) =>
  (fn.mock.calls.at(-1)?.[0] ?? []).map((e) => `${e.rowId}.${e.columnId}=${String(e.newValue)}:${e.source}`);

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('paste', () => {
  test('paste writes parsed values as one batch with source "paste"', async () => {
    const { onCellsEdit } = renderGrid();
    focusCell(cellEl('a', 'name'));
    paste(gridEl(), 'Ann\t11\nBea\t22');
    await flush();
    expect(onCellsEdit).toHaveBeenCalledTimes(1);
    expect(editsOf(onCellsEdit)).toEqual(['a.name=Ann:paste', 'a.price=11:paste', 'b.name=Bea:paste', 'b.price=22:paste']);
    expect(cellEl('a', 'name')).toHaveTextContent('Ann');
    expect(cellEl('b', 'price')).toHaveTextContent('22');
  });

  test('invalid and non-editable targets are skipped and the count is announced', async () => {
    const { onCellsEdit } = renderGrid();
    focusCell(cellEl('a', 'price'));
    // price: "abc" doesn't parse, -5 fails validate; dept is not editable.
    paste(gridEl(), 'abc\tX\n-5\tY\n7\tZ');
    await flush();
    expect(editsOf(onCellsEdit)).toEqual(['c.price=7:paste']);
    await waitFor(() => expect(announcer()).toHaveTextContent("5 cells weren't pasted because they aren't editable or valid"));
  });

  test('paste skips group rows and never writes into collapsed groups', async () => {
    const { onCellsEdit } = renderGrid({ initialConfig: { grouping: ['dept'] }, showGroupPanel: true });
    const sales = screen.getAllByRole('row').find((r) => r.textContent?.includes('Sales')) as HTMLElement;
    focusCell(within(sales).getAllByRole('gridcell')[0] as HTMLElement);
    fireEvent.keyDown(gridEl(), { key: 'Enter' });
    await waitFor(() => expect(cellEl('a', 'name')).toBeTruthy());
    focusCell(cellEl('a', 'name'));
    // Rows: Sales, Ada, Bob, Cy, Tech (collapsed). Line 4 lands on the Tech group row; line 5 is clipped.
    paste(gridEl(), '1\n2\n3\n4\n5');
    await flush();
    expect(editsOf(onCellsEdit)).toEqual(['a.name=1:paste', 'b.name=2:paste', 'c.name=3:paste']);
    await waitFor(() => expect(announcer()).toHaveTextContent("1 cell wasn't pasted"));
  });

  test('pasting into an open editor uses the input, not the grid', async () => {
    const { onCellsEdit } = renderGrid();
    focusCell(cellEl('a', 'name'));
    fireEvent.keyDown(gridEl(), { key: 'F2' });
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    paste(input, 'X\tY');
    await flush();
    expect(onCellsEdit).not.toHaveBeenCalled();
  });

  test('hotkeys.bindings.paste = null turns paste off', async () => {
    const { onCellsEdit } = renderGrid({ hotkeys: { bindings: { paste: null } } });
    focusCell(cellEl('a', 'name'));
    paste(gridEl(), 'Ann');
    await flush();
    expect(onCellsEdit).not.toHaveBeenCalled();
  });
});

describe('clear', () => {
  test('Delete clears the range as one batch and announces it', async () => {
    const { onCellsEdit } = renderGrid();
    focusCell(cellEl('a', 'name'));
    extendRight();
    extendRight();
    extendDown();
    fireEvent.keyDown(gridEl(), { key: 'Delete' });
    await flush();
    expect(onCellsEdit).toHaveBeenCalledTimes(1);
    expect(editsOf(onCellsEdit)).toEqual(['a.name=:clear', 'a.price=null:clear', 'b.name=:clear', 'b.price=null:clear']);
    await waitFor(() => expect(announcer()).toHaveTextContent('Cleared 4 cells'));
  });

  test('Backspace clears a multi-cell range but opens the editor on a single cell', async () => {
    const { onCellsEdit } = renderGrid();
    focusCell(cellEl('a', 'name'));
    extendDown();
    fireEvent.keyDown(gridEl(), { key: 'Backspace' });
    await flush();
    expect(editsOf(onCellsEdit)).toEqual(['a.name=:clear', 'b.name=:clear']);
    expect(screen.queryByRole('textbox', { name: 'Edit Name' })).not.toBeInTheDocument();

    focusCell(cellEl('c', 'name'));
    fireEvent.keyDown(gridEl(), { key: 'Backspace' });
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    expect(input).toHaveValue('');
  });

  test('paste and clear are one undo step each', async () => {
    const { ref } = renderGrid();
    focusCell(cellEl('a', 'name'));
    paste(gridEl(), 'Ann\nBea');
    await flush();
    focusCell(cellEl('c', 'name'));
    fireEvent.keyDown(gridEl(), { key: 'Delete' });
    await flush();
    expect(cellEl('c', 'name')).toHaveTextContent('');
    act(() => ref.current?.undo());
    await flush();
    expect(cellEl('c', 'name')).toHaveTextContent('Cy');
    expect(cellEl('a', 'name')).toHaveTextContent('Ann');
    act(() => ref.current?.undo());
    await flush();
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
    expect(cellEl('b', 'name')).toHaveTextContent('Bob');
  });
});
