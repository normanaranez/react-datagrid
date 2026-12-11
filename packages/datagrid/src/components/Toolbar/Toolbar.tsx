'use client';
import { useRef, useState } from 'react';
import type { Density } from '../../types';
import { useGridUi } from '../GridContext';
import type { EditingInternal } from '../../features/editing/useCellEditing';
import { GlobalSearch } from '../../features/filter/GlobalSearch';
import { ExportMenu } from '../../features/export/ExportMenu';
import { Popover } from '../Menu/Popover';
import { ViewsPanel } from '../Sidebar/ViewsPanel';
import { IconColumns, IconDownload, IconKeyboard, IconRedo, IconUndo, IconViews } from '../Icons';

const iconBtn =
  'inline-flex h-8 items-center gap-1.5 rounded-dg px-2 text-dg-text hover:bg-dg-hover disabled:opacity-40 aria-pressed:bg-dg-hover aria-expanded:bg-dg-hover';

/** Search, views, undo/redo, density, export, shortcuts and the sidebar toggle. */
export function Toolbar({ sidebarEnabled, viewsEnabled }: { sidebarEnabled: boolean; viewsEnabled: boolean }) {
  const ui = useGridUi();
  const { grid, formatHotkey } = ui;
  // Undo and redo cover edits and layout changes on one timeline.
  const editing = grid.editing as EditingInternal<Record<string, unknown>>;
  const t = grid.locale;
  const exportRef = useRef<HTMLButtonElement>(null);
  const viewsRef = useRef<HTMLButtonElement>(null);
  const [viewsOpen, setViewsOpen] = useState(false);
  const title = (label: string, action: string) => {
    const k = formatHotkey(action);
    return k ? `${label} (${k})` : label;
  };
  const active = grid.views.activeView;

  return (
    <div role="toolbar" aria-label={t.grid} className={`flex flex-wrap items-center gap-1 border-b border-dg-border p-2 ${ui.classNames.toolbar ?? ''}`}>
      <GlobalSearch />
      <div className="flex-1" />
      {viewsEnabled ? (
        <>
          <button
            ref={viewsRef}
            type="button"
            className={iconBtn}
            aria-haspopup="dialog"
            aria-expanded={viewsOpen}
            onClick={() => setViewsOpen((o) => !o)}
          >
            <IconViews />
            <span className="max-w-40 truncate">{active?.name ?? t.views}</span>
            {active && grid.views.modified ? <span className="size-2 rounded-full bg-dg-accent" aria-label={t.viewModified} /> : null}
          </button>
          <Popover open={viewsOpen} anchor={viewsRef.current} container={ui.portal} onClose={() => setViewsOpen(false)} label={t.views} placement="bottom-end">
            <div className="w-80">
              <ViewsPanel onApplied={() => setViewsOpen(false)} />
            </div>
          </Popover>
        </>
      ) : null}
      <button type="button" className={iconBtn} aria-label={t.undo} title={title(t.undo, 'undo')} disabled={!editing.canUndo} onClick={editing.undo}>
        <IconUndo />
      </button>
      <button type="button" className={iconBtn} aria-label={t.redo} title={title(t.redo, 'redo')} disabled={!editing.canRedo} onClick={editing.redo}>
        <IconRedo />
      </button>
      <select
        aria-label={t.density}
        className="h-8 rounded-dg border border-dg-input-border bg-dg-input px-2"
        value={grid.config.density ?? 'standard'}
        onChange={(e) => grid.actions.setDensity(e.target.value as Density)}
      >
        <option value="compact">{t.densityCompact}</option>
        <option value="standard">{t.densityStandard}</option>
        <option value="comfortable">{t.densityComfortable}</option>
      </select>
      <button
        ref={exportRef}
        type="button"
        className={iconBtn}
        aria-haspopup="dialog"
        aria-expanded={ui.exportMenuOpen}
        title={title(t.export, 'export')}
        onClick={() => ui.setExportMenuOpen(!ui.exportMenuOpen)}
      >
        <IconDownload />
        <span>{t.export}</span>
      </button>
      <ExportMenu anchor={exportRef.current} open={ui.exportMenuOpen} onClose={() => ui.setExportMenuOpen(false)} />
      <button type="button" className={iconBtn} aria-label={t.shortcuts} title={title(t.shortcuts, 'help')} onClick={ui.openShortcuts}>
        <IconKeyboard />
      </button>
      {sidebarEnabled ? (
        <button
          type="button"
          className={iconBtn}
          aria-label={t.toggleSidebar}
          title={title(t.toggleSidebar, 'toggleSidebar')}
          aria-pressed={!!grid.config.sidebarOpen}
          onClick={() => grid.actions.toggleSidebar()}
        >
          <IconColumns />
        </button>
      ) : null}
    </div>
  );
}
