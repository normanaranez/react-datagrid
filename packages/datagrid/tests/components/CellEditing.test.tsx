import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { DataGrid, useDataGrid, type DataGridInstance, type CellEditorProps, type DataGridProps, type DataGridRef, type GridColumnDef } from '../../src';

interface Item {
  id: string;
  sku: string;
  name: string;
  price: number;
  status: string;
  active: boolean;
  due: string | Date;
}

const items: Item[] = [
  { id: 'a', sku: 'A-1', name: 'Ada', price: 10, status: 'open', active: true, due: '2026-01-02' },
  { id: 'b', sku: 'B-1', name: 'Bob', price: 20, status: 'done', active: false, due: '2026-02-03' },
  { id: 'c', sku: 'C-1', name: 'Cy', price: 30, status: 'open', active: true, due: '2026-03-04' },
];

const columns: GridColumnDef<Item>[] = [
  { accessorKey: 'sku', header: 'SKU' },
  { accessorKey: 'name', header: 'Name', meta: { editable: true } },
  { accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable: true } },
  {
    accessorKey: 'status',
    header: 'Status',
    meta: { editable: true, editor: 'select', editorOptions: [{ label: 'Open', value: 'open' }, { label: 'Done', value: 'done' }] },
  },
  { accessorKey: 'active', header: 'Active', meta: { dataType: 'boolean', editable: true } },
  { accessorKey: 'due', header: 'Due', meta: { dataType: 'date', editable: true } },
];

type Props = Partial<DataGridProps<Item>>;

function renderGrid(props: Props = {}) {
  const ref = createRef<DataGridRef<Item>>();
  const utils = render(<DataGrid<Item> ref={ref} columns={columns} data={items} getRowId={(r) => r.id} height={400} {...props} />);
  return { ref, ...utils };
}

const cellEl = (rowId: string, colId: string) =>
  document.querySelector<HTMLElement>(`[data-row-id="${rowId}"] [role="gridcell"][data-col-id="${colId}"]`)!;
const grid = () => screen.getByRole('grid');
function focus(rowId: string, colId: string) {
  const el = cellEl(rowId, colId);
  fireEvent.mouseDown(el);
  fireEvent.mouseUp(el);
  return el;
}
const key = (k: string, init: Partial<KeyboardEventInit> = {}) => fireEvent.keyDown(grid(), { key: k, ...init });
const announcer = () => document.querySelector('.dg-sr[role="status"]');

