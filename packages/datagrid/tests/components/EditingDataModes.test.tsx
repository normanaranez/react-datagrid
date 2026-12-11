import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { DataGrid, type DataGridProps, type DataGridRef, type FetchPageParams, type GridColumnDef } from '../../src';

interface Item {
  id: string;
  name: string;
  dept: string;
  size: number;
  path: string[];
}

const items: Item[] = [
  { id: 'a', name: 'Ada', dept: 'Sales', size: 10, path: ['Docs', 'a'] },
  { id: 'b', name: 'Bob', dept: 'Sales', size: 30, path: ['Docs', 'b'] },
  { id: 'c', name: 'Cy', dept: 'Sales', size: 5, path: ['Pics', 'c'] },
  { id: 'd', name: 'Di', dept: 'Tech', size: 7, path: ['Pics', 'd'] },
];

const columns: GridColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Name', meta: { editable: true } },
  { accessorKey: 'dept', header: 'Department', meta: { editable: true } },
  { accessorKey: 'size', header: 'Size', meta: { dataType: 'number', editable: true, aggregation: 'sum' } },
];

function renderGrid(props: Partial<DataGridProps<Item>> = {}) {
  const ref = createRef<DataGridRef<Item>>();
  const utils = render(<DataGrid<Item> ref={ref} columns={columns} getRowId={(r) => r.id} height={400} {...props} />);
  return { ref, ...utils };
}

const gridEl = () => screen.queryByRole('grid') ?? screen.getByRole('treegrid');
const cellEl = (rowId: string, colId: string) =>
  document.querySelector<HTMLElement>(`[data-row-id=${JSON.stringify(rowId)}] [role="gridcell"][data-col-id="${colId}"]`);
const rowIds = () => [...document.querySelectorAll<HTMLElement>('[role="row"][data-row-id]')].map((r) => r.dataset.rowId);
const focusCell = (el: HTMLElement) => {
  fireEvent.mouseDown(el);
  fireEvent.mouseUp(el);
};

/** Opens the editor on a cell, types the text and commits with `ref.stopEditing()` (no Enter move). */
async function edit(ref: React.RefObject<DataGridRef<Item> | null>, rowId: string, colId: string, text: string) {
  focusCell(cellEl(rowId, colId)!);
  fireEvent.keyDown(gridEl(), { key: 'F2' });
  const input = await screen.findByRole('textbox', { name: /^Edit/ });
  fireEvent.change(input, { target: { value: text } });
  act(() => ref.current?.stopEditing());
  await waitFor(() => expect(screen.queryByRole('textbox', { name: /^Edit/ })).not.toBeInTheDocument());
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('editing across data modes', () => {
  test('fetchPage rows edit in place and keep their position until refresh', async () => {
    const server = items.map((i) => ({ ...i }));
    const fetchPage = vi.fn(async (_p: FetchPageParams) => ({ rows: server.map((r) => ({ ...r })), totalCount: server.length }));
    const { ref } = renderGrid({ fetchPage, initialConfig: { sorting: [{ id: 'name', desc: false }] } });
    await waitFor(() => expect(cellEl('b', 'name')).toBeTruthy());
    await edit(ref, 'b', 'name', 'Zed');
    expect(cellEl('b', 'name')).toHaveTextContent('Zed');
    // Server sorting: the row stays where the server put it.
    expect(rowIds()).toEqual(['a', 'b', 'c', 'd']);
  });

  test('refresh drops entries whose source changed', async () => {
    const server = items.map((i) => ({ ...i }));
    const fetchPage = vi.fn(async (_p: FetchPageParams) => ({ rows: server.map((r) => ({ ...r })), totalCount: server.length }));
    const { ref } = renderGrid({ fetchPage });
    await waitFor(() => expect(cellEl('b', 'name')).toBeTruthy());
    await edit(ref, 'b', 'name', 'Zed');
    (server[1] as Item).name = 'Bobby';
    act(() => ref.current?.refresh());
    await waitFor(() => expect(cellEl('b', 'name')).toHaveTextContent('Bobby'));
  });

  test('tree data rows are editable and auto-created parents are not; parent aggregates update', async () => {
    const { ref } = renderGrid({ data: items, treeData: { getDataPath: (r) => r.path } });
    act(() => ref.current?.expandAll());
    await waitFor(() => expect(cellEl('a', 'size')).toBeTruthy());
    const docs = document.querySelector<HTMLElement>('[role="row"][aria-level="1"]')!;
    const docsSize = docs.querySelector<HTMLElement>('[data-col-id="size"]')!;
    expect(docsSize).toHaveTextContent('40');
    focusCell(docsSize);
    fireEvent.keyDown(gridEl(), { key: 'F2' });
    await flush();
    expect(screen.queryByRole('textbox', { name: /^Edit/ })).not.toBeInTheDocument();
    await edit(ref, 'a', 'size', '20');
    await waitFor(() => expect(document.querySelector('[role="row"][aria-level="1"] [data-col-id="size"]')).toHaveTextContent('50'));
  });

  test('editing the grouped-by column moves the row to its new group and focus follows it', async () => {
    const { ref } = renderGrid({ data: items, showGroupPanel: true, initialConfig: { grouping: ['dept'] } });
    for (const group of ['dept:Sales', 'dept:Tech']) {
      focusCell(document.querySelector<HTMLElement>(`[data-row-id="${group}"] [role="gridcell"]`)!);
      fireEvent.keyDown(gridEl(), { key: 'Enter' });
    }
    await waitFor(() => expect(cellEl('a', 'dept')).toBeTruthy());
    await waitFor(() => expect(cellEl('d', 'dept')).toBeTruthy());
    await edit(ref, 'a', 'dept', 'Tech');
    // Tech group now holds Ada and Di.
    await waitFor(() => {
      const ids = rowIds();
      const tech = ids.findIndex((id) => id?.includes('Tech'));
      expect(ids.indexOf('a')).toBeGreaterThan(tech);
    });
    await waitFor(() => expect(cellEl('a', 'dept')).toHaveFocus());
  });

  test('a row filtered out after a commit moves focus to the nearest row', async () => {
    const { ref } = renderGrid({ data: items, initialConfig: { columnFilters: [{ id: 'dept', value: { kind: 'text', op: 'equals', value: 'Sales' } }] } });
    await waitFor(() => expect(rowIds()).toEqual(['a', 'b', 'c']));
    await edit(ref, 'b', 'dept', 'Tech');
    await waitFor(() => expect(rowIds()).toEqual(['a', 'c']));
    await waitFor(() => expect(cellEl('c', 'dept')).toHaveFocus());
  });

  test('a row that disappears while editing cancels the edit', async () => {
    const onCellEdit = vi.fn();
    const { rerender } = renderGrid({ data: items, onCellEdit });
    focusCell(cellEl('b', 'name')!);
    fireEvent.keyDown(gridEl(), { key: 'F2' });
    const input = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(input, { target: { value: 'Zed' } });
    rerender(<DataGrid<Item> columns={columns} getRowId={(r) => r.id} height={400} data={items.filter((i) => i.id !== 'b')} onCellEdit={onCellEdit} />);
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Edit Name' })).not.toBeInTheDocument());
    await flush();
    expect(onCellEdit).not.toHaveBeenCalled();
  });
});
