import { useState } from 'react';
import { DataGrid, themes, type ColorMode, type Density, type ThemeName } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(300);
const select = 'rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900';

// Six presets, light and dark modes, and three densities. Every preset is a
// set of tokens (CSS variables), so you can start from one and override a few.
export default function Theming() {
  const [name, setName] = useState<ThemeName>('material');
  const [mode, setMode] = useState<ColorMode>('light');
  const [density, setDensity] = useState<Density>('standard');
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2">
        <select aria-label="Theme" className={select} value={name} onChange={(e) => setName(e.target.value as ThemeName)}>
          {Object.keys(themes).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Mode" className={select} value={mode} onChange={(e) => setMode(e.target.value as ColorMode)}>
          <option>light</option>
          <option>dark</option>
        </select>
        <select aria-label="Density" className={select} value={density} onChange={(e) => setDensity(e.target.value as Density)}>
          <option>compact</option>
          <option>standard</option>
          <option>comfortable</option>
        </select>
      </div>
      <DataGrid
        key={density}
        columns={personColumns}
        data={data}
        getRowId={(r) => r.id}
        height={400}
        theme={themes[name]}
        colorMode={mode}
        initialConfig={{ density }}
        checkboxSelection
        selectionMode="multiple"
      />
    </div>
  );
}
