import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { DataGrid, useDataGrid, type DataGridInstance } from '../../src';
import type { DataGridRef, FetchGroupsParams, FetchPageParams, GridColumnDef, GroupResult } from '../../src';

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
    act(() => ref!.setConfig({ columnFilters: [{ id: 'name', value: { kind: 'text', op: 'contains', value: 'a' } }] }));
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
      const term = filter?.value.kind === 'text' ? filter.value.value : undefined;
      const groups = filter ? [{ key: `only-${String(term)}`, count: 1 }] : [{ key: 'Sales', count: 3 }];
      if (term === 'first') await new Promise<void>((r) => slow.push(r));
      return { groups };
    });
    let ref: import('../../src').DataGridRef<Person> | null = null;
    renderServer(api, { ref: (r) => void (ref = r) });
    await waitFor(() => rowWith('Sales'));
    act(() => ref!.setConfig({ columnFilters: [{ id: 'name', value: { kind: 'text', op: 'contains', value: 'first' } }] }));
    act(() => ref!.setConfig({ columnFilters: [{ id: 'name', value: { kind: 'text', op: 'contains', value: 'second' } }] }));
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

describe('server grouping: 0.6 fixes', () => {
  it('aria-rowcount counts the rows on screen, not the leaf rows inside the groups', async () => {
    renderServer(fakeApi());
    await waitFor(() => expect(rowWith('Tech').textContent).toContain('(3)'));
    const grid = screen.getByRole('treegrid');
    expect(Number(grid.getAttribute('aria-rowcount'))).toBe(within(grid).getAllByRole('row').length);
  });

  it('turning server grouping off aborts its requests and runs none of the queued ones', async () => {
    const api = fakeApi();
    const signals: AbortSignal[] = [];
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) => {
      signals.push(p.signal);
      return new Promise<never>(() => undefined);
    });
    renderServer(api);
    await waitFor(() => expect(signals).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Ungroup Department' }));
    await waitFor(() => expect(signals[0]!.aborted).toBe(true));
  });

  it('a fetchGroups result without `groups` shows the error state instead of crashing', async () => {
    const api = fakeApi();
    api.fetchGroups.mockResolvedValueOnce({} as never);
    renderServer(api);
    await waitFor(() => expect(screen.getByText('Could not load data')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => rowWith('Sales'));
  });

  it('an empty first top-level page with a nextCursor loads the next page', async () => {
    const api = fakeApi();
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) =>
      p.pageParam === undefined ? { groups: [], nextCursor: 'p2' } : { groups: [{ key: 'Tech', count: 3 }], nextCursor: null },
    );
    renderServer(api);
    await waitFor(() => rowWith('Tech'));
    expect(screen.queryByText('No rows to show')).not.toBeInTheDocument();
  });

  it('a group list loads its next page once its "more" row is within loadMoreThreshold rows, before it renders', async () => {
    const api = fakeApi();
    const many = Array.from({ length: 30 }, (_, i) => ({ key: `G${String(i).padStart(2, '0')}`, count: 1 }));
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) =>
      p.pageParam === undefined ? { groups: many, nextCursor: 'p2' } : { groups: [{ key: 'Last', count: 1 }], nextCursor: null },
    );
    renderServer(api, { loadMoreThreshold: 10 });
    await waitFor(() => rowWith('G00'));
    expect(screen.queryAllByRole('row').some((r) => r.getAttribute('data-row-id')?.startsWith('more:'))).toBe(false);
    await waitFor(() => expect(api.fetchGroups).toHaveBeenCalledTimes(2));
    expect(api.fetchGroups.mock.calls[1]![0]).toMatchObject({ pageParam: 'p2', groupKeys: [] });
  });

  it('export lists loaded rows in group order, not the order they loaded in', async () => {
    const blobs: Blob[] = [];
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (b: Blob) => (blobs.push(b), 'blob:test') });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => undefined });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const ref = createRef<DataGridRef<Person>>();
    renderServer(fakeApi(), { ref });
    await waitFor(() => rowWith('Tech'));
    expand('Tech');
    await waitFor(() => rowWith('Flo'));
    expand('Sales');
    await waitFor(() => rowWith('Cy'));
    await act(() => ref.current!.exportData({ format: 'csv' }));
    const lines = new TextDecoder().decode(new Uint8Array(await blobs.at(-1)!.arrayBuffer()).slice(3)).split('\r\n');
    const name = lines[0]!.split(',').indexOf('Name');
    expect(lines.slice(1).map((l) => l.split(',')[name])).toEqual(['Ada', 'Bob', 'Cy', 'Di', 'Ed', 'Flo']);
  });

  it('selecting a collapsed server group skips its loaded rows that are not selectable', async () => {
    const onSelectionChange = vi.fn();
    renderServer(fakeApi(), { selectionMode: 'multiple', checkboxSelection: true, onSelectionChange, isRowSelectable: (r) => r.id !== 'b' });
    await waitFor(() => rowWith('Sales'));
    expand('Sales');
    await waitFor(() => rowWith('Ada'));
    fireEvent.click(within(rowWith('Sales')).getByRole('button', { name: 'Collapse row' }));
    await waitFor(() => expect(screen.queryAllByRole('row').some((r) => r.textContent?.includes('Ada'))).toBe(false));
    fireEvent.click(within(rowWith('Sales')).getByRole('checkbox'));
    const rows = onSelectionChange.mock.calls.at(-1)![1] as Person[];
    expect(rows.map((r) => r.id)).toEqual(['a', 'c']);
  });

  it('after "Expand all", a last-level group reports itself closed, because its rows stay unloaded', async () => {
    const api = fakeApi();
    renderServer(api, { initialConfig: { grouping: ['dept', 'team'] } });
    await waitFor(() => rowWith('Sales'));
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    // Team A is the only group with two people in Sales.
    const team = await waitFor(() => rowWith('(2)'));
    expect(rowWith('Sales').getAttribute('aria-expanded')).toBe('true');
    expect(team.getAttribute('aria-expanded')).toBe('false');
    expect(within(team).getByRole('button', { name: 'Expand row' })).toBeInTheDocument();
    expect(api.fetchPage).not.toHaveBeenCalled();
  });

  it('after "Expand all", one click opens a last-level group and loads its rows; the others stay open', async () => {
    const api = fakeApi();
    renderServer(api, { initialConfig: { grouping: ['dept', 'team'] } });
    await waitFor(() => rowWith('Sales'));
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    const team = await waitFor(() => rowWith('(2)'));
    fireEvent.click(within(team).getByRole('button', { name: 'Expand row' }));
    await waitFor(() => rowWith('Ada'));
    expect(rowWith('Sales').getAttribute('aria-expanded')).toBe('true');
    expect(rowWith('Tech').getAttribute('aria-expanded')).toBe('true');
  });

  it('undo of an edit inside a group that has since been collapsed undoes that edit, not an older one', async () => {
    const onCellEdit = vi.fn();
    const ref = createRef<DataGridRef<Person>>();
    const editable = columns.map((c) => ('accessorKey' in c && c.accessorKey === 'name' ? { ...c, meta: { editable: true } } : c));
    renderServer(fakeApi(), { ref, columns: editable, onCellEdit });
    await waitFor(() => rowWith('Sales'));
    expand('Tech');
    await waitFor(() => rowWith('Di'));
    act(() => ref.current!.startEditing('d', 'name'));
    const di = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(di, { target: { value: 'Di 2' } });
    fireEvent.keyDown(di, { key: 'Enter' });
    expand('Sales');
    await waitFor(() => rowWith('Ada'));
    act(() => ref.current!.startEditing('a', 'name'));
    const ada = await screen.findByRole('textbox', { name: 'Edit Name' });
    fireEvent.change(ada, { target: { value: 'Ada 2' } });
    fireEvent.keyDown(ada, { key: 'Enter' });
    await waitFor(() => expect(onCellEdit).toHaveBeenCalledTimes(2));
    fireEvent.click(within(rowWith('Sales')).getByRole('button', { name: 'Collapse row' }));
    await waitFor(() => expect(screen.queryAllByRole('row').some((r) => r.textContent?.includes('Ada 2'))).toBe(false));
    act(() => ref.current!.undo());
    await waitFor(() => expect(onCellEdit).toHaveBeenCalledTimes(3));
    expect(onCellEdit).toHaveBeenLastCalledWith(expect.objectContaining({ rowId: 'a', newValue: 'Ada', source: 'undo' }));
  });

  it('an empty page whose nextCursor does not move shows the error state instead of asking forever', async () => {
    const api = fakeApi();
    api.fetchGroups.mockImplementation(async () => ({ groups: [], nextCursor: 'same' }));
    renderServer(api);
    await waitFor(() => expect(screen.getByText('Could not load data')).toBeInTheDocument());
    await new Promise((r) => setTimeout(r, 50));
    expect(api.fetchGroups).toHaveBeenCalledTimes(2);
    expect(screen.getByText('The server returned the same page again.')).toBeInTheDocument();
  });

  it('a stuck cursor that is an object rebuilt on every response is caught too', async () => {
    const api = fakeApi();
    api.fetchGroups.mockImplementation(async () => {
      if (api.fetchGroups.mock.calls.length > 20) throw new Error('runaway');
      return { groups: [], nextCursor: { page: 1 } };
    });
    renderServer(api);
    await waitFor(() => expect(screen.getByText('The server returned the same page again.')).toBeInTheDocument());
    expect(api.fetchGroups).toHaveBeenCalledTimes(2);
  });

  it('the stuck-cursor message comes from the locale', async () => {
    const api = fakeApi();
    api.fetchGroups.mockImplementation(async () => ({ groups: [], nextCursor: 'same' }));
    renderServer(api, { locale: { serverCursorStuck: 'Même page renvoyée.' } });
    await waitFor(() => expect(screen.getByText('Même page renvoyée.')).toBeInTheDocument());
    expect(screen.queryByText(/cursor did not change/)).toBeNull();
  });

  it('under "Expand all", opening a last-level group keeps later-loading groups opening by themselves', async () => {
    const api = fakeApi();
    const base = api.fetchGroups.getMockImplementation()!;
    let releasePage2: () => void = () => undefined;
    const page2 = new Promise<void>((r) => (releasePage2 = r));
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) => {
      if (p.groupKeys.length) return base(p);
      if (p.pageParam === undefined) return { groups: [{ key: 'Sales', count: 3 }], nextCursor: 'p2' };
      await page2;
      return { groups: [{ key: 'Tech', count: 3 }], nextCursor: null };
    });
    renderServer(api, { initialConfig: { grouping: ['dept', 'team'] } });
    await waitFor(() => rowWith('Sales'));
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    const team = await waitFor(() => rowWith('(2)'));
    fireEvent.click(within(team).getByRole('button', { name: 'Expand row' }));
    await waitFor(() => rowWith('Ada'));
    await act(async () => releasePage2());
    await waitFor(() => expect(rowWith('Tech').getAttribute('aria-expanded')).toBe('true'));
    await waitFor(() => rowWith('(1)'));
  });

  it('a nested level whose empty first page has a stuck cursor pages once, then shows the group error', async () => {
    const api = fakeApi();
    const base = api.fetchGroups.getMockImplementation()!;
    api.fetchGroups.mockImplementation(async (p: FetchGroupsParams) => (p.groupKeys.length ? { groups: [], nextCursor: 'x' } : base(p)));
    renderServer(api, { initialConfig: { grouping: ['dept', 'team'] } });
    await waitFor(() => rowWith('Sales'));
    expand('Sales');
    await waitFor(() => expect(screen.getByText("Couldn't load this group.")).toBeInTheDocument());
    await new Promise((r) => setTimeout(r, 50));
    expect(api.fetchGroups.mock.calls.filter(([p]) => p.groupKeys.length).length).toBe(2);
  });
});

