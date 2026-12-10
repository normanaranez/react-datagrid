import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { DataGrid, type DataGridRef, type GridColumnDef } from '../../src';

interface Person {
  id: string;
  name: string;
  dept: string | null | undefined;
  salary: number;
}

const people: Person[] = [
  { id: 'a', name: 'Ada', dept: 'Sales', salary: 10 },
  { id: 'b', name: 'Bob', dept: 'Sales', salary: 20 },
  { id: 'c', name: 'Cy', dept: 'Sales', salary: 30 },
  { id: 'd', name: 'Di', dept: 'Tech', salary: 40 },
  { id: 'e', name: 'Ed', dept: 'Tech', salary: 50 },
  { id: 'f', name: 'Flo', dept: 'Tech', salary: 60 },
];

const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'dept', header: 'Department' },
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
