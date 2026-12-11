import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createRef } from 'react';
import { DataGrid, type DataGridRef, type GridColumnDef } from '../../src';

interface Person {
  id: string;
  name: string;
  dept: string | null | undefined;
  team: string;
  salary: number;
}

const people: Person[] = [
  { id: 'a', name: 'Ada', dept: 'Sales', team: 'A', salary: 10 },
  { id: 'b', name: 'Bob', dept: 'Sales', team: 'A', salary: 20 },
  { id: 'c', name: 'Cy', dept: 'Sales', team: 'A', salary: 30 },
  { id: 'd', name: 'Di', dept: 'Tech', team: 'B', salary: 40 },
  { id: 'e', name: 'Ed', dept: 'Tech', team: 'B', salary: 50 },
  { id: 'f', name: 'Flo', dept: 'Tech', team: 'B', salary: 60 },
];

const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'dept', header: 'Department' },
  { accessorKey: 'team', header: 'Team' },
  { accessorKey: 'salary', header: 'Salary', meta: { dataType: 'number', aggregation: 'sum' } },
];

type Props = Partial<Parameters<typeof DataGrid<Person>>[0]>;

function renderGrid(extra: Props = {}) {
  const ref = createRef<DataGridRef<Person>>();
  const onSelectionChange = vi.fn();
  const utils = render(
    <DataGrid<Person>
      ref={ref}
      columns={columns}
      data={people}
      getRowId={(r) => r.id}
      height={500}
      showGroupPanel
      selectionMode="multiple"
      checkboxSelection
      initialConfig={{ grouping: ['dept'] }}
      onSelectionChange={onSelectionChange}
      {...extra}
    />,
  );
  return { ref, onSelectionChange, ...utils };
}

/** The rendered row whose text contains `text`. */
const rowWith = (text: string) => {
  const row = screen.getAllByRole('row').find((r) => r.textContent?.includes(text));
  if (!row) throw new Error(`no row with "${text}"`);
  return row;
};
const checkboxIn = (row: HTMLElement) => within(row).getByRole('checkbox') as HTMLInputElement;
const lastSelectedIds = (fn: ReturnType<typeof vi.fn>) =>
  ((fn.mock.calls.at(-1)?.[1] ?? []) as Person[]).map((p) => p.id).sort();

