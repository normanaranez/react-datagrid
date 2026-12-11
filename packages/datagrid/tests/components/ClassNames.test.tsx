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
