import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataGrid } from '../../src';
import type { FetchGroupsParams, FetchPageParams, GridColumnDef, GroupResult } from '../../src';

interface Person {
  id: string;
  name: string;
  dept: string;
  team: string;
  salary: number;
}

const people: Person[] = [
  { id: 'a', name: 'Ada', dept: 'Sales', team: 'A', salary: 10 },
  { id: 'b', name: 'Bob', dept: 'Sales', team: 'A', salary: 20 },
  { id: 'c', name: 'Cy', dept: 'Sales', team: 'B', salary: 30 },
  { id: 'd', name: 'Di', dept: 'Tech', team: 'C', salary: 40 },
  { id: 'e', name: 'Ed', dept: 'Tech', team: 'C', salary: 50 },
  { id: 'f', name: 'Flo', dept: 'Tech', team: 'D', salary: 60 },
];

const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'dept', header: 'Department' },
  { accessorKey: 'team', header: 'Team' },
  { accessorKey: 'salary', header: 'Salary', meta: { aggregation: 'sum' } },
];

/** Filters `people` by the grid's column filters (text "contains"), then by the group path. */
function matching(p: { columnFilters: FetchPageParams['columnFilters']; grouping: string[]; groupKeys: string[] }, rows = people) {
  return rows.filter(
    (r) =>
      p.columnFilters.every((f) => String(r[f.id as keyof Person]).toLowerCase().includes(String((f.value as { value?: unknown })?.value ?? f.value).toLowerCase())) &&
      p.groupKeys.every((k, i) => String(r[p.grouping[i] as keyof Person]) === k),
  );
}

function fakeApi(rows = people) {
  const fetchGroups = vi.fn(async (p: FetchGroupsParams) => {
    const col = p.grouping[p.groupKeys.length] as keyof Person;
    const counts = new Map<string, number>();
    for (const r of matching(p, rows)) counts.set(String(r[col]), (counts.get(String(r[col])) ?? 0) + 1);
    const groups: GroupResult[] = [...counts].map(([key, count]) => ({ key, count }));
    return { groups };
  });
  const fetchPage = vi.fn(async (p: FetchPageParams) => ({ rows: matching(p, rows) }));
  return { fetchGroups, fetchPage };
}

const rowWith = (text: string) => {
  const row = screen.queryAllByRole('row').find((r) => r.textContent?.includes(text));
  if (!row) throw new Error(`no row with "${text}"`);
  return row;
};
const expand = (text: string) => fireEvent.click(within(rowWith(text)).getByRole('button', { name: 'Expand row' }));

