import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataGrid, type GridColumnDef, type GridConfig, type ConfigChangeMeta } from '../../src';
import { CellErrorBoundary } from '../../src/components/Body/CellErrorBoundary';
import { flatColumns, groupedColumns, makePeople, type Person } from '../fixtures';

/* --------------------------------- helpers -------------------------------- */

const headerOf = (id: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(`[role="columnheader"][data-col-id="${id}"]`);
  if (!el) throw new Error(`no header for ${id}`);
  return el;
};

const justifyOf = (el: Element | null | undefined): string | undefined => el?.className.match(/justify-(start|center|end)/)?.[1];

/** Alignment of the header label (its content wrapper). */
const headerAlign = (id: string) => justifyOf(headerOf(id).querySelector(':scope > div'));

/** Alignments of every rendered body cell of a column (deduplicated). */
const cellAligns = (id: string) => {
  const cells = Array.from(document.querySelectorAll(`[role="gridcell"][data-col-id="${id}"]`));
  expect(cells.length).toBeGreaterThan(0);
  return [...new Set(cells.map(justifyOf))];
};

/** Text of one column's cells, in row order. */
const columnText = (id: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-row-id]'))
    .sort((a, b) => Number(a.getAttribute('aria-rowindex')) - Number(b.getAttribute('aria-rowindex')))
    .map((row) => row.querySelector(`[role="gridcell"][data-col-id="${id}"]`)?.textContent ?? '');

const bodyRowCount = () => document.querySelectorAll('[data-row-id]').length;

const openColumnMenu = async (label: string) => {
  await userEvent.click(screen.getByRole('button', { name: `${label} column menu` }));
  return screen.findByRole('menu');
};

/* -------------------------------- alignment ------------------------------- */

describe('alignment independence', () => {
  it('defaults: numbers right (header follows), text left', () => {
    render(<DataGrid columns={flatColumns} data={makePeople(5)} getRowId={(r) => r.id} />);
    expect(headerAlign('age')).toBe('end');
    expect(cellAligns('age')).toEqual(['end']);
    expect(headerAlign('firstName')).toBe('start');
    expect(cellAligns('firstName')).toEqual(['start']);
  });

  it('changing cell alignment from the header menu does not move the header label', async () => {
    const changes: ConfigChangeMeta[] = [];
    let last: GridConfig | undefined;
    render(
      <DataGrid
        columns={flatColumns}
        data={makePeople(5)}
        getRowId={(r) => r.id}
        onConfigChange={(c, change) => {
          last = c;
          changes.push(change);
        }}
      />,
    );
    const menu = await openColumnMenu('Age');
    await userEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /Align left/ }));

    expect(cellAligns('age')).toEqual(['start']);
    expect(headerAlign('age')).toBe('end');
    expect(changes.find((c) => c.type === 'align')).toEqual({ type: 'align', columnId: 'age', target: 'cell', from: 'right', to: 'left' });
    expect(last?.alignment).toEqual({ age: { align: 'left' } });
  });

  it('a header alignment in config does not change the cells, and vice versa', () => {
    render(
      <DataGrid
        columns={flatColumns}
        data={makePeople(5)}
        getRowId={(r) => r.id}
        initialConfig={{ alignment: { firstName: { headerAlign: 'right' }, lastName: { align: 'center' } } }}
      />,
    );
    expect(headerAlign('firstName')).toBe('end');
    expect(cellAligns('firstName')).toEqual(['start']);
    expect(cellAligns('lastName')).toEqual(['center']);
    expect(headerAlign('lastName')).toBe('start');
  });

  it('meta.headerAlign and meta.align are independent', () => {
    const columns: GridColumnDef<Person>[] = [
      { accessorKey: 'firstName', header: 'First name', meta: { align: 'right', headerAlign: 'center' } },
    ];
    render(<DataGrid columns={columns} data={makePeople(3)} getRowId={(r) => r.id} />);
    expect(headerAlign('firstName')).toBe('center');
    expect(cellAligns('firstName')).toEqual(['end']);
  });

  it('aligning a group header from its menu changes only that group header', async () => {
    render(<DataGrid columns={groupedColumns} data={makePeople(5)} getRowId={(r) => r.id} />);
    expect(headerAlign('name')).toBe('center');
    const menu = await openColumnMenu('Name');
    // Group menus have no sort/filter entries and align the header itself.
    expect(within(menu).queryByRole('menuitemcheckbox', { name: /Sort ascending/ })).toBeNull();
    await userEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /Align right/ }));

    expect(headerAlign('name')).toBe('end');
    expect(headerAlign('firstName')).toBe('start');
    expect(headerAlign('lastName')).toBe('start');
    expect(cellAligns('firstName')).toEqual(['start']);
    expect(cellAligns('lastName')).toEqual(['start']);
  });

  it('undo restores the previous alignment', async () => {
    // sortable: false isolates this from the menu-click-sorts bug below.
    const columns: GridColumnDef<Person>[] = [{ accessorKey: 'firstName', header: 'First name', meta: { sortable: false } }];
    render(<DataGrid columns={columns} data={makePeople(5)} getRowId={(r) => r.id} />);
    const menu = await openColumnMenu('First name');
    await userEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /Align center/ }));
    expect(cellAligns('firstName')).toEqual(['center']);
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(cellAligns('firstName')).toEqual(['start']);
    expect(headerAlign('firstName')).toBe('start');
  });
});

