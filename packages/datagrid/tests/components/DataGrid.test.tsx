import { render, screen, within } from '@testing-library/react';
import { DataGrid } from '../../src';
import { flatColumns, groupedColumns, makePeople } from '../fixtures';

describe('DataGrid', () => {
  it('renders headers and rows from client data', () => {
    render(<DataGrid columns={flatColumns} data={makePeople(50)} getRowId={(r) => r.id} />);
    const grid = screen.getByRole('grid');
    expect(within(grid).getByRole('columnheader', { name: /First name/ })).toBeInTheDocument();
    expect(within(grid).getByText('First1')).toBeInTheDocument();
    expect(grid).toHaveAttribute('aria-colcount', '4');
  });

  it('renders grouped headers on two rows', () => {
    render(<DataGrid columns={groupedColumns} data={makePeople(5)} getRowId={(r) => r.id} />);
    expect(screen.getByRole('columnheader', { name: /^Name/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Details/ })).toBeInTheDocument();
    expect(screen.getAllByRole('row').filter((r) => r.getAttribute('aria-rowindex') === '1')).toHaveLength(1);
  });
});
