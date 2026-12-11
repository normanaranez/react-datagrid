import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createRef } from 'react';
import { createPortal } from 'react-dom';
import { describe, expect, test, vi } from 'vitest';
import { DataGrid, type DataGridProps, type DataGridRef, type FetchPageParams, type GridColumnDef } from '../../src';

interface Customer {
  id: string;
  name: string;
  orders: number;
}

const customers: Customer[] = [
  { id: 'a', name: 'Ada', orders: 2 },
  { id: 'b', name: 'Bob', orders: 0 },
  { id: 'c', name: 'Cy', orders: 5 },
];

const columns: GridColumnDef<Customer>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'orders', header: 'Orders', meta: { dataType: 'number' } },
];

const detail = (row: { original: Customer }) => <p>Orders of {row.original.name}</p>;

function renderGrid(props: Partial<DataGridProps<Customer>> = {}) {
  const ref = createRef<DataGridRef<Customer>>();
  const utils = render(
    <DataGrid<Customer> ref={ref} columns={columns} data={customers} getRowId={(r) => r.id} height={500} renderDetail={detail} {...props} />,
  );
  return { ref, ...utils };
}

const rowEl = (id: string) => document.querySelector<HTMLElement>(`[role="row"][data-row-id="${id}"]`)!;
const cellEl = (rowId: string, colId: string) => rowEl(rowId).querySelector<HTMLElement>(`[role="gridcell"][data-col-id="${colId}"]`)!;
const arrow = (id: string) => within(rowEl(id)).queryByRole('button', { name: /Expand row|Collapse row/ });
const panelText = () => screen.queryAllByText(/^Orders of /).map((p) => p.textContent);
const focusCell = (el: HTMLElement) => {
  fireEvent.mouseDown(el);
  fireEvent.mouseUp(el);
};
const altEnter = () => fireEvent.keyDown(screen.getByRole('grid'), { key: 'Enter', altKey: true });

describe('master-detail', () => {
  test('without renderDetail there is no expand column', () => {
    renderGrid({ renderDetail: undefined });
    expect(arrow('a')).toBeNull();
    expect(rowEl('a')).not.toHaveAttribute('aria-expanded');
  });

  test('the arrow opens and closes a panel and is aria-expanded', () => {
    renderGrid();
    expect(rowEl('a')).not.toHaveAttribute('aria-expanded');
    expect(arrow('a')).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(arrow('a')!);
    expect(panelText()).toEqual(['Orders of Ada']);
    expect(arrow('a')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(arrow('a')!);
    expect(panelText()).toEqual([]);
  });

  test('rows without a detail get no arrow and ignore the toggle hotkey', () => {
    const { ref } = renderGrid({ hasDetail: (c) => c.orders > 0 });
    expect(arrow('b')).toBeNull();
    expect(rowEl('b')).not.toHaveAttribute('aria-expanded');
    focusCell(cellEl('b', 'name'));
    altEnter();
    act(() => ref.current?.setDetailExpanded('b', true));
    act(() => ref.current?.expandAll());
    expect(panelText()).toEqual(['Orders of Ada', 'Orders of Cy']);
  });

  test('onDetailExpandedChange receives the source row and the new state', () => {
    const onDetailExpandedChange = vi.fn();
    renderGrid({ onDetailExpandedChange });
    fireEvent.click(arrow('a')!);
    expect(onDetailExpandedChange).toHaveBeenLastCalledWith(customers[0], true);
    fireEvent.click(arrow('a')!);
    expect(onDetailExpandedChange).toHaveBeenLastCalledWith(customers[0], false);
  });

  test('single mode closes the open panel from every entry point', () => {
    const onDetailExpandedChange = vi.fn();
    const { ref } = renderGrid({ detailExpandMode: 'single', onDetailExpandedChange });
    fireEvent.click(arrow('a')!);
    expect(panelText()).toEqual(['Orders of Ada']);

    focusCell(cellEl('c', 'name'));
    onDetailExpandedChange.mockClear();
    altEnter();
    expect(panelText()).toEqual(['Orders of Cy']);
    expect(onDetailExpandedChange.mock.calls).toEqual([
      [customers[0], false],
      [customers[2], true],
    ]);

    act(() => ref.current?.setDetailExpanded('b', true));
    expect(panelText()).toEqual(['Orders of Bob']);
    act(() => ref.current?.expandAll());
    expect(panelText()).toEqual(['Orders of Bob']);
  });

  test('ref setDetailExpanded, expandAll and collapseAll open and close panels', () => {
    const { ref } = renderGrid();
    act(() => ref.current?.setDetailExpanded('c', true));
    expect(panelText()).toEqual(['Orders of Cy']);
    act(() => ref.current?.expandAll());
    expect(panelText()).toEqual(['Orders of Ada', 'Orders of Bob', 'Orders of Cy']);
    act(() => ref.current?.collapseAll());
    expect(panelText()).toEqual([]);
    act(() => ref.current?.setDetailExpanded('zzz', true));
    expect(panelText()).toEqual([]);
  });

  test('panels stay open on the same rows when sorting and filtering', () => {
    const { ref } = renderGrid();
    fireEvent.click(arrow('a')!);
    act(() => ref.current?.setConfig({ sorting: [{ id: 'name', desc: true }] }));
    expect(arrow('a')).toHaveAttribute('aria-expanded', 'true');
    expect(panelText()).toEqual(['Orders of Ada']);
    act(() => ref.current?.setConfig({ columnFilters: [{ id: 'name', value: { kind: 'text', op: 'equals', value: 'Bob' } }] }));
    expect(panelText()).toEqual([]);
    act(() => ref.current?.setConfig({ columnFilters: [] }));
    expect(panelText()).toEqual(['Orders of Ada']);
  });

  test('a removed row loses its panel', () => {
    const { rerender } = renderGrid();
    fireEvent.click(arrow('a')!);
    rerender(<DataGrid<Customer> columns={columns} data={customers.slice(1)} getRowId={(r) => r.id} height={500} renderDetail={detail} />);
    expect(panelText()).toEqual([]);
    rerender(<DataGrid<Customer> columns={columns} data={customers} getRowId={(r) => r.id} height={500} renderDetail={detail} />);
    expect(panelText()).toEqual([]);
  });

  test('fetchPage rows keep their panel across a refresh', async () => {
    const fetchPage = vi.fn(async (_p: FetchPageParams) => ({ rows: customers.map((c) => ({ ...c })), totalCount: 3 }));
    const { ref } = renderGrid({ data: undefined, fetchPage });
    await waitFor(() => expect(arrow('c')).toBeTruthy());
    fireEvent.click(arrow('c')!);
    expect(panelText()).toEqual(['Orders of Cy']);
    act(() => ref.current?.refresh());
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(panelText()).toEqual(['Orders of Cy']));
  });
});

