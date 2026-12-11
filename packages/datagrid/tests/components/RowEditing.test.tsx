import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { DataGrid, type CellEditParams, type DataGridProps, type DataGridRef, type GridColumnDef } from '../../src';

interface Item {
  id: string;
  name: string;
  price: number;
  active: boolean;
  sku: string;
}

const items: Item[] = [
  { id: 'a', name: 'Ada', price: 10, active: true, sku: 'A1' },
  { id: 'b', name: 'Bob', price: 20, active: false, sku: 'B1' },
];

const columns: GridColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Name', meta: { editable: true, validate: (v) => (v ? null : 'Name is required') } },
  { accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable: true } },
  { accessorKey: 'active', header: 'Active', meta: { dataType: 'boolean', editable: true, editor: 'checkbox' } },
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
      editMode="row"
      onCellsEdit={onCellsEdit}
      {...props}
    />,
  );
  return { ref, onCellsEdit };
}

const gridEl = () => screen.getByRole('grid');
const rowEl = (id: string) => document.querySelector<HTMLElement>(`[data-row-id="${id}"]`)!;
const cellEl = (rowId: string, colId: string) =>
  document.querySelector<HTMLElement>(`[data-row-id="${rowId}"] [role="gridcell"][data-col-id="${colId}"]`)!;
const focusCell = (el: HTMLElement) => {
  fireEvent.mouseDown(el);
  fireEvent.mouseUp(el);
};
const editors = (rowId: string) => within(rowEl(rowId)).queryAllByRole('textbox');
const editsOf = (fn: { mock: { calls: CellEditParams<Item>[][][] } }) =>
  (fn.mock.calls.at(-1)?.[0] ?? []).map((e) => `${e.rowId}.${e.columnId}=${String(e.newValue)}:${e.source}`);