function renderServer(api: ReturnType<typeof fakeApi>, extra: Partial<Parameters<typeof DataGrid<Person>>[0]> = {}) {
  return render(
    <DataGrid<Person>
      columns={columns}
      fetchPage={api.fetchPage}
      fetchGroups={api.fetchGroups}
      getRowId={(r) => r.id}
      height={500}
      showGroupPanel
      initialConfig={{ grouping: ['dept'] }}
      {...extra}
    />,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('server grouping: loading', () => {
  it('loads the top level with fetchGroups({ groupKeys: [] })', async () => {
    const api = fakeApi();
    renderServer(api);
    await waitFor(() => expect(rowWith('Sales').textContent).toContain('(3)'));
    expect(api.fetchGroups.mock.calls[0]![0]).toMatchObject({ grouping: ['dept'], groupKeys: [], pageParam: undefined });
    expect(api.fetchPage).not.toHaveBeenCalled();
  });

  it('opening a last-level group calls fetchPage with groupKeys [Sales]', async () => {
    const api = fakeApi();
    renderServer(api);
    await waitFor(() => rowWith('Sales'));
    expand('Sales');
    await waitFor(() => expect(screen.getByText('Ada')).toBeInTheDocument());
    expect(api.fetchPage.mock.calls[0]![0]).toMatchObject({ groupKeys: ['Sales'], grouping: ['dept'] });
    expect(screen.queryByText('Di')).not.toBeInTheDocument();
  });

  it('opening an upper-level group calls fetchGroups with its path', async () => {
    const api = fakeApi();
    renderServer(api, { initialConfig: { grouping: ['dept', 'team'] } });
    await waitFor(() => rowWith('Sales'));
    expand('Sales');
    await waitFor(() => expect(rowWith('Team: A').textContent).toContain('(2)'));
    expect(api.fetchGroups.mock.calls.at(-1)![0]).toMatchObject({ groupKeys: ['Sales'] });
    expect(api.fetchPage).not.toHaveBeenCalled();
  });

  it('groupDefaultExpanded={-1} never calls fetchPage', async () => {
    const api = fakeApi();
    renderServer(api, { initialConfig: { grouping: ['dept', 'team'] }, groupDefaultExpanded: -1 });
    await waitFor(() => expect(rowWith('Team: D')).toBeTruthy());
    expect(api.fetchPage).not.toHaveBeenCalled();
  });

  it('a filter change refetches and keeps open groups open', async () => {
    const api = fakeApi();
    let ref: import('../../src').DataGridRef<Person> | null = null;
    renderServer(api, { ref: (r) => void (ref = r) });
    await waitFor(() => rowWith('Sales'));
    expand('Sales');
    await waitFor(() => screen.getByText('Bob'));
    act(() => ref!.setConfig({ columnFilters: [{ id: 'name', value: 'a' }] }));
    await waitFor(() => expect(screen.queryByText('Bob')).not.toBeInTheDocument());
    // The filter highlights the match inside the cell, so look the row up by its text.
    await waitFor(() => rowWith('Ada'));
    expect(screen.queryByText('Bob')).not.toBeInTheDocument();
    expect(rowWith('Sales')).toHaveAttribute('aria-expanded', 'true');
  });

  it('only the latest response lands after rapid filter changes', async () => {
    const api = fakeApi();
    const slow: Array<() => void> = [];
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) => {
      const filter = p.columnFilters[0];
      const groups = filter ? [{ key: `only-${String(filter.value)}`, count: 1 }] : [{ key: 'Sales', count: 3 }];
      if (filter?.value === 'first') await new Promise<void>((r) => slow.push(r));
      return { groups };
    });
    let ref: import('../../src').DataGridRef<Person> | null = null;
    renderServer(api, { ref: (r) => void (ref = r) });
    await waitFor(() => rowWith('Sales'));
    act(() => ref!.setConfig({ columnFilters: [{ id: 'name', value: 'first' }] }));
    act(() => ref!.setConfig({ columnFilters: [{ id: 'name', value: 'second' }] }));
    await waitFor(() => rowWith('only-second'));
    await act(async () => slow.forEach((r) => r()));
    expect(screen.queryByText(/only-first/)).not.toBeInTheDocument();
    expect(rowWith('only-second')).toBeTruthy();
  });

  it('never more than 6 requests in flight', async () => {
    const api = fakeApi();
    let inFlight = 0;
    let peak = 0;
    const release: Array<() => void> = [];
    const depts = Array.from({ length: 10 }, (_, i) => `D${i}`);
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) => {
      if (p.groupKeys.length === 0) return { groups: depts.map((key) => ({ key, count: 1 })) };
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise<void>((r) => release.push(r));
      inFlight--;
      return { groups: [{ key: `T-${p.groupKeys[0]}`, count: 1 }] };
    });
    renderServer(api, { initialConfig: { grouping: ['dept', 'team'] }, groupDefaultExpanded: 1 });
    await waitFor(() => expect(release.length).toBe(6));
    expect(peak).toBe(6);
    while (release.length) await act(async () => release.shift()!());
    await waitFor(() => expect(api.fetchGroups).toHaveBeenCalledTimes(11));
    while (release.length) await act(async () => release.shift()!());
    expect(peak).toBe(6);
  });

  it('server data without fetchGroups groups the loaded rows and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const api = fakeApi();
    renderServer(api, { fetchGroups: undefined });
    await waitFor(() => expect(rowWith('Sales').textContent).toContain('(3)'));
    expect(api.fetchPage.mock.calls[0]![0]).toMatchObject({ groupKeys: [] });
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('server grouping: rows, states and totals', () => {
  /** Groups with server aggregates: salary sum and avg. */
  function aggApi() {
    const api = fakeApi();
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) => {
      const col = p.grouping[p.groupKeys.length] as keyof Person;
      const byKey = new Map<string, Person[]>();
      for (const r of matching(p)) byKey.set(String(r[col]), [...(byKey.get(String(r[col])) ?? []), r]);
      const groups: GroupResult[] = [...byKey].map(([key, rows]) => {
        const sum = rows.reduce((a, r) => a + r.salary, 0);
        return { key, count: rows.length, aggregates: { salary: sum, avg: sum / rows.length } };
      });
      return { groups };
    });
    return api;
  }
  const aggColumns: GridColumnDef<Person>[] = [
    ...columns,
    { id: 'avg', accessorFn: (r) => r.salary, header: 'Avg', meta: { aggregation: 'avg' } },
  ];

  it('group rows show server aggregates', async () => {
    renderServer(aggApi(), { columns: aggColumns });
    await waitFor(() => rowWith('Sales'));
    const cells = within(rowWith('Sales')).getAllByRole('gridcell').map((c) => c.textContent);
    expect(cells).toContain('60');
    expect(cells).toContain('20');
  });

  it('footer combines top-level aggregates (sum and weighted avg)', async () => {
    renderServer(aggApi(), { columns: aggColumns, showFooterTotals: true });
    await waitFor(() => rowWith('Sales'));
    const footer = rowWith('Total');
    const cells = within(footer).getAllByRole('gridcell').map((c) => c.textContent);
    expect(cells).toContain('210');
    expect(cells).toContain('35');
  });

  it('a failed group shows Retry, which refetches', async () => {
    const api = fakeApi();
    api.fetchPage.mockRejectedValueOnce(new Error('boom'));
    renderServer(api);
    await waitFor(() => rowWith('Sales'));
    expand('Sales');
    const errorRow = await waitFor(() => rowWith("Couldn't load this group."));
    fireEvent.click(within(errorRow).getByRole('button', { name: 'Retry' }));
    await waitFor(() => rowWith('Ada'));
    expect(api.fetchPage).toHaveBeenCalledTimes(2);
  });

  it('an empty top level shows the empty state', async () => {
    const api = fakeApi([]);
    renderServer(api);
    await waitFor(() => expect(screen.getByText('No rows to show')).toBeInTheDocument());
  });

  it('a failing top level shows the error state with Retry', async () => {
    const api = fakeApi();
    api.fetchGroups.mockRejectedValueOnce(new Error('down'));
    renderServer(api);
    await waitFor(() => expect(screen.getByText('Could not load data')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => rowWith('Sales'));
  });

  it('a group list with nextCursor loads the next page when its "more" row renders', async () => {
    const api = fakeApi();
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) =>
      p.pageParam === undefined
        ? { groups: [{ key: 'Sales', count: 3 }], nextCursor: 'p2' }
        : { groups: [{ key: 'Tech', count: 3 }], nextCursor: null },
    );
    renderServer(api);
    await waitFor(() => rowWith('Tech'));
    expect(api.fetchGroups.mock.calls[1]![0]).toMatchObject({ pageParam: 'p2', groupKeys: [] });
    expect(api.fetchGroups).toHaveBeenCalledTimes(2);
  });

  it("group checkbox selects that group's loaded rows", async () => {
    const api = fakeApi();
    const onSelectionChange = vi.fn();
    renderServer(api, { selectionMode: 'multiple', checkboxSelection: true, onSelectionChange });
    await waitFor(() => rowWith('Sales'));
    expect(within(rowWith('Sales')).getByRole('checkbox')).toBeDisabled();
    expand('Sales');
    await waitFor(() => rowWith('Ada'));
    fireEvent.click(within(rowWith('Sales')).getByRole('checkbox'));
    const rows = onSelectionChange.mock.calls.at(-1)![1] as Person[];
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('server grouping: keyboard', () => {
  it('→ on a focused server group row opens it and loads its rows', async () => {
    const api = fakeApi();
    renderServer(api);
    await waitFor(() => rowWith('Sales'));
    const grid = screen.getByRole('treegrid');
    const cell = within(rowWith('Sales')).getAllByRole('gridcell')[0]!;
    fireEvent.mouseDown(cell);
    fireEvent.mouseUp(cell);
    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    await waitFor(() => rowWith('Ada'));
    expect(rowWith('Sales')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(grid, { key: 'ArrowLeft' });
    expect(rowWith('Sales')).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('server grouping: blank groups', () => {
  it('a group whose value is null shows "(Blank)"', async () => {
    const api = fakeApi();
    api.fetchGroups.mockResolvedValue({ groups: [{ key: 'null', value: null, count: 2 }] });
    renderServer(api);
    await waitFor(() => expect(rowWith('(Blank)').textContent).toContain('(2)'));
  });
});

describe('server grouping: loads only what is on screen', () => {
  it('"Expand all" loads subgroups only for groups that render', async () => {
    const api = fakeApi();
    const depts = Array.from({ length: 200 }, (_, i) => `D${String(i).padStart(3, '0')}`);
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) =>
      p.groupKeys.length === 0
        ? { groups: depts.map((key) => ({ key, count: 1 })) }
        : { groups: [{ key: `T-${p.groupKeys[0]}`, count: 1 }] },
    );
    renderServer(api, { initialConfig: { grouping: ['dept', 'team'] } });
    await waitFor(() => rowWith('D000'));
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    await waitFor(() => rowWith('T-D000'));
    await new Promise((r) => setTimeout(r, 50));
    expect(api.fetchGroups.mock.calls.length).toBeLessThan(60);
    expect(api.fetchPage).not.toHaveBeenCalled();
  });
});