describe('cell editing', () => {
  test('Enter opens a text editor named "Edit Name" with the current value', async () => {
    renderGrid();
    focus('a', 'name');
    key('Enter');
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    expect(input).toHaveValue('Ada');
    await waitFor(() => expect(input).toHaveFocus());
  });

  test('F2 and double-click open the editor; non-editable cells ignore them', async () => {
    renderGrid();
    focus('a', 'sku');
    key('F2');
    fireEvent.doubleClick(cellEl('a', 'sku'));
    expect(screen.queryByRole('textbox', { name: /^Edit/ })).not.toBeInTheDocument();
    focus('a', 'name');
    key('F2');
    expect(await screen.findByRole('textbox', { name: 'Edit Name' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Edit Name' }), { key: 'Escape' });
    fireEvent.doubleClick(cellEl('b', 'price'));
    expect(await screen.findByRole('textbox', { name: 'Edit Price' })).toHaveValue('20');
  });

  test('typing a character opens the editor with that character', async () => {
    renderGrid();
    const el = focus('a', 'name');
    fireEvent.keyDown(el, { key: 'Z' });
    expect(await screen.findByRole('textbox', { name: 'Edit Name' })).toHaveValue('Z');
  });

  test('Backspace opens the editor empty', async () => {
    renderGrid();
    focus('a', 'name');
    key('Backspace');
    expect(await screen.findByRole('textbox', { name: 'Edit Name' })).toHaveValue('');
  });

  test('Enter commits and moves down; Shift+Enter moves up', async () => {
    const onCellEdit = vi.fn();
    renderGrid({ onCellEdit });
    focus('a', 'name');
    key('Enter');
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: 'Ada L.' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ rowId: 'a', columnId: 'name', newValue: 'Ada L.', source: 'editor' }));
    expect(cellEl('a', 'name')).toHaveTextContent('Ada L.');
    await waitFor(() => expect(cellEl('b', 'name')).toHaveFocus());
    key('Enter');
    const second = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.keyDown(second, { key: 'Enter', shiftKey: true });
    await waitFor(() => expect(cellEl('a', 'name')).toHaveFocus());
  });

  test('Tab commits and opens the next editable cell, wrapping to the next row', async () => {
    const onCellEdit = vi.fn();
    renderGrid({ onCellEdit });
    focus('a', 'due');
    key('Enter');
    const date = await screen.findByLabelText('Edit Due');
    fireEvent.change(date, { target: { value: '2026-05-06' } });
    fireEvent.keyDown(date, { key: 'Tab' });
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ rowId: 'a', columnId: 'due', newValue: '2026-05-06' }));
    // The next editable (non-checkbox) cell is the first one of row b.
    const next = await screen.findByRole('textbox', { name: 'Edit Name' });
    expect(next.closest('[data-row-id]')).toHaveAttribute('data-row-id', 'b');
    fireEvent.keyDown(next, { key: 'Tab', shiftKey: true });
    expect(await screen.findByLabelText('Edit Due')).toBeInTheDocument();
  });

  test('Escape cancels and keeps the old value', async () => {
    const onCellEdit = vi.fn();
    renderGrid({ onCellEdit });
    focus('a', 'name');
    key('Enter');
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: 'Nope' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'Edit Name' })).not.toBeInTheDocument();
    expect(cellEl('a', 'name')).toHaveTextContent('Ada');
    expect(onCellEdit).not.toHaveBeenCalled();
    await waitFor(() => expect(cellEl('a', 'name')).toHaveFocus());
  });

  test('blur commits', async () => {
    const onCellEdit = vi.fn();
    renderGrid({ onCellEdit });
    focus('a', 'name');
    key('Enter');
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: 'Blurred' } });
    fireEvent.blur(input, { relatedTarget: document.body });
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ newValue: 'Blurred' }));
  });

  test('the number editor shows the locale decimal and rejects text with an invalid value error', async () => {
    const onCellEdit = vi.fn();
    const decimal: Item[] = items.map((i) => (i.id === 'a' ? { ...i, price: 10.5 } : i));
    renderGrid({ onCellEdit, data: decimal, locale: { code: 'de' } });
    focus('a', 'price');
    key('Enter');
    const input = await screen.findByRole('textbox', { name: 'Edit Price' });
    expect(input).toHaveValue('10,5');
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCellEdit).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Invalid value');
    fireEvent.change(input, { target: { value: '12,25' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ newValue: 12.25 }));
  });

  test('the date editor keeps Date values as Date', async () => {
    const onCellEdit = vi.fn();
    const dated: Item[] = items.map((i) => ({ ...i, due: new Date(2026, 0, 2) }));
    renderGrid({ onCellEdit, data: dated });
    focus('a', 'due');
    key('Enter');
    const input = await screen.findByLabelText('Edit Due');
    expect(input).toHaveValue('2026-01-02');
    fireEvent.change(input, { target: { value: '2026-07-08' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const value = onCellEdit.mock.calls[0]?.[0].newValue as Date;
    expect(value).toBeInstanceOf(Date);
    expect([value.getFullYear(), value.getMonth(), value.getDate()]).toEqual([2026, 6, 8]);
  });

  test('the select editor commits the chosen option value', async () => {
    const onCellEdit = vi.fn();
    renderGrid({ onCellEdit });
    focus('a', 'status');
    key('Enter');
    const select = await screen.findByRole('combobox', { name: 'Edit Status' });
    fireEvent.change(select, { target: { value: '1' } });
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: 'status', oldValue: 'open', newValue: 'done' }));
    expect(screen.queryByRole('combobox', { name: 'Edit Status' })).not.toBeInTheDocument();
  });

  test('Space and click toggle a checkbox cell; Space elsewhere still toggles row selection', async () => {
    const onCellEdit = vi.fn();
    const onSelectionChange = vi.fn();
    renderGrid({ onCellEdit, onSelectionChange, selectionMode: 'multiple', checkboxSelection: false });
    focus('a', 'active');
    key(' ');
    expect(onCellEdit).toHaveBeenLastCalledWith(expect.objectContaining({ rowId: 'a', columnId: 'active', newValue: false }));
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Edit Active' })[1]!);
    expect(onCellEdit).toHaveBeenLastCalledWith(expect.objectContaining({ rowId: 'b', newValue: true }));
    onSelectionChange.mockClear();
    focus('c', 'name');
    key(' ');
    expect(onSelectionChange).toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('a custom editor gets CellEditorProps and can commit with a move', async () => {
    const onCellEdit = vi.fn();
    function Stars({ value, onChange, onCommit, ariaLabel }: CellEditorProps) {
      return (
        <button type="button" aria-label={ariaLabel} onClick={() => { onChange((value as number) + 1); onCommit('down'); }}>
          {String(value)}
        </button>
      );
    }
    const cols: GridColumnDef<Item>[] = [{ accessorKey: 'price', header: 'Price', meta: { dataType: 'number', editable: true, editor: Stars } }];
    renderGrid({ onCellEdit, columns: cols });
    focus('a', 'price');
    key('Enter');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Price' }));
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ newValue: 11 }));
    await waitFor(() => expect(cellEl('b', 'price')).toHaveFocus());
  });

  test('a validation error shows under the editor, is linked by aria-describedby and announced', async () => {
    const cols: GridColumnDef<Item>[] = [
      { accessorKey: 'name', header: 'Name', meta: { editable: true, validate: (v) => (v ? null : 'Name is required') } },
    ];
    renderGrid({ columns: cols });
    focus('a', 'name');
    key('Backspace');
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveAccessibleDescription('Name is required');
    await waitFor(() => expect(announcer()).toHaveTextContent('Invalid value: Name is required'));
  });

  test('a saving cell is aria-busy and a failed save shows the error icon and announces it', async () => {
    let reject!: (e: unknown) => void;
    renderGrid({ onCellEdit: () => new Promise<void>((_, r) => (reject = r)) });
    focus('a', 'name');
    key('Enter');
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: 'X' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(cellEl('a', 'name')).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(announcer()).toHaveTextContent('Saving…'));
    await act(async () => reject(new Error('Server said no')));
    const cell = cellEl('a', 'name');
    expect(cell).not.toHaveAttribute('aria-busy');
    expect(cell).toHaveAttribute('aria-invalid', 'true');
    expect(cell).toHaveTextContent('Ada');
    expect(screen.getByRole('img', { name: 'Server said no' })).toBeInTheDocument();
    await waitFor(() => expect(announcer()).toHaveTextContent('Server said no'));
  });

  test('Escape on a cell with a save error clears the error', async () => {
    renderGrid({ onCellEdit: () => Promise.reject(new Error('Nope')) });
    focus('a', 'name');
    key('Enter');
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: 'X' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByRole('img', { name: 'Nope' })).toBeInTheDocument();
    focus('a', 'name');
    key('Escape');
    expect(screen.queryByRole('img', { name: 'Nope' })).not.toBeInTheDocument();
  });

  test('Enter on a group row still toggles the group', async () => {
    renderGrid({ showGroupPanel: true, initialConfig: { grouping: ['status'] } });
    const groupCell = screen.getAllByRole('gridcell').find((c) => c.textContent?.includes('open'))!;
    fireEvent.mouseDown(groupCell);
    fireEvent.mouseUp(groupCell);
    const row = groupCell.closest('[role="row"]')!;
    const before = row.getAttribute('aria-expanded');
    fireEvent.keyDown(screen.getByRole('treegrid'), { key: 'Enter' });
    expect(row.getAttribute('aria-expanded')).not.toBe(before);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('a grid without editable columns renders no editor, announcer or edit attributes', () => {
    const plain = columns.map((c) => ({ ...c, meta: { ...c.meta, editable: false } })) as GridColumnDef<Item>[];
    renderGrid({ columns: plain });
    focus('a', 'name');
    key('Enter');
    fireEvent.keyDown(cellEl('a', 'name'), { key: 'Z' });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(announcer()).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /^Edit/ })).not.toBeInTheDocument();
    expect(document.querySelector('[data-editing],[data-edit-status],[data-edit-error]')).toBeNull();
  });

  test('ref.startEditing and ref.stopEditing({ cancel: true }) open and discard an editor', async () => {
    const onCellEdit = vi.fn();
    const { ref } = renderGrid({ onCellEdit });
    act(() => ref.current?.startEditing('b', 'name'));
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    expect(input).toHaveValue('Bob');
    fireEvent.change(input, { target: { value: 'Discard me' } });
    act(() => ref.current?.stopEditing({ cancel: true }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onCellEdit).not.toHaveBeenCalled();
    act(() => ref.current?.startEditing('b', 'name'));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Edit Name' }), { target: { value: 'Kept' } });
    act(() => ref.current?.stopEditing());
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ newValue: 'Kept' }));
  });
});