describe('detail panel accessibility and keys', () => {
  const formDetail = (row: { original: Customer }) => (
    <div>
      <input aria-label={`Note for ${row.original.name}`} />
      <input aria-label="Handles Escape" onKeyDown={(e) => e.key === 'Escape' && e.preventDefault()} />
    </div>
  );

  test('the panel is a region named "Details for row N"', () => {
    renderGrid();
    fireEvent.click(arrow('c')!);
    // The same number a screen reader announces for the row itself (aria-rowindex counts the header row).
    expect(rowEl('c')).toHaveAttribute('aria-rowindex', '4');
    expect(screen.getByRole('region', { name: 'Details for row 4' })).toHaveTextContent('Orders of Cy');
  });

  test('Escape in a panel returns focus to the row', async () => {
    renderGrid({ renderDetail: formDetail });
    focusCell(cellEl('a', 'orders'));
    altEnter();
    const note = screen.getByRole('textbox', { name: 'Note for Ada' });
    note.focus();
    fireEvent.keyDown(note, { key: 'Escape' });
    await waitFor(() => expect(cellEl('a', 'orders')).toHaveFocus());
  });

  test('Escape already handled inside the panel stays there', async () => {
    renderGrid({ renderDetail: formDetail });
    fireEvent.click(arrow('a')!);
    const input = screen.getByRole('textbox', { name: 'Handles Escape' });
    input.focus();
    fireEvent.keyDown(input, { key: 'Escape' });
    await new Promise((r) => setTimeout(r, 30));
    expect(input).toHaveFocus();
  });

  test('keys inside a panel never trigger grid shortcuts', async () => {
    renderGrid({ renderDetail: formDetail });
    focusCell(cellEl('a', 'name'));
    altEnter();
    const note = screen.getByRole('textbox', { name: 'Note for Ada' });
    note.focus();
    fireEvent.keyDown(note, { key: '?', shiftKey: true });
    fireEvent.keyDown(note, { key: 'ArrowDown' });
    fireEvent.keyDown(note, { key: 'Enter', altKey: true });
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(arrow('a')).toHaveAttribute('aria-expanded', 'true');
    expect(note).toHaveFocus();
  });

  test('typing and pasting in a panel input never edits the grid', async () => {
    const onCellsEdit = vi.fn();
    const onCellEdit = vi.fn();
    renderGrid({
      renderDetail: formDetail,
      columns: [{ accessorKey: 'name', header: 'Name', meta: { editable: true } }, columns[1] as GridColumnDef<Customer>],
      onCellEdit,
      onCellsEdit,
    });
    focusCell(cellEl('a', 'name'));
    altEnter();
    const note = screen.getByRole('textbox', { name: 'Note for Ada' });
    note.focus();
    fireEvent.keyDown(note, { key: 'x' });
    fireEvent.paste(note, { clipboardData: { getData: () => 'Pasted' } });
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole('textbox', { name: 'Edit Name' })).toBeNull();
    expect(onCellEdit).not.toHaveBeenCalled();
    expect(onCellsEdit).not.toHaveBeenCalled();
  });

  test('clicking inside a panel does not select the row', () => {
    const onSelectionChange = vi.fn();
    renderGrid({ renderDetail: formDetail, selectionMode: 'single', onSelectionChange });
    fireEvent.click(arrow('a')!);
    const note = screen.getByRole('textbox', { name: 'Note for Ada' });
    fireEvent.mouseDown(note);
    fireEvent.click(note);
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(rowEl('a')).not.toHaveAttribute('aria-selected', 'true');
  });
});