/* ------------------------- header popover click-through ------------------------ */

describe('header popovers', () => {
  // Regression (fixed): HeaderMenu and the column filter Popover are rendered with
  // createPortal *inside* HeaderCell. React synthetic events bubble through
  // portals along the React tree, and Popover only stops keydown propagation,
  // not click. So any click inside the menu or filter popover reaches the
  // header's onClick and toggles sorting: choosing "Align center" in the
  // "First name" menu also sorts by First name (aria-sort becomes "ascending";
  // onConfigChange receives an extra { type: 'sort' } change, and Undo then
  // reverts the sort instead of the alignment).
  it('choosing a header menu item does not sort the column', async () => {
    const onSortChange = vi.fn();
    render(<DataGrid columns={flatColumns} data={makePeople(5)} getRowId={(r) => r.id} onSortChange={onSortChange} />);
    const menu = await openColumnMenu('First name');
    await userEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /Align center/ }));
    expect(onSortChange).not.toHaveBeenCalled();
    expect(headerOf('firstName')).toHaveAttribute('aria-sort', 'none');
  });

  // Same root cause as above, for the column filter popover.
  it('clicking inside the column filter popover does not sort the column', async () => {
    const onSortChange = vi.fn();
    render(<DataGrid columns={flatColumns} data={makePeople(5)} getRowId={(r) => r.id} onSortChange={onSortChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Filter First name' }));
    const dialog = await screen.findByRole('dialog', { name: 'Filter First name' });
    await userEvent.click(dialog);
    expect(onSortChange).not.toHaveBeenCalled();
  });

  it('the menu sort items sort as labelled', async () => {
    const onSortChange = vi.fn();
    const columns: GridColumnDef<Person>[] = [{ accessorKey: 'lastName', header: 'Last name' }];
    render(<DataGrid columns={columns} data={makePeople(3)} getRowId={(r) => r.id} onSortChange={onSortChange} />);
    const menu = await openColumnMenu('Last name');
    await userEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /Sort descending/ }));
    // The first call is the menu action; see the click-through bug above for any extra call.
    expect(onSortChange.mock.calls[0]?.[0]).toEqual([{ id: 'lastName', desc: true }]);
  });
});

/* ---------------------------- cell error boundary -------------------------- */

