'use client';
import { Fragment, type ReactNode } from 'react';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import type { HeaderGroup, RowData } from '@tanstack/react-table';
import type { GridFeatures } from '../../core/features';
import type { GridHeader } from '../../types';
import { useGridUi } from '../GridContext';
import { HeaderCell, PlaceholderHeaderCell } from './HeaderCell';

type Group<TData extends RowData> = HeaderGroup<GridFeatures, TData>;

/** Renders one region's headers, wrapping each run of same-parent headers in its own SortableContext. */
function RegionHeaders<TData extends RowData>({ headers }: { headers: GridHeader<TData>[] }) {
  const { grid, layout } = useGridUi<TData>();
  const runs: { parentId: string | null; headers: GridHeader<TData>[] }[] = [];
  for (const h of headers) {
    const node = grid.columnIndex.get(h.column.id);
    const parentId = h.isPlaceholder ? '__placeholder__' : (node?.parentId ?? null);
    const last = runs[runs.length - 1];
    if (last && last.parentId === parentId) last.headers.push(h);
    else runs.push({ parentId, headers: [h] });
  }
  const render = (h: GridHeader<TData>, parentId: string | null) =>
    h.isPlaceholder ? (
      <PlaceholderHeaderCell key={h.id} width={h.getSize()} />
    ) : (
      <HeaderCell
        key={h.id}
        header={h}
        rowSpan={1}
        ariaColIndex={layout.ariaColIndex.get(h.getLeafHeaders()[0]?.column.id ?? h.column.id)}
        dragDisabled={!grid.actions.canMoveColumn(h.column.id)}
        parentId={parentId}
      />
    );

  return (
    <>
      {runs.map((run, i) => {
        if (run.parentId === '__placeholder__') return <Fragment key={i}>{run.headers.map((h) => render(h, null))}</Fragment>;
        if (run.parentId === null) return <Fragment key={i}>{run.headers.map((h) => render(h, null))}</Fragment>;
        // Children of the same parent: only reorderable among themselves.
        const siblingIds = grid.columnIndex.get(run.parentId)?.children.map((c) => c.id) ?? [];
        return (
          <SortableContext key={i} id={`siblings:${run.parentId}`} items={siblingIds} strategy={horizontalListSortingStrategy}>
            {run.headers.map((h) => render(h, run.parentId))}
          </SortableContext>
        );
      })}
    </>
  );
}

/** Center headers that overlap the rendered column window, plus the leading spacer width. */
export function windowHeaders<TData extends RowData>(
  headers: GridHeader<TData>[],
  range: [number, number],
): { offset: number; headers: GridHeader<TData>[] } {
  let x = 0;
  let offset = -1;
  const out: GridHeader<TData>[] = [];
  for (const h of headers) {
    const w = h.getSize();
    if (x + w > range[0] && x < range[1]) {
      if (offset < 0) offset = x;
      out.push(h);
    }
    x += w;
  }
  return { offset: Math.max(0, offset), headers: out };
}

export function HeaderGroupRow<TData extends RowData>({
  level,
  start,
  center,
  end,
  children,
}: {
  level: number;
  start: Group<TData> | undefined;
  center: Group<TData> | undefined;
  end: Group<TData> | undefined;
  children?: ReactNode;
}) {
  const { layout, headerHeight } = useGridUi<TData>();
  const win = windowHeaders(center?.headers ?? [], layout.centerRange);
  return (
    <div role="row" aria-rowindex={level + 1} className="flex" style={{ height: headerHeight, width: layout.totalWidth }}>
      {layout.start.length ? (
        <div className="dg-pinned-start sticky start-0 z-20 flex bg-dg-header" style={{ width: layout.startWidth }}>
          <RegionHeaders headers={start?.headers ?? []} />
        </div>
      ) : null}
      <div className="flex" style={{ width: layout.centerWidth }}>
        <div aria-hidden className="shrink-0" style={{ width: win.offset }} />
        <RegionHeaders headers={win.headers} />
      </div>
      {layout.end.length ? (
        <div className="dg-pinned-end sticky end-0 z-20 flex bg-dg-header" style={{ width: layout.endWidth }}>
          <RegionHeaders headers={end?.headers ?? []} />
        </div>
      ) : null}
      {children}
    </div>
  );
}