describe('row grouping: selection', () => {
  it('group checkbox selects every row in the group, even collapsed', () => {
    const { onSelectionChange } = renderGrid();
    fireEvent.click(checkboxIn(rowWith('Sales')));
    expect(lastSelectedIds(onSelectionChange)).toEqual(['a', 'b', 'c']);
    expect(checkboxIn(rowWith('Sales')).checked).toBe(true);
  });

  it('group checkbox is mixed when some rows are selected', () => {
    renderGrid();
    fireEvent.click(checkboxIn(rowWith('Sales')));
    fireEvent.click(within(rowWith('Sales')).getByRole('button', { name: 'Expand row' }));
    fireEvent.click(checkboxIn(rowWith('Bob')));
    const group = checkboxIn(rowWith('Sales'));
    expect(group.checked).toBe(false);
    expect(group.indeterminate).toBe(true);
  });

  it('select all selects data rows only', () => {
    const { ref } = renderGrid();
    act(() => ref.current?.selectAll());
    expect(ref.current?.getSelectedRows().map((p) => p.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    const header = screen.getByRole('checkbox', { name: 'Select all rows' }) as HTMLInputElement;
    expect(header.checked).toBe(true);
  });

  it('shift-click across a collapsed group selects its rows', () => {
    const { onSelectionChange } = renderGrid({ initialConfig: { grouping: ['dept'] } });
    // Open Tech only; Sales stays collapsed above it.
    fireEvent.click(within(rowWith('Tech')).getByRole('button', { name: 'Expand row' }));
    // Anchor on the collapsed Sales group, then shift-click Di inside the open Tech group.
    fireEvent.click(checkboxIn(rowWith('Sales')));
    fireEvent.click(checkboxIn(rowWith('Di')), { shiftKey: true });
    expect(lastSelectedIds(onSelectionChange)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('selection survives a grouping change', () => {
    const { ref } = renderGrid();
    fireEvent.click(checkboxIn(rowWith('Sales')));
    fireEvent.click(screen.getByRole('button', { name: 'Ungroup Department' }));
    expect(ref.current?.getSelectedRows().map((p) => p.id).sort()).toEqual(['a', 'b', 'c']);
    expect(checkboxIn(rowWith('Ada')).checked).toBe(true);
  });
});

const groupLabels = () =>
  screen
    .getAllByRole('row')
    .filter((r) => r.getAttribute('aria-expanded') !== null)
    .map((r) => `${r.getAttribute('aria-level')}:${r.getAttribute('aria-expanded')}`);

describe('row grouping: expansion, keyboard and ARIA', () => {
  it('groupDefaultExpanded={1} opens the first level only', () => {
    renderGrid({ initialConfig: { grouping: ['dept', 'team'] }, groupDefaultExpanded: 1 });
    expect(groupLabels()).toEqual(['1:true', '2:false', '1:true', '2:false']);
  });

  it('groupDefaultExpanded={-1} opens every level', () => {
    renderGrid({ initialConfig: { grouping: ['dept', 'team'] }, groupDefaultExpanded: -1 });
    expect(groupLabels()).toEqual(['1:true', '2:true', '1:true', '2:true']);
    expect(screen.getByText('Ada')).toBeInTheDocument();
  });

  it('a group the user collapses stays collapsed when data changes', () => {
    const { rerender } = renderGrid({ groupDefaultExpanded: -1 });
    fireEvent.click(within(rowWith('Sales')).getByRole('button', { name: 'Collapse row' }));
    rerender(
      <DataGrid<Person>
        columns={columns}
        data={[...people, { id: 'g', name: 'Gus', dept: 'Sales', team: 'A', salary: 70 }]}
        getRowId={(r) => r.id}
        height={500}
        showGroupPanel
        initialConfig={{ grouping: ['dept'] }}
        groupDefaultExpanded={-1}
      />,
    );
    expect(rowWith('Sales')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Gus')).not.toBeInTheDocument();
  });

  it('the grid is a treegrid with aria-level while grouped', () => {
    renderGrid({ groupDefaultExpanded: -1 });
    expect(screen.getByRole('treegrid')).toBeInTheDocument();
    expect(rowWith('Sales')).toHaveAttribute('aria-level', '1');
    expect(rowWith('Ada')).toHaveAttribute('aria-level', '2');
  });

  it('arrow keys expand and collapse a group, and ← on a row focuses its group', async () => {
    renderGrid();
    const grid = screen.getByRole('treegrid');
    const focusCell = (cell: HTMLElement) => {
      fireEvent.mouseDown(cell);
      fireEvent.mouseUp(cell);
    };
    focusCell(within(rowWith('Sales')).getAllByRole('gridcell')[1]!);
    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    expect(rowWith('Sales')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(grid, { key: 'ArrowLeft' });
    expect(rowWith('Sales')).toHaveAttribute('aria-expanded', 'false');
    fireEvent.keyDown(grid, { key: 'Enter' });
    expect(rowWith('Sales')).toHaveAttribute('aria-expanded', 'true');
    focusCell(within(rowWith('Ada')).getAllByRole('gridcell').find((c) => c.textContent === 'Ada')!);
    fireEvent.keyDown(grid, { key: 'ArrowLeft' });
    await waitFor(() => expect(document.activeElement?.closest('[role="row"]')?.textContent).toContain('Sales'));
  });

  it('blank values form one "(Blank)" group', () => {
    const blanks: Person[] = [
      { id: 'x', name: 'Xi', dept: null, team: 'A', salary: 1 },
      { id: 'y', name: 'Yu', dept: undefined, team: 'A', salary: 2 },
      { id: 'z', name: 'Zo', dept: '', team: 'A', salary: 3 },
    ];
    renderGrid({ data: [...people, ...blanks] });
    expect(rowWith('(Blank)').textContent).toContain('(3)');
    expect(groupLabels()).toHaveLength(3);
  });

  it('grouping by a hidden column still groups and uses its valueFormatter', () => {
    const cols: GridColumnDef<Person>[] = [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'dept', header: 'Department', meta: { valueFormatter: (v) => `Dept ${String(v)}` } },
    ];
    renderGrid({ columns: cols, initialConfig: { grouping: ['dept'], columnVisibility: { dept: false } } });
    expect(rowWith('Dept Sales').textContent).toContain('(3)');
  });

  it('grouping UI is hidden with treeData, and rows are not grouped', () => {
    render(
      <DataGrid<Person>
        columns={columns}
        data={people}
        getRowId={(r) => r.id}
        height={500}
        showGroupPanel
        initialConfig={{ grouping: ['dept'] }}
        treeData={{ getDataPath: (r) => [r.dept ?? '', r.name] }}
      />,
    );
    expect(screen.queryByText('Drag a column header here to group by it')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Group by this column' })).not.toBeInTheDocument();
  });

  it('undo restores the previous grouping', () => {
    const { ref } = renderGrid({ initialConfig: {} });
    act(() => ref.current?.setConfig({ grouping: ['dept'] }));
    expect(ref.current?.getConfig().grouping).toEqual(['dept']);
    act(() => ref.current?.undo());
    expect(ref.current?.getConfig().grouping ?? []).toEqual([]);
  });
});

describe('row grouping: columns sidebar', () => {
  const lastGrouping = (fn: ReturnType<typeof vi.fn>) => (fn.mock.calls.at(-1)?.[0] as { grouping?: string[] } | undefined)?.grouping;
  const renderWithSidebar = (grouping: string[]) => {
    const onConfigChange = vi.fn();
    renderGrid({ initialConfig: { grouping, sidebarOpen: true }, onConfigChange });
    return onConfigChange;
  };

  it('with no grouping, the sidebar says how to group (it is not a drop zone)', () => {
    renderWithSidebar([]);
    const section = screen.getByRole('region', { name: 'Row groups' });
    expect(section).toHaveTextContent("Use a column's menu to group by it");
    expect(section).not.toHaveTextContent('Drag');
  });

  it('sidebar "Group by" adds a grouping', () => {
    const onConfigChange = renderWithSidebar(['dept']);
    fireEvent.click(screen.getByRole('button', { name: 'Group by Team' }));
    expect(lastGrouping(onConfigChange)).toEqual(['dept', 'team']);
  });

  it('remove chip ungroups', () => {
    const onConfigChange = renderWithSidebar(['dept', 'team']);
    const section = screen.getByRole('region', { name: 'Row groups' });
    fireEvent.click(within(section).getByRole('button', { name: 'Ungroup Department' }));
    expect(lastGrouping(onConfigChange)).toEqual(['team']);
  });

  it('move down swaps the order', () => {
    const onConfigChange = renderWithSidebar(['dept', 'team']);
    const section = screen.getByRole('region', { name: 'Row groups' });
    fireEvent.click(within(section).getAllByRole('button', { name: 'Move group down' })[0]!);
    expect(lastGrouping(onConfigChange)).toEqual(['team', 'dept']);
  });
});

describe('row grouping: export', () => {
  /** Captures the CSV text the grid downloads. */
  function captureCsv() {
    const blobs: Blob[] = [];
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (b: Blob) => (blobs.push(b), 'blob:test') });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => undefined });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    return async () => new TextDecoder().decode(new Uint8Array(await blobs.at(-1)!.arrayBuffer()).slice(3));
  }

  it('exports every row of collapsed groups, without group rows', async () => {
    const read = captureCsv();
    const { ref } = renderGrid();
    await act(() => ref.current!.exportData({ format: 'csv' }));
    const lines = (await read()).split('\r\n');
    expect(lines).toHaveLength(7);
    const name = lines[0]!.split(',').indexOf('Name');
    expect(lines.slice(1).map((l) => l.split(',')[name])).toEqual(['Ada', 'Bob', 'Cy', 'Di', 'Ed', 'Flo']);
    vi.restoreAllMocks();
  });

  it('export "selected" and copy include selected rows inside collapsed groups', async () => {
    const read = captureCsv();
    const { ref } = renderGrid();
    fireEvent.click(checkboxIn(rowWith('Sales')));
    await act(() => ref.current!.exportData({ format: 'csv', scope: 'selected' }));
    const lines = (await read()).split('\r\n');
    const name = lines[0]!.split(',').indexOf('Name');
    expect(lines.slice(1).map((l) => l.split(',')[name])).toEqual(['Ada', 'Bob', 'Cy']);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => undefined } });
    const copied = await act(() => ref.current!.copySelection());
    expect(copied.split('\n').filter(Boolean).map((l) => l.split('\t').find((v) => ['Ada', 'Bob', 'Cy'].includes(v)))).toEqual(['Ada', 'Bob', 'Cy']);
    vi.restoreAllMocks();
  });
});

describe('row grouping: Enter key', () => {
  it('Enter reaches a cell\'s own key handler when the grid is not grouped', () => {
    const onEnter = vi.fn();
    const cols: GridColumnDef<Person>[] = [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: (ctx) => (
          <div tabIndex={0} data-testid={`cell-${ctx.row.id}`} onKeyDown={(e) => e.key === 'Enter' && onEnter()}>
            {String(ctx.getValue())}
          </div>
        ),
      },
    ];
    renderGrid({ columns: cols, initialConfig: {} });
    fireEvent.keyDown(screen.getByTestId('cell-a'), { key: 'Enter' });
    expect(onEnter).toHaveBeenCalledTimes(1);
  });
});