describe('CellErrorBoundary', () => {
  let consoleError: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    // React logs caught render errors; keep the test output clean.
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    consoleError.mockRestore();
  });

  it('renders the fallback for a throwing cell while the rest of the grid renders', () => {
    const onRenderError = vi.fn<(e: unknown, info: { rowId: string; columnId: string }) => void>();
    const columns: GridColumnDef<Person>[] = [
      { accessorKey: 'firstName', header: 'First name' },
      {
        accessorKey: 'city',
        header: 'City',
        cell: (ctx) => {
          if (ctx.row.original.id === '2') throw new Error('bad cell');
          return <b>{String(ctx.getValue())}</b>;
        },
      },
    ];
    render(<DataGrid columns={columns} data={makePeople(4)} getRowId={(r) => r.id} onRenderError={onRenderError} />);

    const grid = screen.getByRole('grid');
    expect(within(grid).getAllByRole('img', { name: 'Error' })).toHaveLength(1);
    const badRow = grid.querySelector('[data-row-id="2"]') as HTMLElement;
    expect(within(badRow).getByRole('img', { name: 'Error' })).toBeInTheDocument();
    expect(within(badRow).getByText('First2')).toBeInTheDocument();
    // Every other row and cell still renders.
    expect(within(grid).getByText('First1')).toBeInTheDocument();
    expect(within(grid).getByText('Paris')).toBeInTheDocument();
    expect(within(grid).getByText('Tokyo')).toBeInTheDocument();
    expect(within(grid).getByText('Lima')).toBeInTheDocument();
    expect(onRenderError).toHaveBeenCalledWith(expect.any(Error), { rowId: '2', columnId: 'city' });
  });

  it('retries rendering when resetKey changes', () => {
    const Boom = ({ fail }: { fail: boolean }) => {
      if (fail) throw new Error('x');
      return <span>ok</span>;
    };
    const { rerender } = render(
      <CellErrorBoundary fallback={<span>fallback</span>} resetKey={1}>
        <Boom fail />
      </CellErrorBoundary>,
    );
    expect(screen.getByText('fallback')).toBeInTheDocument();
    rerender(
      <CellErrorBoundary fallback={<span>fallback</span>} resetKey={1}>
        <Boom fail={false} />
      </CellErrorBoundary>,
    );
    expect(screen.getByText('fallback')).toBeInTheDocument();
    rerender(
      <CellErrorBoundary fallback={<span>fallback</span>} resetKey={2}>
        <Boom fail={false} />
      </CellErrorBoundary>,
    );
    expect(screen.getByText('ok')).toBeInTheDocument();
  });

  it('catches non-Error throws (e.g. a thrown null)', () => {
    const ThrowsNull = (): never => {
      throw null;
    };
    render(
      <CellErrorBoundary fallback={<span>fallback</span>}>
        <ThrowsNull />
      </CellErrorBoundary>,
    );
    expect(screen.getByText('fallback')).toBeInTheDocument();
  });
});

/* ----------------------------------- RTL ---------------------------------- */

describe('RTL', () => {
  it('sets dir="rtl" on the grid root', () => {
    render(<DataGrid columns={flatColumns} data={makePeople(3)} getRowId={(r) => r.id} dir="rtl" />);
    const root = screen.getByRole('grid').closest('.dg-root');
    expect(root).toHaveAttribute('dir', 'rtl');
    expect(screen.getByText('First1')).toBeInTheDocument();
  });

  it('leaves dir unset by default and sets ltr when asked', () => {
    const { unmount } = render(<DataGrid columns={flatColumns} data={makePeople(3)} getRowId={(r) => r.id} />);
    expect(screen.getByRole('grid').closest('.dg-root')).not.toHaveAttribute('dir');
    unmount();
    render(<DataGrid columns={flatColumns} data={makePeople(3)} getRowId={(r) => r.id} dir="ltr" />);
    expect(screen.getByRole('grid').closest('.dg-root')).toHaveAttribute('dir', 'ltr');
  });

  it('uses logical alignment classes, so "left" means start in RTL', () => {
    render(<DataGrid columns={flatColumns} data={makePeople(3)} getRowId={(r) => r.id} dir="rtl" />);
    const content = document.querySelector('[role="gridcell"][data-col-id="firstName"] .dg-cell-content');
    expect(content?.className).toContain('text-start');
  });
});

