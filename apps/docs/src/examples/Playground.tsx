import { useMemo, useState } from 'react';
import { DataGrid, themes, type ThemeName } from '@normanaranez/react-gridwise';
import { groupedPersonColumns, personColumns } from './columns';
import { fetchPeople, people } from './mockApi';
import { CodeBlock } from '../components/CodeBlock';

const smallData = people(1000);

interface Options {
  grouped: boolean;
  infinite: boolean;
  selection: 'none' | 'single' | 'multiple';
  checkboxSelection: boolean;
  enableCellSelection: boolean;
  floatingFilters: boolean;
  showToolbar: boolean;
  sidebar: boolean;
  theme: ThemeName;
  dir: 'ltr' | 'rtl';
}

type BooleanOption = { [K in keyof Options]: Options[K] extends boolean ? K : never }[keyof Options];

const initial: Options = {
  grouped: true,
  infinite: false,
  selection: 'multiple',
  checkboxSelection: true,
  enableCellSelection: true,
  floatingFilters: false,
  showToolbar: true,
  sidebar: true,
  theme: 'default',
  dir: 'ltr',
};

function toCode(o: Options): string {
  const props = [
    `columns={${o.grouped ? 'groupedColumns' : 'columns'}}`,
    o.infinite ? 'fetchPage={fetchPeople}' : 'data={rows}',
    'getRowId={(row) => row.id}',
    o.selection !== 'none' && `selectionMode="${o.selection}"`,
    o.checkboxSelection && 'checkboxSelection',
    o.enableCellSelection && 'enableCellSelection',
    o.floatingFilters && 'floatingFilters',
    !o.showToolbar && 'showToolbar={false}',
    !o.sidebar && 'sidebar={{ enabled: false }}',
    o.theme !== 'default' && `theme={themes.${o.theme}}`,
    o.dir === 'rtl' && 'dir="rtl"',
  ].filter(Boolean);
  return `<DataGrid\n${props.map((p) => `  ${String(p)}`).join('\n')}\n/>`;
}

// Toggle props and copy the generated code.
export default function Playground() {
  const [o, setO] = useState<Options>(initial);
  const set = <K extends keyof Options>(key: K, value: Options[K]) => setO((prev) => ({ ...prev, [key]: value }));
  const code = useMemo(() => toCode(o), [o]);
  const toggles: [BooleanOption, string][] = [
    ['grouped', 'Grouped columns'],
    ['infinite', 'Infinite (server)'],
    ['checkboxSelection', 'Checkboxes'],
    ['enableCellSelection', 'Cell ranges'],
    ['floatingFilters', 'Floating filters'],
    ['showToolbar', 'Toolbar'],
    ['sidebar', 'Sidebar'],
  ];
  return (
    <div className="grid gap-4">
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <legend className="sr-only">Options</legend>
        {toggles.map(([key, label]) => (
          <label key={key} className="flex items-center gap-1.5">
            <input type="checkbox" checked={o[key]} onChange={(e) => set(key, e.target.checked)} />
            {label}
          </label>
        ))}
        <label className="flex items-center gap-1.5">
          Selection
          <select className="rounded border px-1 dark:bg-zinc-900" value={o.selection} onChange={(e) => set('selection', e.target.value as Options['selection'])}>
            <option>none</option>
            <option>single</option>
            <option>multiple</option>
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          Theme
          <select className="rounded border px-1 dark:bg-zinc-900" value={o.theme} onChange={(e) => set('theme', e.target.value as ThemeName)}>
            {Object.keys(themes).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={o.dir === 'rtl'} onChange={(e) => set('dir', e.target.checked ? 'rtl' : 'ltr')} />
          RTL
        </label>
      </fieldset>
      <DataGrid
        key={`${o.infinite}-${o.grouped}-${o.checkboxSelection}`}
        columns={o.grouped ? groupedPersonColumns : personColumns}
        {...(o.infinite ? { fetchPage: fetchPeople } : { data: smallData })}
        getRowId={(r) => r.id}
        height={440}
        selectionMode={o.selection}
        checkboxSelection={o.checkboxSelection}
        enableCellSelection={o.enableCellSelection}
        floatingFilters={o.floatingFilters}
        showToolbar={o.showToolbar}
        sidebar={{ enabled: o.sidebar }}
        theme={themes[o.theme]}
        dir={o.dir}
      />
      <CodeBlock code={code} lang="tsx" />
    </div>
  );
}