describe('expand column keyboard', () => {
  test('the expand buttons are not tab stops, so Tab from a cell goes into its open panel', () => {
    renderGrid();
    expect(arrow('a')).toHaveAttribute('tabindex', '-1');
    expect(arrow('b')).toHaveAttribute('tabindex', '-1');
  });
});

describe('panels own their keys', () => {
  test('a key on a button in a panel keeps its default action and leaves the outer grid alone', () => {
    const onSelectionChange = vi.fn();
    renderGrid({
      selectionMode: 'multiple',
      onSelectionChange,
      renderDetail: () => <button type="button">Panel action</button>,
    });
    focusCell(cellEl('a', 'name'));
    altEnter();
    const button = screen.getByRole('button', { name: 'Panel action' });
    button.focus();
    expect(fireEvent.keyDown(button, { key: ' ' })).toBe(true);
    expect(fireEvent.keyDown(button, { key: 'ArrowDown' })).toBe(true);
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  test('arrow keys in a nested grid move only the nested grid', async () => {
    renderGrid({
      renderDetail: () => (
        <DataGrid<Customer> aria-label="Nested" columns={columns} data={customers} getRowId={(r) => `n-${r.id}`} height={200} />
      ),
    });
    focusCell(cellEl('a', 'name'));
    altEnter();
    const nested = screen.getByRole('grid', { name: 'Nested' });
    const nestedCell = nested.querySelector<HTMLElement>('[data-row-id="n-a"] [data-col-id="name"]')!;
    focusCell(nestedCell);
    fireEvent.keyDown(nested, { key: 'ArrowDown' });
    await waitFor(() => expect(nested.querySelector('[data-row-id="n-b"] [data-col-id="name"]')).toHaveFocus());
    // The outer grid still has row a focused.
    expect(cellEl('a', 'name')).toHaveAttribute('tabindex', '0');
  });
});

describe('review fixes', () => {
  test('a panel closes when its row stops having a detail', () => {
    const { ref, rerender } = renderGrid({ hasDetail: (c) => c.orders > 0 });
    fireEvent.click(arrow('a')!);
    expect(panelText()).toEqual(['Orders of Ada']);
    const changed = customers.map((c) => (c.id === 'a' ? { ...c, orders: 0 } : c));
    rerender(
      <DataGrid<Customer> ref={ref} columns={columns} data={changed} getRowId={(r) => r.id} height={500} renderDetail={detail} hasDetail={(c) => c.orders > 0} />,
    );
    expect(panelText()).toEqual([]);
    expect(arrow('a')).toBeNull();
  });

  test('Escape from a portaled popup inside a panel stays with the popup', async () => {
    const popupDetail = () => (
      <div>
        {createPortal(<input aria-label="Popup search" />, document.body)}
      </div>
    );
    renderGrid({ renderDetail: popupDetail });
    focusCell(cellEl('a', 'name'));
    altEnter();
    const popup = screen.getByRole('textbox', { name: 'Popup search' });
    popup.focus();
    const event = createEvent.keyDown(popup, { key: 'Escape' });
    fireEvent(popup, event);
    expect(event.defaultPrevented).toBe(false);
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(popup).toHaveFocus();
  });

  test('Escape on an open combobox in a panel stays with the combobox', () => {
    const comboDetail = () => <button type="button" aria-expanded="true" aria-haspopup="listbox">Pick</button>;
    renderGrid({ renderDetail: comboDetail });
    focusCell(cellEl('a', 'name'));
    altEnter();
    const combo = screen.getByRole('button', { name: 'Pick' });
    const event = createEvent.keyDown(combo, { key: 'Escape' });
    fireEvent(combo, event);
    expect(event.defaultPrevented).toBe(false);
  });

  test('rebinding an action onto another shortcut key does not warn about a conflict', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderGrid({ hotkeys: { bindings: { help: 'Mod+E' } } });
    expect(warn.mock.calls.flat().join(' ')).not.toMatch(/already registered/);
    warn.mockRestore();
  });
});

describe('panels with server data, double-clicks and row editing', () => {
  test('a fetchPage panel stays open after a failed refresh', async () => {
    let fail = false;
    const fetchPage = vi.fn(async (_p: FetchPageParams) => {
      if (fail) throw new Error('offline');
      return { rows: customers.map((c) => ({ ...c })), totalCount: 3 };
    });
    const { ref } = renderGrid({ data: undefined, fetchPage });
    await waitFor(() => expect(arrow('c')).toBeTruthy());
    fireEvent.click(arrow('c')!);
    fail = true;
    act(() => ref.current?.refresh());
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    fail = false;
    act(() => ref.current?.refresh());
    await waitFor(() => expect(panelText()).toEqual(['Orders of Cy']));
  });

  test('double-clicking inside a panel does not reach onRowDoubleClick', () => {
    const onRowDoubleClick = vi.fn();
    renderGrid({ onRowDoubleClick, renderDetail: () => <input aria-label="Note" /> });
    fireEvent.click(arrow('a')!);
    fireEvent.doubleClick(screen.getByRole('textbox', { name: 'Note' }));
    expect(onRowDoubleClick).not.toHaveBeenCalled();
    fireEvent.doubleClick(cellEl('a', 'name'));
    expect(onRowDoubleClick).toHaveBeenCalledTimes(1);
  });

  test("moving focus from a row edit into that row's panel saves the row edit", async () => {
    const editable: GridColumnDef<Customer>[] = [{ accessorKey: 'name', header: 'Name', meta: { editable: true } }, columns[1]!];
    renderGrid({ columns: editable, editMode: 'row', renderDetail: () => <input aria-label="Note" /> });
    fireEvent.click(arrow('a')!);
    focusCell(cellEl('a', 'name'));
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'F2' });
    const editor = await screen.findByRole('textbox', { name: 'Edit Name' });
    const note = screen.getByRole('textbox', { name: 'Note' });
    fireEvent.blur(editor, { relatedTarget: note });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Edit Name' })).toBeNull());
  });
});

test('row editing in a grid nested in a panel keeps the row open when moving between its editors', async () => {
  const editable: GridColumnDef<Customer>[] = [
    { accessorKey: 'name', header: 'Name', meta: { editable: true } },
    { accessorKey: 'orders', header: 'Orders', meta: { dataType: 'number', editable: true } },
  ];
  renderGrid({
    renderDetail: () => (
      <DataGrid<Customer> aria-label="Nested" columns={editable} data={customers} getRowId={(r) => `n-${r.id}`} height={200} editMode="row" />
    ),
  });
  fireEvent.click(arrow('a')!);
  const nested = screen.getByRole('grid', { name: 'Nested' });
  focusCell(nested.querySelector<HTMLElement>('[data-row-id="n-a"] [data-col-id="name"]')!);
  fireEvent.keyDown(nested, { key: 'F2' });
  const name = await within(nested).findByRole('textbox', { name: 'Edit Name' });
  const orders = within(nested).getByRole('textbox', { name: 'Edit Orders' });
  fireEvent.blur(name, { relatedTarget: orders });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  expect(within(nested).queryByRole('textbox', { name: 'Edit Name' })).not.toBeNull();
});
