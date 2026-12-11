'use client';
import { useState } from 'react';
import { useDebouncedCallback } from '@tanstack/react-pacer';
import type { SidebarOptions, SidebarTab } from '../../types';
import { useGridUi } from '../GridContext';
import { SidebarTree } from './SidebarTree';
import { FiltersPanel } from './FiltersPanel';
import { ViewsPanel } from './ViewsPanel';
import { RowGroupsSection } from './RowGroupsSection';
import { inputClass } from '../../features/filter/filters/shared';

/** Tool panel with Columns, Filters and Views tabs. */
export function ColumnsSidebar({ options }: { options: SidebarOptions }) {
  const { props: uiProps, grid, classNames } = useGridUi();
  const t = grid.locale;
  const tabs: SidebarTab[] = options.tabs ?? ['columns', 'filters', 'views'];
  const [tab, setTab] = useState<SidebarTab>(options.defaultTab ?? tabs[0] ?? 'columns');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const debounced = useDebouncedCallback((v: string) => setSearch(v), { wait: 200 });
  const labels: Record<SidebarTab, string> = { columns: t.columns, filters: t.filters, views: t.views };

  return (
    <aside
      aria-label={t.columns}
      className={`flex w-80 shrink-0 flex-col border-dg-border bg-dg-bg ${options.position === 'left' ? 'border-e' : 'border-s'} ${classNames.sidebar ?? ''}`}
    >
      <div role="tablist" aria-label={t.columns} className="flex border-b border-dg-border">
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`dg-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`dg-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              const i = tabs.indexOf(tab);
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length] as SidebarTab;
                setTab(next);
                (e.currentTarget.parentElement?.querySelector(`#dg-tab-${next}`) as HTMLElement | null)?.focus();
              }
            }}
            className={`flex-1 px-3 py-2 ${tab === id ? 'border-b-2 border-dg-accent font-semibold text-dg-accent' : 'text-dg-muted'}`}
          >
            {labels[id]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`dg-panel-${tab}`} aria-labelledby={`dg-tab-${tab}`} className="min-h-0 flex-1 overflow-auto">
        {tab === 'columns' ? (
          <div className="flex flex-col gap-2 p-2">
            {grid.groupingEnabled && uiProps.showGroupPanel ? <RowGroupsSection /> : null}
            <div className="flex gap-1">
              <input
                type="search"
                className={inputClass}
                placeholder={t.searchColumns}
                aria-label={t.searchColumns}
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  debounced(e.target.value);
                }}
              />
              <button type="button" className="shrink-0 rounded-dg px-2 text-xs text-dg-accent hover:bg-dg-hover" onClick={() => grid.actions.resetColumns()}>
                {t.resetColumns}
              </button>
            </div>
            <SidebarTree search={search} />
          </div>
        ) : tab === 'filters' ? (
          <FiltersPanel />
        ) : (
          <ViewsPanel />
        )}
      </div>
    </aside>
  );
}
