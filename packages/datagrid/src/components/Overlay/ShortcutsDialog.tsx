'use client';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useFormatForDisplay } from '@tanstack/react-hotkeys';
import { useGridUi } from '../GridContext';
import { resolveHotkeys } from '../../features/hotkeys/useGridHotkeys';
import { IconClose } from '../Icons';
import type { EditingInternal } from '../../features/editing/useCellEditing';
import type { GridHotkeyAction } from '../../types';

/** The "?" dialog listing every keyboard shortcut. Traps focus and restores it on close. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { props: uiProps, grid, portal } = useGridUi();
  const format = useFormatForDisplay();
  const ref = useRef<HTMLDivElement>(null);
  const t = grid.locale;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    return () => previous?.focus();
  }, [open]);

  if (!open || !portal) return null;
  const bindings = resolveHotkeys(uiProps.hotkeys);
  const rows: [string, string][] = [
    [t.shortcutLabels.navigate ?? '', '↑ ↓ ← → · Home · End · PgUp · PgDn'],
    [t.shortcutLabels.extend ?? '', `${format('Shift')} + ↑ ↓ ← →`],
    [t.shortcutLabels.sortHeader ?? '', format('Enter')],
    [t.shortcutLabels.multiSort ?? '', format('Shift+Enter')],
  ];
  const editable = (grid.editing as EditingInternal<Record<string, unknown>>).hasEditableColumns;
  if (editable) {
    rows.push(
      [t.shortcutLabels.edit ?? '', `${format('Enter')} · F2`],
      [t.shortcutLabels.cancelEdit ?? '', format('Escape')],
      [t.shortcutLabels.nextCell ?? '', format('Tab')],
    );
  }
  for (const [action, hotkey] of Object.entries(bindings)) {
    // Paste and clear only do something when a column is editable.
    if (!editable && (action === 'paste' || action === 'clearCells')) continue;
    if (hotkey) rows.push([t.shortcutLabels[action as GridHotkeyAction] ?? action, format(hotkey as Parameters<typeof format>[0])]);
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dg-overlay" onMouseDown={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dg-shortcuts-title"
        className="max-h-[80vh] w-[28rem] max-w-[90vw] overflow-auto rounded-dg bg-dg-menu p-4 text-dg-text shadow-dg-menu"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') onClose();
          if (e.key === 'Tab') {
            e.preventDefault();
            ref.current?.querySelector<HTMLElement>('button')?.focus();
          }
        }}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="dg-shortcuts-title" className="text-base font-semibold">
            {t.shortcutsTitle}
          </h2>
          <button type="button" aria-label={t.close} onClick={onClose} className="rounded p-1 hover:bg-dg-hover">
            <IconClose />
          </button>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {rows.map(([label, keys]) => (
              <tr key={label} className="border-b border-dg-border last:border-0">
                <td className="py-1.5 pe-4">{label}</td>
                <td className="py-1.5 text-end">
                  <kbd className="rounded border border-dg-border bg-dg-header px-1.5 py-0.5 font-dg text-xs">{keys}</kbd>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>,
    portal,
  );
}
