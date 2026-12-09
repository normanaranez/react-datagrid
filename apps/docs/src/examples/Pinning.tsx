import { DataGrid } from '@normanaranez/react-datagrid';
import { groupedPersonColumns } from './columns';
import { people } from './mockApi';

const data = people(500);

// Pinned columns stay put while the middle scrolls sideways. Pinning a child
// pins its whole group. Use the header menu or Ctrl/Cmd+Shift+P to cycle.
export default function Pinning() {
  return (
    <div style={{ maxWidth: 760 }}>
      <DataGrid
        columns={groupedPersonColumns}
        data={data}
        getRowId={(r) => r.id}
        height={420}
        initialConfig={{ columnPinning: { left: ['firstName', 'lastName'], right: ['joined'] } }}
      />
    </div>
  );
}
