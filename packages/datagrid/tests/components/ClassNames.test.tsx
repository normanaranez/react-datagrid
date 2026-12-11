import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { DataGrid, type GridColumnDef } from '../../src';

interface Item {
  id: string;
  name: string;
}
const columns: GridColumnDef<Item>[] = [{ accessorKey: 'name', header: 'Name' }];

test('classNames.menu styles the grid menus', async () => {
  render(<DataGrid<Item> columns={columns} data={[{ id: 'a', name: 'Ada' }]} getRowId={(r) => r.id} height={300} classNames={{ menu: 'my-menu' }} />);
  await userEvent.click(screen.getByRole('button', { name: 'Name column menu' }));
  const menu = await screen.findByRole('menu');
  expect(menu.closest('.my-menu')).not.toBeNull();
});

test('classNames.filterCell styles each floating filter cell (filterRow still works until 1.0)', () => {
  const { unmount } = render(
    <DataGrid<Item> columns={columns} data={[{ id: 'a', name: 'Ada' }]} getRowId={(r) => r.id} height={300} floatingFilters classNames={{ filterCell: 'my-filter' }} />,
  );
  expect(document.querySelector('.my-filter')).not.toBeNull();
  unmount();
  render(<DataGrid<Item> columns={columns} data={[{ id: 'a', name: 'Ada' }]} getRowId={(r) => r.id} height={300} floatingFilters classNames={{ filterRow: 'old-filter' }} />);
  expect(document.querySelector('.old-filter')).not.toBeNull();
});
