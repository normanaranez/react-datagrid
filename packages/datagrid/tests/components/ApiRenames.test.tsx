import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { createRef } from 'react';
import { DataGrid, useDataGrid, type DataGridRef, type DataGridInstance, type FetchPageParams, type GridColumnDef, type UseDataGridOptions } from '../../src';

interface Item {
  id: string;
  a: string;
  b: string;
}
const data: Item[] = [
  { id: '1', a: 'A1', b: 'B1' },
  { id: '2', a: 'A2', b: 'B2' },
];
const columns: GridColumnDef<Item>[] = [
  { accessorKey: 'a', header: 'A' },
  { accessorKey: 'b', header: 'B' },
];

function renderHeadless(options: Partial<UseDataGridOptions<Item>> = {}) {
  const current: { grid: DataGridInstance<Item> | null } = { grid: null };
  function Probe() {
    current.grid = useDataGrid<Item>({ columns, data, getRowId: (r) => r.id, ...options });
    return null;
  }
  render(<Probe />);
  return () => current.grid!;
}

describe('column events use the onXChange names', () => {
  test('onColumnOrderChange gets the new order and the moved column; onColumnMove still fires', () => {
    const onColumnOrderChange = vi.fn();
    const onColumnMove = vi.fn();
    const grid = renderHeadless({ onColumnOrderChange, onColumnMove });
    act(() => void grid().actions.moveColumn('b', 'a'));
    expect(onColumnOrderChange).toHaveBeenCalledWith(['b', 'a'], { columnId: 'b' });
    expect(onColumnMove).toHaveBeenCalledWith('b', ['b', 'a']);
  });

  test('onColumnPinningChange gets the whole pinning and what changed; onColumnPin still fires', () => {
    const onColumnPinningChange = vi.fn();
    const onColumnPin = vi.fn();
    const grid = renderHeadless({ onColumnPinningChange, onColumnPin });
    act(() => grid().actions.pinColumn('b', 'left'));
    expect(onColumnPinningChange).toHaveBeenCalledWith({ left: ['b'], right: [] }, { columnIds: ['b'], side: 'left' });
    expect(onColumnPin).toHaveBeenCalledWith(['b'], 'left');
  });

  test('onColumnSizingChange gets the sizes; onColumnResize still fires', async () => {
    const onColumnSizingChange = vi.fn();
    const onColumnResize = vi.fn();
    const grid = renderHeadless({ onColumnSizingChange, onColumnResize });
    act(() => grid().table.setColumnSizing({ a: 222 }));
    await waitFor(() => expect(onColumnSizingChange).toHaveBeenCalledWith(expect.objectContaining({ a: 222 })));
    expect(onColumnResize).toHaveBeenCalledWith(expect.objectContaining({ a: 222 }));
  });
});

describe('renamed props', () => {
  test('cellSelection={false} turns cell range selection off', () => {
    const grid = renderHeadless({ cellSelection: false });
    expect(grid().table.options.enableCellSelection).toBe(false);
  });

  test('detailExpandMode and onDetailExpandedChange work like expandMode and onDetailToggle', () => {
    const onDetailExpandedChange = vi.fn();
    render(
      <DataGrid<Item>
        columns={columns}
        data={data}
        getRowId={(r) => r.id}
        height={300}
        renderDetail={(row) => <p>Detail {row.original.a}</p>}
        detailExpandMode="single"
        onDetailExpandedChange={onDetailExpandedChange}
      />,
    );
    const arrowOf = (id: string) => within(document.querySelector<HTMLElement>(`[role="row"][data-row-id="${id}"]`)!).getByRole('button', { name: /Expand row|Collapse row/ });
    fireEvent.click(arrowOf('1'));
    fireEvent.click(arrowOf('2'));
    expect(screen.queryByText('Detail A1')).toBeNull();
    expect(screen.getByText('Detail A2')).toBeInTheDocument();
    expect(onDetailExpandedChange.mock.calls.map(([row, open]) => `${row.id}:${open}`)).toEqual(['1:true', '1:false', '2:true']);
  });

  test('loadMoreThreshold asks for the next page earlier', async () => {
    const page = (start: number) => Array.from({ length: 60 }, (_, i) => ({ id: String(start + i), a: `A${start + i}`, b: '' }));
    const fetchPage = vi.fn(async (p: FetchPageParams<number>) => ({ rows: page(p.pageParam ?? 0), nextCursor: (p.pageParam ?? 0) + 60 }));
    render(<DataGrid<Item> columns={columns} fetchPage={fetchPage} getRowId={(r) => r.id} height={300} loadMoreThreshold={100} />);
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2));
  });
});

