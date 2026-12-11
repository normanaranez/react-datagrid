import { useEffect, useState } from 'react';
import { DataGrid, type GridColumnDef } from '@normanaranez/react-gridwise';
import { currency, fetchOrders, people, type Order, type Person } from './mockApi';

const usd = currency();
const customers = people(300);

const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'First name' },
  { accessorKey: 'lastName', header: 'Last name' },
  { accessorKey: 'department', header: 'Department' },
  { accessorKey: 'city', header: 'City' },
  { accessorKey: 'status', header: 'Status', size: 120 },
];

const orderColumns: GridColumnDef<Order>[] = [
  { accessorKey: 'date', header: 'Date', meta: { dataType: 'date' } },
  { accessorKey: 'product', header: 'Product', size: 180 },
  { accessorKey: 'quantity', header: 'Qty', size: 80, meta: { dataType: 'number' } },
  { accessorKey: 'total', header: 'Total', meta: { dataType: 'number', valueFormatter: (v) => usd.format(Number(v)) } },
];

/** Loads its own data when it mounts: panels only render while their row is on screen. */
function CustomerDetail({ person }: { person: Person }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  useEffect(() => {
    let live = true;
    void fetchOrders(person.id).then((o) => live && setOrders(o));
    return () => {
      live = false;
    };
  }, [person.id]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 16 }}>
      <dl style={{ margin: 0, fontSize: 13, display: 'grid', gap: 4 }}>
        <dt style={{ fontWeight: 600 }}>Email</dt>
        <dd style={{ margin: 0 }}>{person.email}</dd>
        <dt style={{ fontWeight: 600 }}>Title</dt>
        <dd style={{ margin: 0 }}>{person.title}</dd>
        <dt style={{ fontWeight: 600 }}>Joined</dt>
        <dd style={{ margin: 0 }}>{person.joined}</dd>
      </dl>
      {orders === null ? (
        <p style={{ margin: 0, fontSize: 13 }}>Loading orders…</p>
      ) : orders.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13 }}>No orders yet.</p>
      ) : (
        <DataGrid
          aria-label={`Orders of ${person.firstName} ${person.lastName}`}
          columns={orderColumns}
          data={orders}
          getRowId={(o) => o.id}
          height={Math.min(220, 40 + orders.length * 36)}
        />
      )}
    </div>
  );
}

// Click the arrow, or press Alt+Enter on any cell, to open a row. Tab moves into the open
// panel, and Escape brings you back to the row. The panel can hold anything, here a nested grid.
export default function MasterDetail() {
  return (
    <DataGrid
      columns={columns}
      data={customers}
      getRowId={(r) => r.id}
      height={480}
      renderDetail={(row) => <CustomerDetail person={row.original} />}
    />
  );
}
