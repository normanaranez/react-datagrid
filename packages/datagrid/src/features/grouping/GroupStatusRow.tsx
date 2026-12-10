'use client';
import { useEffect } from 'react';
import type { RowData } from '@tanstack/react-table';
import { useGridUi } from '../../components/GridContext';
import type { ServerNode } from './serverGroups';

/**
 * The last row of a server group level: loading skeleton, or an error with Retry. When it
 * mounts (it is virtualized, so only near the end of what's loaded) it loads the next page.
 */
export function GroupStatusRow<TData extends RowData>({ node, index, start }: { node: Extract<ServerNode, { __dgServer: 'more' }>; index: number; start: number }) {
  const { grid, layout, rowHeight, headerRowCount } = useGridUi<TData>();
  const api = grid.serverGroups;
  const shouldLoad = node.status === 'idle' || node.status === 'success';
  useEffect(() => {
    if (shouldLoad) api?.loadMore(node);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id, node.status, shouldLoad]);

  const error = node.status === 'error';
  return (
    <div
      role="row"
      aria-rowindex={headerRowCount + index + 1}
      aria-level={node.depth + 1}
      aria-busy={error ? undefined : 'true'}
      data-row-id={node.id}
      className="absolute start-0 top-0 flex items-center border-b border-dg-border"
      style={{ transform: `translateY(${start}px)`, width: layout.totalWidth, height: rowHeight }}
    >
      {error ? (
        <div
          role="gridcell"
          aria-colspan={layout.displayColumns.length}
          className="sticky start-0 flex items-center gap-2 px-3 text-dg-danger"
          style={{ paddingInlineStart: 12 + node.depth * 16 }}
        >
          <span>{grid.locale.groupLoadError}</span>
          <button
            type="button"
            className="rounded-dg border border-dg-border px-2 py-0.5 text-xs text-dg-text hover:bg-dg-hover"
            onClick={() => api?.retry(node)}
          >
            {grid.locale.retry}
          </button>
        </div>
      ) : (
        layout.displayColumns.slice(0, 12).map((c, i) => (
          <div key={c.id} role="gridcell" className="dg-cell shrink-0" style={{ width: c.getSize(), paddingInlineStart: i === 0 ? node.depth * 16 : undefined }}>
            <div className="dg-skeleton h-3 w-3/4 rounded" />
          </div>
        ))
      )}
    </div>
  );
}
