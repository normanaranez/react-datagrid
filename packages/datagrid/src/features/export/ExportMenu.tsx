'use client';
import { useState } from 'react';
import type { ExportFormat, ExportScope } from '../../types';
import { useGridUi } from '../../components/GridContext';
import { Popover } from '../../components/Menu/Popover';

/** Export options: format and row scope, with a progress bar and cancel for server-wide exports. */
export function ExportMenu({ anchor, open, onClose }: { anchor: HTMLElement | null; open: boolean; onClose: () => void }) {
  const ui = useGridUi();
  const { grid } = ui;
  const t = grid.locale;
  const [format, setFormat] = useState<ExportFormat>('csv');
  const sel = grid.selection.state;
  const hasSelection = sel.mode === 'all' || sel.selectedIds.length > 0;
  const canAll = !grid.data.isServer || !!grid.options.fetchAllForExport;
  const [scope, setScope] = useState<ExportScope>(grid.data.isServer ? 'loaded' : 'all');
  const progress = ui.exportProgress;

  return (
    <Popover open={open} anchor={anchor} container={ui.portal} onClose={onClose} label={t.export} placement="bottom-end">
      <div className="flex w-64 flex-col gap-3 p-2">
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-xs text-dg-muted">{t.export}</legend>
          {(['csv', 'xlsx'] as const).map((f) => (
            <label key={f} className="flex items-center gap-2">
              <input type="radio" name="dg-export-format" checked={format === f} onChange={() => setFormat(f)} />
              {f === 'csv' ? t.exportCsv : t.exportExcel}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-xs text-dg-muted">{t.exportScope}</legend>
          {(
            [
              ['selected', t.exportScopeSelected, hasSelection],
              ['loaded', t.exportScopeLoaded, grid.data.isServer],
              ['all', t.exportScopeAll, canAll],
            ] as const
          )
            .filter(([, , show]) => show)
            .map(([s, label]) => (
              <label key={s} className="flex items-center gap-2">
                <input type="radio" name="dg-export-scope" checked={scope === s} onChange={() => setScope(s)} />
                {label}
              </label>
            ))}
        </fieldset>
        {progress ? (
          <div className="flex flex-col gap-1" role="status" aria-live="polite">
            <span className="text-xs">{t.exportProgress(progress.loaded, progress.total)}</span>
            <progress className="w-full accent-[var(--dg-accent)]" max={progress.total ?? undefined} value={progress.total ? progress.loaded : undefined} />
            <button type="button" className="self-end rounded-dg px-2 py-1 text-xs hover:bg-dg-hover" onClick={ui.cancelExport}>
              {t.cancel}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="rounded-dg bg-dg-accent px-3 py-1.5 text-dg-accent-text"
            onClick={() => {
              void ui.exportData({ format, scope }).then(onClose, onClose);
            }}
          >
            {t.export}
          </button>
        )}
      </div>
    </Popover>
  );
}