describe('shortcuts dialog', () => {
  const openDialog = async () => {
    fireEvent.keyDown(screen.getByRole('grid'), { key: '?', shiftKey: true });
    return screen.findByRole('dialog');
  };

  test('lists the editing keys when a column is editable', async () => {
    renderGrid();
    const dialog = await openDialog();
    for (const label of ['Edit cell', 'Cancel editing', 'Save and edit next cell', 'Clear cells', 'Paste']) {
      expect(dialog).toHaveTextContent(label);
    }
  });

  test('leaves editing keys out when nothing is editable', async () => {
    renderGrid({ columns: columns.map((c) => ({ ...c, meta: { ...c.meta, editable: false } })) });
    const dialog = await openDialog();
    for (const label of ['Edit cell', 'Cancel editing', 'Clear cells', 'Paste']) {
      expect(dialog).not.toHaveTextContent(label);
    }
  });
});

describe('checkbox columns with a custom cell (0.6)', () => {
  interface Flag {
    id: string;
    on: boolean;
  }
  const flagColumns: GridColumnDef<Flag>[] = [
    { accessorKey: 'on', header: 'On', cell: ({ getValue }) => (getValue() ? 'Yes' : 'No'), meta: { dataType: 'boolean', editable: true, editor: 'checkbox' } },
  ];

  test('double-click toggles the value instead of opening an editor you cannot see', async () => {
    const onCellEdit = vi.fn();
    render(<DataGrid<Flag> columns={flagColumns} data={[{ id: 'x', on: false }]} getRowId={(r) => r.id} height={300} onCellEdit={onCellEdit} />);
    const cell = document.querySelector<HTMLElement>('[data-row-id="x"] [role="gridcell"][data-col-id="on"]')!;
    fireEvent.doubleClick(cell);
    await waitFor(() => expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ rowId: 'x', oldValue: false, newValue: true })));
    expect(document.querySelector('[data-editing]')).toBeNull();
    expect(cell).toHaveTextContent('Yes');
  });

  test('starting an edit on a checkbox column opens nothing in cell mode', () => {
    const current: { grid: DataGridInstance<Flag> | null } = { grid: null };
    function Probe() {
      current.grid = useDataGrid<Flag>({ columns: flagColumns, data: [{ id: 'x', on: false }], getRowId: (r) => r.id });
      return null;
    }
    render(<Probe />);
    act(() => current.grid!.editing.start('x', 'on'));
    expect(current.grid!.editing.active).toBeNull();
  });
});

