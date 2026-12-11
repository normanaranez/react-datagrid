'use client';
import { useEffect, useRef, useState } from 'react';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Align, PinSide } from '../../types';
import { useGridUi } from '../GridContext';
import { getLeafIds, type ColumnNode } from '../../core/columnTree';
import { ColumnDndContext } from '../../features/dnd/HeaderDndContext';
import { IconAlignCenter, IconAlignLeft, IconAlignRight, IconGrip, IconGroup } from '../Icons';

function TriStateCheckbox({ checked, indeterminate, onChange, label, disabled }: { checked: boolean; indeterminate: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className="size-4 accent-[var(--dg-accent)]"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      aria-checked={indeterminate ? 'mixed' : checked}
      onChange={onChange}
    />
  );
}

const alignIcons: Record<Align, typeof IconAlignLeft> = { left: IconAlignLeft, center: IconAlignCenter, right: IconAlignRight };

function TreeItem({ node, dragDisabled }: { node: ColumnNode; dragDisabled: boolean }) {
  const { props: uiProps, grid } = useGridUi();
  const t = grid.locale;
  const info = grid.getColumnInfo(node.id);
  const meta = info?.meta ?? {};
  const label = grid.getLabel(node.id);
  const leaves = getLeafIds(node);
  const visibleCount = leaves.filter((id) => grid.config.columnVisibility[id] !== false).length;
  const isGroup = node.children.length > 0;
  const pinSide = grid.actions.getPinSide(node.id);
  const align = grid.actions.getAlign(node.id);
  const alignTarget = isGroup ? 'header' : 'cell';
  const currentAlign = isGroup ? align.headerAlign : align.align;
  const grouping = grid.config.grouping ?? [];
  const groupedIndex = grouping.indexOf(node.id);
  const disabled = dragDisabled || !grid.actions.canMoveColumn(node.id);
  const sortable = useSortable({
    id: node.id,
    disabled,
    data: { parentId: node.parentId, kind: 'sidebar' },
  });

  return (
    <li
      ref={sortable.setNodeRef}
      style={{ transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition, opacity: sortable.isDragging ? 0.5 : 1 }}
      className="flex flex-col"
      aria-label={label}
    >
      <div className={`flex items-center gap-1.5 rounded-dg px-1 py-1 hover:bg-dg-hover ${sortable.isOver ? 'ring-1 ring-dg-accent' : ''}`}>
        <button
          type="button"
          className="cursor-grab rounded p-0.5 text-dg-muted disabled:cursor-default disabled:opacity-30"
          aria-label={t.dragColumn(label)}
          disabled={disabled}
          {...sortable.attributes}
          {...sortable.listeners}
        >
          <IconGrip />
        </button>
        <TriStateCheckbox
          label={t.showColumn(label)}
          checked={visibleCount === leaves.length}
          indeterminate={visibleCount > 0 && visibleCount < leaves.length}
          disabled={meta.hideable === false}
          onChange={() => grid.actions.setVisibility([node.id], visibleCount !== leaves.length)}
        />
        <span className={`flex-1 truncate ${isGroup ? 'font-semibold' : ''}`}>{label}</span>
        {node.parentId === null && meta.pinnable !== false ? (
          <select
            aria-label={`${t.pin} ${label}`}
            className="h-6 rounded-dg border border-dg-input-border bg-dg-input px-1 text-xs"
            value={pinSide || ''}
            onChange={(e) => grid.actions.pinColumn(node.id, (e.target.value || false) as PinSide | false)}
          >
            <option value="">{t.unpin}</option>
            <option value="left">{t.pinLeft}</option>
            <option value="right">{t.pinRight}</option>
          </select>
        ) : null}
        {!isGroup && grid.groupingEnabled && uiProps.showGroupPanel ? (
          <button
            type="button"
            aria-label={groupedIndex >= 0 ? `${t.ungroup} ${label}` : t.groupByColumn(label)}
            aria-pressed={groupedIndex >= 0}
            title={groupedIndex >= 0 ? `${t.ungroup} ${label}` : t.groupByColumn(label)}
            onClick={() =>
              grid.actions.setGrouping(groupedIndex >= 0 ? grouping.filter((g) => g !== node.id) : [...grouping, node.id])
            }
            className={`rounded p-0.5 ${groupedIndex >= 0 ? 'text-dg-accent' : 'text-dg-muted'}`}
          >
            <IconGroup />
          </button>
        ) : null}
        <div role="radiogroup" aria-label={`${isGroup ? t.headerAlignment : t.cellAlignment} ${label}`} className="flex">
          {(['left', 'center', 'right'] as const).map((a) => {
            const Icon = alignIcons[a];
            return (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={currentAlign === a}
                aria-label={a === 'left' ? t.alignLeft : a === 'center' ? t.alignCenter : t.alignRight}
                onClick={() => grid.actions.setAlign(node.id, alignTarget, a)}
                className={`rounded p-0.5 ${currentAlign === a ? 'text-dg-accent' : 'text-dg-muted'}`}
              >
                <Icon />
              </button>
            );
          })}
        </div>
      </div>
      {isGroup ? <TreeLevel nodes={node.children} parentId={node.id} dragDisabled={dragDisabled} /> : null}
    </li>
  );
}

function TreeLevel({ nodes, parentId, dragDisabled }: { nodes: ColumnNode[]; parentId: string | null; dragDisabled: boolean }) {
  return (
    <SortableContext id={`sidebar:${parentId ?? 'root'}`} items={nodes.map((n) => n.id)} strategy={verticalListSortingStrategy}>
      <ul className={parentId ? 'ms-5 border-s border-dg-border ps-1' : ''} role="group">
        {nodes.map((n) => (
          <TreeItem key={n.id} node={n} dragDisabled={dragDisabled} />
        ))}
      </ul>
    </SortableContext>
  );
}

function filterTree(nodes: ColumnNode[], match: (id: string) => boolean): ColumnNode[] {
  return nodes.flatMap((n) => {
    const children = filterTree(n.children, match);
    return match(n.id) || children.length ? [{ ...n, children: match(n.id) ? n.children : children }] : [];
  });
}

/** Column tree with visibility, pinning, alignment and drag-to-reorder (same rules as the header). */
export function SidebarTree({ search }: { search: string }) {
  const ui = useGridUi();
  const { grid } = ui;
  const q = search.trim().toLowerCase();
  const nodes = q ? filterTree(grid.columnTree, (id) => grid.getLabel(id).toLowerCase().includes(q)) : grid.columnTree;
  return (
    <ColumnDndContext axis="vertical" onMove={grid.actions.moveColumn} getLabel={grid.getLabel} container={ui.portal}>
      <TreeLevel nodes={nodes} parentId={null} dragDisabled={!!q} />
    </ColumnDndContext>
  );
}

export function useSidebarSearch() {
  return useState('');
}
