import { DataGrid } from '@normanaranez/react-datagrid';
import { groupedPersonColumns } from './columns';
import { people } from './mockApi';

const data = people(200);

// Numbers align right by default. Header and cell alignment are independent:
// here "Email" cells are centred but its header stays left.
export default function Alignment() {
  return (
    <DataGrid
      columns={groupedPersonColumns}
      data={data}
      getRowId={(r) => r.id}
      height={400}
      initialConfig={{ alignment: { email: { align: 'center' }, work: { headerAlign: 'left' } } }}
    />
  );
}