describe('starting an edit from code while another editor has focus (0.6)', () => {
  test('ref.startEditing saves the open editor and focus lands in the new one', async () => {
    const onCellEdit = vi.fn();
    const { ref } = renderGrid({ onCellEdit });
    focus('a', 'name');
    key('Enter');
    const first = await screen.findByRole('textbox', { name: 'Edit Name' });
    await waitFor(() => expect(first).toHaveFocus());
    fireEvent.change(first, { target: { value: 'Ada L.' } });
    act(() => ref.current?.startEditing('b', 'name'));
    await waitFor(() => expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ rowId: 'a', newValue: 'Ada L.' })));
    const second = document.querySelector<HTMLElement>('[data-row-id="b"] [role="gridcell"][data-col-id="name"] input')!;
    await waitFor(() => expect(second).toHaveFocus());
    await new Promise((r) => setTimeout(r, 50));
    expect(second).toHaveFocus();
    expect(cellEl('b', 'name')).toHaveAttribute('data-focused');
    expect(cellEl('a', 'name')).not.toHaveAttribute('data-focused');
  });
});

describe('row model rebuilds (0.6)', () => {
  test('a save going from "saving" to "saved" does not rebuild the rows again', async () => {
    let reads = 0;
    const counted: GridColumnDef<Item>[] = [
      { id: 'skuCount', header: 'SKU', accessorFn: (r) => (reads++, r.sku) },
      { accessorKey: 'name', header: 'Name', meta: { editable: true } },
    ];
    let finish: () => void = () => undefined;
    const onCellEdit = vi.fn(() => new Promise<void>((r) => (finish = r)));
    renderGrid({ columns: counted, onCellEdit });
    focus('a', 'name');
    key('Enter');
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: 'Ada L.' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(cellEl('a', 'name')).toHaveAttribute('data-edit-status', 'saving'));
    const before = reads;
    await act(async () => finish());
    await waitFor(() => expect(cellEl('a', 'name')).not.toHaveAttribute('data-edit-status'));
    expect(reads - before).toBe(0);
  });
});
