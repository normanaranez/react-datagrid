import { useState } from 'react';
import { DataGrid, type GridConfig } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(300);

// Fully controlled: the config lives in your state, and every change comes
// through `onConfigChange` with a description of what changed.
export default function ControlledConfig() {
  const [config, setConfig] = useState<GridConfig | undefined>();
  const [last, setLast] = useState('');
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_280px]">
      <DataGrid
        columns={personColumns}
        data={data}
        getRowId={(r) => r.id}
        height={420}
        config={config}
        onConfigChange={(next, change) => {
          setConfig(next);
          setLast(change.type);
        }}
      />
      <div className="text-xs">
        <p className="mb-1 font-semibold">Last change: {last || '—'}</p>
        <pre className="h-[390px] overflow-auto rounded bg-zinc-100 p-2 dark:bg-zinc-900">{JSON.stringify(config, null, 2)}</pre>
      </div>
    </div>
  );
}
