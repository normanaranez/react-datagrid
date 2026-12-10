import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { DataGrid, type DataGridRef, type GridColumnDef } from '../../src';

interface Item {
  id: string;
  path: string[];
  size?: number;
}

const items: Item[] = [
  { id: 'cv', path: ['Documents', 'cv.pdf'], size: 10 },
  { id: 'tax', path: ['Documents', 'Taxes', '2025.pdf'], size: 30 },
  { id: 'cat', path: ['Pictures', 'cat.png'], size: 5 },
];

const columns: GridColumnDef<Item>[] = [
  { accessorKey: 'size', header: 'Size', meta: { dataType: 'number', aggregation: 'sum' } },
];

const treeLabels = () =>
  screen
    .getAllByRole('gridcell')
    .filter((c) => c.getAttribute('data-col-id') === 'dg-tree')
    .map((c) => c.textContent);

function renderTree(extra: Partial<Parameters<typeof DataGrid<Item>>[0]> = {}) {
  const ref = createRef<DataGridRef<Item>>();
  render(
    <DataGrid<Item>
      ref={ref}
      columns={columns}
      data={items}
      getRowId={(r) => r.id}
      height={400}
      treeData={{ getDataPath: (r) => r.path }}
      {...extra}
    />,
  );
  return ref;
}

describe('tree data', () => {
  it('renders a treegrid with collapsed top-level rows and a tree column', () => {
    renderTree();
    expect(screen.getByRole('treegrid')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Group/ })).toBeInTheDocument();
    expect(treeLabels()).toEqual(['Documents', 'Pictures']);
    const docsRow = screen.getAllByRole('row').find((r) => r.textContent?.includes('Documents'));
    expect(docsRow).toHaveAttribute('aria-level', '1');
    expect(docsRow).toHaveAttribute('aria-expanded', 'false');
  });

  it('expands and collapses with the chevron', () => {
    renderTree();
    fireEvent.click(screen.getAllByRole('button', { name: 'Expand row' })[0]!);
    expect(treeLabels()).toEqual(['Documents', 'cv.pdf', 'Taxes', 'Pictures']);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse row' }));
    expect(treeLabels()).toEqual(['Documents', 'Pictures']);
  });

  it('opens levels with defaultExpanded and expands/collapses all through the ref', () => {
    const ref = renderTree({ treeData: { getDataPath: (r) => r.path, defaultExpanded: 1 } });
    expect(treeLabels()).toEqual(['Documents', 'cv.pdf', 'Taxes', 'Pictures', 'cat.png']);
    act(() => ref.current?.expandAll());
    expect(treeLabels()).toContain('2025.pdf');
    act(() => ref.current?.collapseAll());
    expect(treeLabels()).toEqual(['Documents', 'Pictures']);
  });

  it('shows aggregated values on parent rows', () => {
    renderTree();
    const docsRow = screen.getAllByRole('row').find((r) => r.textContent?.includes('Documents'))!;
    expect(within(docsRow).getByText('40')).toBeInTheDocument(); // 10 + 30
  });

  it('quick search keeps the ancestors of matching rows', () => {
    vi.useFakeTimers();
    try {
      renderTree();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: '2025' } });
      act(() => vi.advanceTimersByTime(300));
      act(() => {
        screen.getAllByRole('button', { name: 'Expand row' }).forEach((b) => fireEvent.click(b));
      });
      act(() => {
        screen.queryAllByRole('button', { name: 'Expand row' }).forEach((b) => fireEvent.click(b));
      });
      expect(treeLabels()).toEqual(['Documents', 'Taxes', '2025.pdf']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('selecting a parent checkbox selects its descendants and reports data rows', () => {
    const onSelectionChange = vi.fn();
    renderTree({
      selectionMode: 'multiple',
      checkboxSelection: true,
      onSelectionChange,
      treeData: { getDataPath: (r) => r.path, defaultExpanded: -1 },
    });
    const docsRow = screen.getAllByRole('row').find((r) => r.textContent?.includes('Documents'))!;
    fireEvent.click(within(docsRow).getByRole('checkbox'));
    const last = onSelectionChange.mock.calls.at(-1)!;
    expect((last[1] as Item[]).map((i) => i.id).sort()).toEqual(['cv', 'tax']);
    // Unticking one child leaves the parent mixed.
    const cvRow = screen.getAllByRole('row').find((r) => r.textContent?.includes('cv.pdf'))!;
    fireEvent.click(within(cvRow).getByRole('checkbox'));
    expect((within(docsRow).getByRole('checkbox') as HTMLInputElement).indeterminate).toBe(true);
  });

  it('ArrowRight expands and ArrowLeft collapses on the tree column', () => {
    renderTree();
    const grid = screen.getByRole('treegrid');
    const firstCell = screen.getAllByRole('gridcell').find((c) => c.textContent === 'Documents')!;
    fireEvent.mouseDown(firstCell);
    fireEvent.mouseUp(firstCell);
    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    expect(treeLabels()).toContain('cv.pdf');
    fireEvent.keyDown(grid, { key: 'ArrowLeft' });
    expect(treeLabels()).not.toContain('cv.pdf');
  });

  it('supports nested children and parent ids', () => {
    interface Person {
      id: string;
      name: string;
      managerId: string | null;
      reports?: Person[];
    }
    const flat: Person[] = [
      { id: '1', name: 'Ada', managerId: null },
      { id: '2', name: 'Grace', managerId: '1' },
    ];
    const { unmount } = render(
      <DataGrid<Person>
        columns={[{ accessorKey: 'name', header: 'Name' }]}
        data={flat}
        getRowId={(r) => r.id}
        treeData={{ getParentId: (r) => r.managerId, getLabel: (r) => r.name, defaultExpanded: -1 }}
      />,
    );
    expect(treeLabels()).toEqual(['Ada', 'Grace']);
    unmount();
    const nested: Person[] = [{ id: '1', name: 'Ada', managerId: null, reports: [{ id: '2', name: 'Grace', managerId: null }] }];
    render(
      <DataGrid<Person>
        columns={[{ accessorKey: 'name', header: 'Name' }]}
        data={nested}
        getRowId={(r) => r.id}
        treeData={{ getChildren: (r) => r.reports, getLabel: (r) => r.name, defaultExpanded: -1 }}
      />,
    );
    expect(treeLabels()).toEqual(['Ada', 'Grace']);
  });

  it('counts tree rows in the footer, not data rows', () => {
    // 3 data rows + 3 folder rows (Documents, Taxes, Pictures); collapsed rows still count.
    renderTree();
    expect(screen.getByText('6 rows')).toBeTruthy();
  });
});
