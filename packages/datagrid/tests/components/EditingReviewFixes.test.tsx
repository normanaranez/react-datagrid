import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { DataGrid, type CellEditorProps, type CellEditParams, type DataGridProps, type GridColumnDef } from '../../src';
import type { EditingInternal } from '../../src/features/editing/useCellEditing';
import { createEditHistory } from '../../src/features/editing/editHistory';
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
  { accessorKey: 'name', header: 'Name', meta: { editable: true, validate: (v) => (v ? null : 'Required') } },
  { accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable: true } },
];

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  });
}

const priceEdit = (oldValue: number, newValue: number): CellEditParams<Item> => ({
  row: items[0] as Item,
  rowId: 'a',
  columnId: 'price',
  oldValue,
  newValue,
  source: 'editor',
});

function harness(saves: ReturnType<typeof deferred>[], data: Item[] = items) {
  const onCellEdit = vi.fn(() => (saves.shift() as ReturnType<typeof deferred>).promise);
  const h = renderHook((props: { data: Item[] }) => useDataGrid<Item>({ columns, data: props.data, getRowId: (r) => r.id, onCellEdit }), {
    initialProps: { data },
  });
  const editing = () => h.result.current.editing as EditingInternal<Item>;
  const price = () => h.result.current.table.getRow('a').getValue('price');
  return { h, editing, price };
}

describe('save ordering (review C1, I1)', () => {
  test('when both saves fail, the cell goes back to the source value and stops saving', async () => {
    const A = deferred();
    const B = deferred();
    const { editing, price } = harness([A, B]);
    act(() => void editing().applyBatch([priceEdit(10, 11)], true));
    act(() => void editing().applyBatch([priceEdit(11, 12)], true));
    await act(async () => {
      A.reject(new Error('first'));
      B.reject(new Error('second'));
    });
    await flush();
    expect(price()).toBe(10);
    expect(editing().getStatus('a', 'price')).toBeUndefined();
  });

  test('when the older save succeeds and the newer fails, the older value shows as saved', async () => {
    const A = deferred();
    const B = deferred();
    const { editing, price } = harness([A, B]);
    act(() => void editing().applyBatch([priceEdit(10, 11)], true));
    act(() => void editing().applyBatch([priceEdit(11, 12)], true));
    await act(async () => A.resolve());
    await act(async () => B.reject(new Error('second')));
    await flush();
    expect(price()).toBe(11);
    expect(editing().getStatus('a', 'price')).toBe('saved');
  });

  test('the app writing an older saved value keeps a newer pending edit on screen', async () => {
    const A = deferred();
    const B = deferred();
    const { h, editing, price } = harness([A, B]);
    act(() => void editing().applyBatch([priceEdit(10, 11)], true));
    act(() => void editing().applyBatch([priceEdit(11, 12)], true));
    await act(async () => A.resolve());
    h.rerender({ data: items.map((i) => (i.id === 'a' ? { ...i, price: 11 } : i)) });
    await flush();
    expect(price()).toBe(12);
    expect(editing().getStatus('a', 'price')).toBe('saving');
  });
});

const cellEl = (rowId: string, colId: string) =>
  document.querySelector<HTMLElement>(`[data-row-id="${rowId}"] [role="gridcell"][data-col-id="${colId}"]`)!;
const focusCell = (el: HTMLElement) => {
  fireEvent.mouseDown(el);
  fireEvent.mouseUp(el);
};
const renderGrid = (props: Partial<DataGridProps<Item>> = {}) =>
  render(<DataGrid<Item> columns={columns} data={items} getRowId={(r) => r.id} height={400} {...props} />);

describe('grid behaviour (review I2–I6)', () => {
  test('a grid with no editable column leaves Escape, F2, Backspace and Delete alone', () => {
    renderGrid({ columns: columns.map((c) => ({ ...c, meta: { ...c.meta, editable: false } })) });
    focusCell(cellEl('a', 'name'));
    for (const key of ['Escape', 'F2', 'Backspace', 'Delete']) {
      expect(fireEvent.keyDown(screen.getByRole('grid'), { key }), key).toBe(true);
    }
  });

  test('typing into a focusable custom editor reaches it, not the grid', async () => {
    const seen: string[] = [];
    function Spin({ ariaLabel }: CellEditorProps) {
      return <div role="spinbutton" tabIndex={0} aria-label={ariaLabel} onKeyDown={(e) => seen.push(e.key)} />;
    }
    renderGrid({ columns: [columns[0] as GridColumnDef<Item>, { accessorKey: 'price', header: 'Price', meta: { editable: true, editor: Spin } }] });
    focusCell(cellEl('a', 'price'));
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'F2' });
    const spin = await screen.findByRole('spinbutton', { name: 'Edit Price' });
    fireEvent.keyDown(spin, { key: '5' });
    expect(seen).toContain('5');
  });

  test('cancelling an invalid edit leaves no error on the cell', async () => {
    renderGrid();
    focusCell(cellEl('a', 'name'));
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'F2' });
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
    fireEvent.keyDown(input, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Edit Name' })).not.toBeInTheDocument());
    expect(cellEl('a', 'name')).not.toHaveAttribute('aria-invalid');
    expect(cellEl('a', 'name').querySelector('[role="img"]')).toBeNull();
  });

  test('the toolbar Undo button undoes an edit', async () => {
    renderGrid({ showToolbar: true, onCellEdit: () => {} });
    focusCell(cellEl('a', 'name'));
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'F2' });
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: 'Ann' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(cellEl('a', 'name')).toHaveTextContent('Ann'));
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await flush();
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
  });

  test('a row that disappears while editing ends the edit for good', async () => {
    const { rerender } = renderGrid();
    focusCell(cellEl('b', 'name'));
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'F2' });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Edit Name' }), { target: { value: 'Zed' } });
    rerender(<DataGrid<Item> columns={columns} data={[items[0] as Item]} getRowId={(r) => r.id} height={400} />);
    await flush();
    rerender(<DataGrid<Item> columns={columns} data={items} getRowId={(r) => r.id} height={400} />);
    await flush();
    expect(screen.queryByRole('textbox', { name: 'Edit Name' })).not.toBeInTheDocument();
  });
});

describe('edit history (review I7)', () => {
  test('a failed undo goes back in timeline order, behind newer edits', () => {
    let seq = 0;
    const h = createEditHistory(50, () => ++seq);
    const edit = (v: string) => [{ rowId: 'a', columnId: 'name', oldValue: 'x', newValue: v }];
    h.push(edit('S'));
    const moved = h.undo()!;
    const e = h.push(edit('E'));
    h.restore(moved, 'undo');
    expect(h.undo()?.id).toBe(e.id);
  });
});
