// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { DataGrid, localStorageAdapter, themes, type FetchPageResult } from '../../src';
import { flatColumns, groupedColumns, makePeople, type Person } from '../fixtures';

// Server rendering must not touch window/document/localStorage, and must
// produce the grid's skeleton so hydration has something to match.
describe('server rendering', () => {
  it('has no DOM globals in this environment', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders a client-data grid', () => {
    const html = renderToString(<DataGrid columns={flatColumns} data={makePeople(50)} getRowId={(r) => r.id} height={400} />);
    expect(html).toContain('role="grid"');
    expect(html).toContain('First name');
  });

  it('renders grouped columns, selection, theme and RTL', () => {
    const html = renderToString(
      <DataGrid
        columns={groupedColumns}
        data={makePeople(10)}
        getRowId={(r) => r.id}
        selectionMode="multiple"
        checkboxSelection
        theme={themes.material}
        colorMode="dark"
        dir="rtl"
        floatingFilters
      />,
    );
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('data-dg-mode="dark"');
  });

  it('renders a server-data grid without fetching', () => {
    const fetchPage = vi.fn(async (): Promise<FetchPageResult<Person>> => ({ rows: [], nextCursor: null }));
    const html = renderToString(<DataGrid columns={flatColumns} fetchPage={fetchPage} getRowId={(r) => r.id} />);
    expect(html).toContain('role="grid"');
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('does not touch storage while rendering on the server', () => {
    const html = renderToString(
      <DataGrid columns={flatColumns} data={makePeople(5)} getRowId={(r) => r.id} storage={localStorageAdapter('ssr')} storageKey="ssr" />,
    );
    expect(html).toContain('role="grid"');
  });
});
