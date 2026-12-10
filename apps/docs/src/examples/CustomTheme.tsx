import { DataGrid, themes, type ThemeOverrides } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(300);

// Start from a preset and override a few tokens. Tokens are plain CSS values,
// so they can point at your own CSS variables.
const brand: ThemeOverrides = {
  base: themes.default,
  name: 'brand',
  light: { accent: '#7c3aed', headerBg: '#f5f3ff', rowSelected: '#ede9fe', rangeBg: 'rgb(124 58 237 / 0.12)', radius: '12px' },
  dark: { accent: '#a78bfa', headerBg: '#1e1b2e' },
  density: { standard: { rowHeight: 40 } },
};

export default function CustomTheme() {
  return <DataGrid columns={personColumns} data={data} getRowId={(r) => r.id} height={420} theme={brand} selectionMode="multiple" checkboxSelection />;
}
