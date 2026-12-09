import { useState } from 'react';
import { DataGrid } from '@normanaranez/react-datagrid';
import { personColumns } from './columns';
import { createFetchPeople, people, type Person } from './mockApi';

const slowFetch = createFetchPeople({ latency: 2500 });
const data = people(50);

type Mode = 'rows' | 'empty' | 'slow';

// Custom empty and loading states. "Slow" shows skeleton rows while the first page loads.
export default function EmptyLoading() {
  const [mode, setMode] = useState<Mode>('empty');
  const source: { data: Person[] } | { fetchPage: typeof slowFetch } =
    mode === 'slow' ? { fetchPage: slowFetch } : { data: mode === 'rows' ? data : [] };
  return (
    <div>
      <div className="mb-2 flex gap-2 text-sm" role="radiogroup" aria-label="Data">
        {(['rows', 'empty', 'slow'] as const).map((m) => (
          <label key={m} className="flex items-center gap-1">
            <input type="radio" name="empty-mode" checked={mode === m} onChange={() => setMode(m)} /> {m}
          </label>
        ))}
      </div>
      <DataGrid
        key={mode}
        columns={personColumns}
        {...source}
        getRowId={(r) => r.id}
        height={360}
        emptyState={<p>No people here yet. Invite your team to get started.</p>}
      />
    </div>
  );
}