describe('server grouping: headless', () => {
  function renderHeadless(api: ReturnType<typeof fakeApi>) {
    const current: { grid: DataGridInstance<Person> | null } = { grid: null };
    function Probe() {
      const grid = useDataGrid<Person>({
        columns,
        fetchPage: api.fetchPage,
        fetchGroups: api.fetchGroups,
        getRowId: (r) => r.id,
        initialConfig: { grouping: ['dept', 'team'] },
      });
      current.grid = grid;
      // Rendering group status rows is what loads them; headless code does it by reading the rows.
      return <div>{grid.rows.map((r) => <span key={r.id}>{r.id}</span>)}</div>;
    }
    render(<Probe />);
    return () => current.grid!;
  }
  // Headless code loads a group by asking for its placeholder row, as the styled grid does when one renders.
  const loadPlaceholders = (grid: DataGridInstance<Person>) =>
    act(() => {
      for (const r of grid.rows) {
        const n = r.original as unknown as { __dgServer?: string };
        if (n.__dgServer === 'more') grid.serverGroups!.loadMore(n as never);
      }
    });
  const rowOf = (grid: DataGridInstance<Person>, path: string[]) =>
    grid.rows.find((r) => JSON.stringify((r.original as { path?: string[] }).path) === JSON.stringify(path) && grid.isGroupRow(r))!;

  it('after "Expand all", row.toggleExpanded() opens a last-level group and closes an open one', async () => {
    const api = fakeApi();
    const grid = renderHeadless(api);
    await waitFor(() => expect(rowOf(grid(), ['Sales'])).toBeDefined());
    act(() => grid().table.toggleAllRowsExpanded(true));
    loadPlaceholders(grid());
    await waitFor(() => expect(rowOf(grid(), ['Sales', 'A'])).toBeDefined());
    expect(rowOf(grid(), ['Sales', 'A']).getIsExpanded()).toBe(false);

    act(() => rowOf(grid(), ['Sales', 'A']).toggleExpanded());
    expect(rowOf(grid(), ['Sales', 'A']).getIsExpanded()).toBe(true);
    expect(rowOf(grid(), ['Tech']).getIsExpanded()).toBe(true);

    act(() => rowOf(grid(), ['Tech']).toggleExpanded());
    expect(rowOf(grid(), ['Tech']).getIsExpanded()).toBe(false);
    expect(rowOf(grid(), ['Sales']).getIsExpanded()).toBe(true);

    act(() => rowOf(grid(), ['Tech']).getToggleExpandedHandler()());
    expect(rowOf(grid(), ['Tech']).getIsExpanded()).toBe(true);
  });

  it('row.toggleExpanded() on a "load more" placeholder row leaves the expanded state alone', async () => {
    const api = fakeApi();
    const grid = renderHeadless(api);
    await waitFor(() => expect(rowOf(grid(), ['Sales'])).toBeDefined());
    act(() => grid().table.toggleAllRowsExpanded(true));
    const more = grid().rows.find((r) => (r.original as unknown as { __dgServer?: string }).__dgServer === 'more')!;
    expect(more).toBeDefined();
    const before = grid().table.atoms.expanded!.get();
    act(() => more.toggleExpanded());
    expect(grid().table.atoms.expanded!.get()).toEqual(before);
  });
});