/* --------------------------------- sorting -------------------------------- */

describe('sorting from the header', () => {
  // Ages 24, 23, 22, 21, 20 in data order.
  const data = makePeople(5).reverse();

  it('click on a text column toggles ascending, then descending, then unsorted', () => {
    const onSortChange = vi.fn();
    render(<DataGrid columns={flatColumns} data={data} getRowId={(r) => r.id} onSortChange={onSortChange} />);
    expect(headerOf('lastName')).toHaveAttribute('aria-sort', 'none');
    expect(columnText('lastName')).toEqual(['Last5', 'Last4', 'Last3', 'Last2', 'Last1']);

    fireEvent.click(headerOf('lastName'));
    expect(headerOf('lastName')).toHaveAttribute('aria-sort', 'ascending');
    expect(columnText('lastName')).toEqual(['Last1', 'Last2', 'Last3', 'Last4', 'Last5']);
    expect(onSortChange).toHaveBeenLastCalledWith([{ id: 'lastName', desc: false }]);

    fireEvent.click(headerOf('lastName'));
    expect(headerOf('lastName')).toHaveAttribute('aria-sort', 'descending');
    expect(columnText('lastName')).toEqual(['Last5', 'Last4', 'Last3', 'Last2', 'Last1']);

    fireEvent.click(headerOf('lastName'));
    expect(headerOf('lastName')).toHaveAttribute('aria-sort', 'none');
    expect(columnText('lastName')).toEqual(['Last5', 'Last4', 'Last3', 'Last2', 'Last1']);
  });

  it('a numeric column also sorts ascending first (no TanStack auto desc-first)', () => {
    render(<DataGrid columns={flatColumns} data={data} getRowId={(r) => r.id} />);
    fireEvent.click(headerOf('age'));
    expect(headerOf('age')).toHaveAttribute('aria-sort', 'ascending');
    expect(columnText('age')).toEqual(['20', '21', '22', '23', '24']);
    fireEvent.click(headerOf('age'));
    expect(headerOf('age')).toHaveAttribute('aria-sort', 'descending');
    expect(columnText('age')).toEqual(['24', '23', '22', '21', '20']);
  });

  it('Enter on a focused header sorts it', () => {
    render(<DataGrid columns={flatColumns} data={data} getRowId={(r) => r.id} />);
    const header = headerOf('firstName');
    header.focus();
    fireEvent.keyDown(header, { key: 'Enter', code: 'Enter' });
    expect(headerOf('firstName')).toHaveAttribute('aria-sort', 'ascending');
    expect(columnText('firstName')).toEqual(['First1', 'First2', 'First3', 'First4', 'First5']);
    fireEvent.keyDown(headerOf('firstName'), { key: 'Enter', code: 'Enter' });
    expect(headerOf('firstName')).toHaveAttribute('aria-sort', 'descending');
  });

  it('Shift+Enter adds a column to a multi-sort', () => {
    const onSortChange = vi.fn();
    render(<DataGrid columns={flatColumns} data={data} getRowId={(r) => r.id} onSortChange={onSortChange} />);
    fireEvent.keyDown(headerOf('city'), { key: 'Enter', code: 'Enter' });
    fireEvent.keyDown(headerOf('lastName'), { key: 'Enter', code: 'Enter', shiftKey: true });
    expect(onSortChange).toHaveBeenLastCalledWith([
      { id: 'city', desc: false },
      { id: 'lastName', desc: false },
    ]);
    expect(headerOf('city')).toHaveAttribute('aria-sort', 'ascending');
    expect(headerOf('lastName')).toHaveAttribute('aria-sort', 'ascending');
    // Plain Enter replaces the multi-sort.
    fireEvent.keyDown(headerOf('firstName'), { key: 'Enter', code: 'Enter' });
    expect(onSortChange).toHaveBeenLastCalledWith([{ id: 'firstName', desc: false }]);
  });

  it('does not sort a column with sortable: false, or a group header', () => {
    const columns: GridColumnDef<Person>[] = [
      { accessorKey: 'age', header: 'Age', meta: { sortable: false } },
      ...groupedColumns.slice(0, 1),
    ];
    const onSortChange = vi.fn();
    render(<DataGrid columns={columns} data={data} getRowId={(r) => r.id} onSortChange={onSortChange} />);
    fireEvent.click(headerOf('age'));
    fireEvent.keyDown(headerOf('age'), { key: 'Enter', code: 'Enter' });
    fireEvent.click(headerOf('name'));
    expect(onSortChange).not.toHaveBeenCalled();
    expect(headerOf('age')).not.toHaveAttribute('aria-sort');
  });
});