describe('ref selectAll and expandAll', () => {
  test('selectAll takes an options object (a boolean still works until 1.0)', () => {
    const ref = createRef<DataGridRef<Item>>();
    render(<DataGrid<Item> ref={ref} columns={columns} data={data} getRowId={(r) => r.id} height={300} selectionMode="multiple" />);
    act(() => ref.current!.selectAll({ acrossPages: false }));
    expect(ref.current!.getSelectedRows().map((r) => r.id)).toEqual(['1', '2']);
    act(() => ref.current!.clearSelection());
    act(() => ref.current!.selectAll(false));
    expect(ref.current!.getSelectedRows()).toHaveLength(2);
  });

  test('expandAll and collapseAll open and close row groups', () => {
    const ref = createRef<DataGridRef<Item>>();
    render(<DataGrid<Item> ref={ref} columns={columns} data={data} getRowId={(r) => r.id} height={300} showGroupPanel initialConfig={{ grouping: ['b'] }} />);
    const dataRows = () => document.querySelectorAll('[role="row"][data-row-id="1"], [role="row"][data-row-id="2"]').length;
    expect(dataRows()).toBe(0);
    act(() => ref.current!.expandAll());
    expect(dataRows()).toBe(2);
    act(() => ref.current!.collapseAll());
    expect(dataRows()).toBe(0);
  });
});

describe('default hotkeys', () => {
  test('a grid shortcut cancels the browser action (Ctrl+Shift+R aligns, it does not reload)', async () => {
    render(<DataGrid columns={columns} data={data} getRowId={(r) => r.id} />);
    const cell = screen.getByRole('gridcell', { name: 'A1' });
    fireEvent.mouseDown(cell);
    fireEvent.mouseUp(cell);
    const allowed = fireEvent.keyDown(screen.getByRole('grid'), { key: 'R', code: 'KeyR', ctrlKey: true, shiftKey: true });
    expect(allowed).toBe(false);
    await waitFor(() => expect(screen.getByRole('gridcell', { name: 'A1' }).className).toMatch(/text-right|justify-end/));
  });
});

describe('getFilterOptions context', () => {
  test('gets an abort signal and the other columns\' filters; closing the filter aborts the request', async () => {
    const seen: { signal?: AbortSignal; columnFilters?: unknown; globalFilter?: string } = {};
    const getFilterOptions = vi.fn((_id: string, ctx: { signal: AbortSignal; columnFilters: unknown; globalFilter: string }) => {
      Object.assign(seen, ctx);
      return new Promise<string[]>(() => undefined);
    });
    const setColumns: GridColumnDef<Item>[] = [
      { accessorKey: 'a', header: 'A', meta: { filterType: 'set' } },
      { accessorKey: 'b', header: 'B' },
    ];
    const bFilter = { id: 'b', value: { kind: 'text' as const, op: 'contains' as const, value: 'B' } };
    const aFilter = { id: 'a', value: { kind: 'set' as const, values: ['A1'] } };
    render(
      <DataGrid
        columns={setColumns}
        fetchPage={async () => ({ rows: data })}
        getRowId={(r) => r.id}
        getFilterOptions={getFilterOptions}
        initialConfig={{ columnFilters: [aFilter, bFilter], globalFilter: 'x' }}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Filter A' }));
    await waitFor(() => expect(getFilterOptions).toHaveBeenCalledTimes(1));
    expect(getFilterOptions.mock.calls[0]![0]).toBe('a');
    expect(seen.columnFilters).toEqual([bFilter]);
    expect(seen.globalFilter).toBe('x');
    expect(seen.signal?.aborted).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Filter A' }));
    await waitFor(() => expect(seen.signal?.aborted).toBe(true));
  });
});

describe('getFilterOptions context stays current', () => {
  test('an open set filter asks again when another filter or the search changes', async () => {
    const getFilterOptions = vi.fn((_id: string, _ctx: { columnFilters: unknown; globalFilter: string }) => ['A1', 'A2']);
    const ref = createRef<DataGridRef<Item>>();
    render(
      <DataGrid
        ref={ref}
        columns={[
          { accessorKey: 'a', header: 'A', meta: { filterType: 'set' } },
          { accessorKey: 'b', header: 'B' },
        ]}
        // A data source that keeps its rows while it refetches (React Query's placeholderData): the row count never changes.
        dataSource={{ rows: data, hasNextPage: false, isFetching: false, isLoading: false, error: null, fetchNextPage: () => undefined, retry: () => undefined }}
        getRowId={(r) => r.id}
        getFilterOptions={getFilterOptions}
        sidebar={{ defaultTab: 'filters' }}
        initialConfig={{ sidebarOpen: true }}
      />,
    );
    await waitFor(() => expect(getFilterOptions).toHaveBeenCalled());
    const bFilter = { id: 'b', value: { kind: 'text' as const, op: 'contains' as const, value: 'B' } };
    act(() => ref.current!.setConfig({ columnFilters: [bFilter], globalFilter: 'q' }));
    await waitFor(() =>
      expect(getFilterOptions).toHaveBeenLastCalledWith('a', expect.objectContaining({ columnFilters: [bFilter], globalFilter: 'q' })),
    );
  });
});
