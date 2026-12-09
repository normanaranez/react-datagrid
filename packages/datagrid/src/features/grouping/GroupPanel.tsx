'use client';
import { useDroppable } from '@dnd-kit/core';
import { useGridUi } from '../../components/GridContext';
import { IconClose } from '../../components/Icons';

export const GROUP_PANEL_ID = '__group_panel__';

/** "Group by" drop zone: drag a header here, or use the header menu. */
export function GroupPanel() {
  const { grid } = useGridUi();
  const t = grid.locale;
  const grouping = grid.config.grouping ?? [];
  const { setNodeRef, isOver } = useDroppable({ id: GROUP_PANEL_ID, data: { parentId: '__group__', kind: 'header' } });
  return (
    <div
      ref={setNodeRef}
      role="region"
      aria-label={t.groupBy}
      className={`flex min-h-10 flex-wrap items-center gap-1.5 border-b border-dg-border px-2 py-1.5 text-xs ${isOver ? 'bg-dg-range' : ''}`}
    >
      {grouping.length === 0 ? <span className="text-dg-muted">{t.groupPanelPlaceholder}</span> : null}
      {grouping.map((id, i) => (
        <span key={id} className="inline-flex items-center gap-1 rounded-full border border-dg-border bg-dg-header px-2 py-0.5">
          {i > 0 ? <span aria-hidden className="text-dg-muted">›</span> : null}
          {grid.getLabel(id)}
          <button
            type="button"
            aria-label={`${t.ungroup} ${grid.getLabel(id)}`}
            className="rounded-full hover:text-dg-danger"
            onClick={() => grid.actions.setGrouping(grouping.filter((g) => g !== id))}
          >
            <IconClose width={12} height={12} />
          </button>
        </span>
      ))}
      {grouping.length ? (
        <span className="ms-auto flex gap-1">
          <button type="button" className="rounded-dg px-1.5 py-0.5 hover:bg-dg-hover" onClick={() => grid.table.toggleAllRowsExpanded(true)}>
            {t.expandAll}
          </button>
          <button type="button" className="rounded-dg px-1.5 py-0.5 hover:bg-dg-hover" onClick={() => grid.table.toggleAllRowsExpanded(false)}>
            {t.collapseAll}
          </button>
        </span>
      ) : null}
    </div>
  );
}
