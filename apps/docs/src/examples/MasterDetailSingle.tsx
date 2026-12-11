import { useState } from 'react';
import { DataGrid, type GridColumnDef } from '@normanaranez/react-gridwise';
import { currency, ordersFor, people, type Person } from './mockApi';

const usd = currency();
const rows = people(100).map((p) => ({ ...p, orderCount: ordersFor(p.id).length }));
type Row = Person & { orderCount: number };

const columns: GridColumnDef<Row>[] = [
  { accessorKey: 'firstName', header: 'First name' },
  { accessorKey: 'lastName', header: 'Last name' },
  { accessorKey: 'orderCount', header: 'Orders', size: 100, meta: { dataType: 'number' } },
];

// One panel at a time, only for people with orders, at a fixed height that scrolls inside.
export default function MasterDetailSingle() {
  const [last, setLast] = useState('');
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <DataGrid
        columns={columns}
        data={rows}
        getRowId={(r) => r.id}
        height={400}
        detailExpandMode="single"
        detailHeight={140}
        hasDetail={(r) => r.orderCount > 0}
        onDetailExpandedChange={(r, open) => setLast(`${open ? 'Opened' : 'Closed'} ${r.firstName} ${r.lastName}`)}
        renderDetail={(row) => (
          <ul style={{ margin: 0, paddingInlineStart: 18, fontSize: 13 }}>
            {ordersFor(row.original.id).map((o) => (
              <li key={o.id}>
                {o.date}: {o.quantity} × {o.product} ({usd.format(o.total)})
              </li>
            ))}
          </ul>
        )}
      />
      <p style={{ margin: 0, fontSize: 13 }} aria-live="polite">
        {last || 'Rows without orders have no arrow.'}
      </p>
    </div>
  );
}