async function startRow(rowId: string, colId = 'name') {
  focusCell(cellEl(rowId, colId));
  fireEvent.keyDown(gridEl(), { key: 'F2' });
  await waitFor(() => expect(editors(rowId).length).toBeGreaterThan(0));
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('row editing', () => {
  test('starting an edit opens editors on every editable cell of the row', async () => {
    renderGrid();
    await startRow('a');
    expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' })).toHaveValue('Ada');
    expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' })).toHaveValue('10');
    expect(within(rowEl('a')).getByRole('checkbox', { name: 'Edit Active' })).toBeChecked();
    expect(within(cellEl('a', 'sku')).queryByRole('textbox')).toBeNull();
    await waitFor(() => expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' })).toHaveFocus());
  });

  test("Tab moves between the row's editors without saving and stops at the ends", async () => {
    const { onCellsEdit } = renderGrid();
    await startRow('a');
    const name = within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(name, { target: { value: 'Ann' } });
    fireEvent.keyDown(name, { key: 'Tab' });
    await waitFor(() => expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' })).toHaveFocus());
    expect(onCellsEdit).not.toHaveBeenCalled();
    const price = within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' });
    // Price is the last text editor (Active is a checkbox): Tab stays put.
    fireEvent.keyDown(price, { key: 'Tab' });
    await flush();
    expect(price).toHaveFocus();
    fireEvent.keyDown(price, { key: 'Tab', shiftKey: true });
    await waitFor(() => expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' })).toHaveValue('Ann'));
    await waitFor(() => expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' })).toHaveFocus());
    expect(onCellsEdit).not.toHaveBeenCalled();
  });

  test('Enter saves changed cells as one batch with source "row" and moves down', async () => {
    const { onCellsEdit } = renderGrid();
    await startRow('a');
    const name = within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(name, { target: { value: 'Ann' } });
    fireEvent.change(within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' }), { target: { value: '12' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    await flush();
    expect(onCellsEdit).toHaveBeenCalledTimes(1);
    expect(editsOf(onCellsEdit)).toEqual(['a.name=Ann:row', 'a.price=12:row']);
    expect(editors('a')).toHaveLength(0);
    expect(cellEl('a', 'name')).toHaveTextContent('Ann');
    await waitFor(() => expect(cellEl('b', 'name')).toHaveFocus());
  });

  test('Escape discards every draft in the row', async () => {
    const { onCellsEdit } = renderGrid();
    await startRow('a');
    const name = within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(name, { target: { value: 'Ann' } });
    fireEvent.change(within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' }), { target: { value: '12' } });
    fireEvent.keyDown(name, { key: 'Escape' });
    await flush();
    expect(editors('a')).toHaveLength(0);
    expect(onCellsEdit).not.toHaveBeenCalled();
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
    expect(cellEl('a', 'price')).toHaveTextContent('10');
  });

  test('an invalid cell keeps the row open and focuses the first invalid editor', async () => {
    const { onCellsEdit } = renderGrid();
    await startRow('a', 'price');
    fireEvent.change(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' }), { target: { value: '' } });
    const price = within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' });
    fireEvent.change(price, { target: { value: '15' } });
    fireEvent.keyDown(price, { key: 'Enter' });
    await flush();
    expect(onCellsEdit).not.toHaveBeenCalled();
    const name = within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' });
    expect(name).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(name).toHaveFocus());
  });

  test('moving focus to another row saves the row', async () => {
    const { onCellsEdit } = renderGrid();
    await startRow('a');
    const name = within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(name, { target: { value: 'Ann' } });
    fireEvent.blur(name, { relatedTarget: cellEl('b', 'sku') });
    await flush();
    expect(editsOf(onCellsEdit)).toEqual(['a.name=Ann:row']);
    expect(editors('a')).toHaveLength(0);
  });

  test('a checkbox toggles inside the draft and saves with the row', async () => {
    const { onCellsEdit } = renderGrid();
    await startRow('a');
    fireEvent.click(within(rowEl('a')).getByRole('checkbox', { name: 'Edit Active' }));
    expect(onCellsEdit).not.toHaveBeenCalled();
    expect(within(rowEl('a')).getByRole('checkbox', { name: 'Edit Active' })).not.toBeChecked();
    fireEvent.keyDown(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' }), { key: 'Enter' });
    await flush();
    expect(editsOf(onCellsEdit)).toEqual(['a.active=false:row']);
  });

  test('a saved row is one undo step', async () => {
    const { ref } = renderGrid();
    await startRow('a');
    fireEvent.change(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' }), { target: { value: 'Ann' } });
    fireEvent.change(within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' }), { target: { value: '12' } });
    fireEvent.keyDown(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' }), { key: 'Enter' });
    await flush();
    act(() => ref.current?.undo());
    await flush();
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
    expect(cellEl('a', 'price')).toHaveTextContent('10');
  });
});

describe('row editing: validation (0.6)', () => {
  const strict: GridColumnDef<Item>[] = [
    { accessorKey: 'name', header: 'Name', meta: { editable: true, validate: (v) => (v ? null : 'Name is required') } },
    { accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable: true, validate: (v) => (Number(v) > 0 ? null : 'Price must be positive') } },
    { accessorKey: 'sku', header: 'SKU', meta: { editable: true, validate: (v) => (String(v).length === 3 ? null : 'SKU has 3 characters') } },
  ];

  test('every invalid cell is marked, and the first one gets focus', async () => {
    const { onCellsEdit } = renderGrid({ columns: strict });
    await startRow('a', 'sku');
    fireEvent.change(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' }), { target: { value: '' } });
    fireEvent.change(within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' }), { target: { value: '-1' } });
    const sku = within(rowEl('a')).getByRole('textbox', { name: 'Edit SKU' });
    fireEvent.change(sku, { target: { value: 'ABC' } });
    fireEvent.keyDown(sku, { key: 'Enter' });
    await flush();
    expect(onCellsEdit).not.toHaveBeenCalled();
    expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' })).toHaveAttribute('aria-invalid', 'true');
    expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Price' })).toHaveAttribute('aria-invalid', 'true');
    expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit SKU' })).not.toHaveAttribute('aria-invalid');
    await waitFor(() => expect(within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' })).toHaveFocus());
  });

  test('a cell the user did not change is not validated, so old data cannot block the save', async () => {
    // 'A1' fails the SKU rule, but the user only edits the name.
    const { onCellsEdit } = renderGrid({ columns: strict });
    await startRow('a');
    const name = within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(name, { target: { value: 'Ada L' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    await flush();
    expect(editsOf(onCellsEdit)).toEqual(['a.name=Ada L:row']);
  });
});

describe('row editing: saving state (0.6)', () => {
  test('the row is aria-busy while its edits save', async () => {
    let finish: () => void = () => undefined;
    const onCellsEdit = vi.fn(() => new Promise<void>((r) => (finish = r)));
    renderGrid({ onCellsEdit });
    await startRow('a');
    const name = within(rowEl('a')).getByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(name, { target: { value: 'Ada L' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    await waitFor(() => expect(rowEl('a')).toHaveAttribute('aria-busy', 'true'));
    expect(rowEl('b')).not.toHaveAttribute('aria-busy');
    await act(async () => finish());
    await waitFor(() => expect(rowEl('a')).not.toHaveAttribute('aria-busy'));
  });
});