/* ------------------------------ global search ----------------------------- */

describe('global search', () => {
  it('filters rows across columns after the debounce, and Escape clears it', async () => {
    const onFilterChange = vi.fn();
    render(<DataGrid columns={flatColumns} data={makePeople(8)} getRowId={(r) => r.id} onFilterChange={onFilterChange} />);
    expect(bodyRowCount()).toBe(8);
    const search = screen.getByRole('searchbox', { name: 'Search' });

    await userEvent.type(search, 'berlin');
    await waitFor(() => expect(bodyRowCount()).toBe(2));
    expect(columnText('city')).toEqual(['Berlin', 'Berlin']);
    expect(screen.getByText('2 of 8 rows')).toBeInTheDocument();
    expect(onFilterChange).toHaveBeenLastCalledWith([], 'berlin');

    await userEvent.type(search, '{Escape}');
    expect(search).toHaveValue('');
    await waitFor(() => expect(bodyRowCount()).toBe(8));
  });

  it('matches any column, e.g. a number', async () => {
    render(<DataGrid columns={flatColumns} data={makePeople(8)} getRowId={(r) => r.id} />);
    await userEvent.type(screen.getByRole('searchbox'), '27');
    await waitFor(() => expect(bodyRowCount()).toBe(1));
    expect(columnText('firstName')).toEqual(['First8']);
  });

  it('shows the empty state when nothing matches', async () => {
    render(<DataGrid columns={flatColumns} data={makePeople(8)} getRowId={(r) => r.id} emptyState={<span>nothing here</span>} />);
    await userEvent.type(screen.getByRole('searchbox'), 'zzz');
    expect(await screen.findByText('nothing here')).toBeInTheDocument();
    expect(bodyRowCount()).toBe(0);
  });

  it('the clear button resets the search', async () => {
    render(<DataGrid columns={flatColumns} data={makePeople(8)} getRowId={(r) => r.id} initialConfig={{ globalFilter: 'tokyo' }} />);
    expect(bodyRowCount()).toBe(2);
    expect(screen.getByRole('searchbox')).toHaveValue('tokyo');
    await userEvent.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Clear search' }));
    expect(bodyRowCount()).toBe(8);
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  // Regression (fixed): GlobalSearch commits through a 250ms debounce, but Escape (and the
  // clear button) set the filter to '' immediately without cancelling the
  // pending debounced commit. Typing and pressing Escape within 250ms clears
  // the box, then the stale commit fires and re-applies the typed text: the
  // search box fills back up with "berlin" and the rows are filtered again.
  it('Escape right after typing is not undone by the pending debounced commit', async () => {
    render(<DataGrid columns={flatColumns} data={makePeople(8)} getRowId={(r) => r.id} />);
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'berlin' } });
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(search).toHaveValue('');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    expect(search).toHaveValue('');
    expect(bodyRowCount()).toBe(8);
  });
});
