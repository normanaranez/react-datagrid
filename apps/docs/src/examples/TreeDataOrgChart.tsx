import { DataGrid, type GridColumnDef } from '@normanaranez/react-datagrid';

interface Employee {
  id: string;
  managerId: string | null;
  name: string;
  title: string;
  salary: number;
}

const employees: Employee[] = [
  { id: '1', managerId: null, name: 'Ava Chen', title: 'CEO', salary: 320_000 },
  { id: '2', managerId: '1', name: 'Ben Ortiz', title: 'CTO', salary: 260_000 },
  { id: '3', managerId: '1', name: 'Chloe Park', title: 'CFO', salary: 250_000 },
  { id: '4', managerId: '2', name: 'Dev Patel', title: 'Engineering Manager', salary: 190_000 },
  { id: '5', managerId: '4', name: 'Emma Rossi', title: 'Senior Engineer', salary: 170_000 },
  { id: '6', managerId: '4', name: 'Femi Adeyemi', title: 'Engineer', salary: 140_000 },
  { id: '7', managerId: '2', name: 'Grace Kim', title: 'Design Lead', salary: 165_000 },
  { id: '8', managerId: '3', name: 'Hugo Martin', title: 'Accountant', salary: 110_000 },
  { id: '9', managerId: '3', name: 'Ines Silva', title: 'Analyst', salary: 105_000 },
];

const columns: GridColumnDef<Employee>[] = [
  { accessorKey: 'title', header: 'Title', size: 200 },
  {
    accessorKey: 'salary',
    header: 'Salary',
    size: 140,
    meta: { align: 'right', filterType: 'number' },
    cell: ({ getValue }) => `$${(getValue() as number).toLocaleString()}`,
  },
];

// Flat rows that point at their parent: `getParentId` builds the tree.
export default function TreeDataOrgChart() {
  return (
    <DataGrid
      columns={columns}
      data={employees}
      getRowId={(r) => r.id}
      treeData={{ getParentId: (r) => r.managerId, getLabel: (r) => r.name, defaultExpanded: -1, column: { header: 'Employee' } }}
      height={380}
      aria-label="Org chart"
    />
  );
}
