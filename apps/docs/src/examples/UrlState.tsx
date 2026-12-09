import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { DataGrid, type GridConfig } from '@normanaranez/react-datagrid';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(500);

function parse<T>(raw: string | null, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// Recipe: keep sorting and filters in the URL so a link reproduces the view.
// The grid validates whatever it is given, so a hand-edited URL can't break it.
export default function UrlState() {
  const [params, setParams] = useSearchParams();
  // Read the URL once, on mount.
  const [initialConfig] = useState<Partial<GridConfig>>(() => ({
    sorting: parse<GridConfig['sorting']>(params.get('sort'), []),
    columnFilters: parse<GridConfig['columnFilters']>(params.get('filters'), []),
  }));
  return (
    <DataGrid
      columns={personColumns}
      data={data}
      getRowId={(r) => r.id}
      height={400}
      initialConfig={initialConfig}
      onConfigChange={(config) =>
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.set('sort', JSON.stringify(config.sorting));
            next.set('filters', JSON.stringify(config.columnFilters));
            return next;
          },
          { replace: true, preventScrollReset: true },
        )
      }
    />
  );
}
