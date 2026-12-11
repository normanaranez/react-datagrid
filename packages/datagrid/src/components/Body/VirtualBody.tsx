'use client';
import { useEffect, useRef } from 'react';
import { useThrottledCallback } from '@tanstack/react-pacer';
import type { RowData } from '@tanstack/react-table';
import { useGridUi } from '../GridContext';
import { Row, SkeletonRow } from './Row';
import { isNearEnd } from '../../features/infinite/useInfiniteRows';
import { GroupRow } from '../../features/grouping/GroupRow';
import { isServerNode } from '../../features/grouping/serverGroups';
import { GroupStatusRow } from '../../features/grouping/GroupStatusRow';
import { DetailRow } from '../../features/detail/DetailRow';

export const LOADING_MORE_ROWS = 3;

/** The virtualized body. Triggers the next page when the user scrolls near the end. */
export function VirtualBody<TData extends RowData>({ threshold }: { threshold: number }) {
  const ui = useGridUi<TData>();
  const { grid, rowVirtualizer, layout } = ui;
  const { rows, data } = grid;
  const items = rowVirtualizer.getVirtualItems();
  const lastIndex = items[items.length - 1]?.index ?? -1;
  const endFired = useRef(false);

  // Throttled "near the bottom" check (scroll fires far more often than needed).
  const check = useThrottledCallback(
    (last: number) => {
      if (!isNearEnd(last, rows.length, threshold)) return;
      if (data.hasNextPage && !data.isFetching && data.status !== 'error') data.fetchNextPage();
      if (!data.hasNextPage && rows.length > 0 && last >= rows.length - 1 && !endFired.current) {
        endFired.current = true;
        ui.props.onScrollEnd?.();
      }
    },
    { wait: 100, leading: true, trailing: true },
  );

  useEffect(() => {
    if (lastIndex >= 0 || rows.length === 0) check(lastIndex);
  }, [lastIndex, rows.length, data.hasNextPage, data.isFetching, check]);

  useEffect(() => {
    if (data.hasNextPage) endFired.current = false;
  }, [data.hasNextPage]);

  // Server groups page through "more" rows, which load when they mount. Start the ones within `threshold` rows below
  // the window too, like the top-level infinite scroll does.
  const serverGroups = grid.serverGroups;
  useEffect(() => {
    if (!serverGroups || lastIndex < 0) return;
    const end = Math.min(rows.length - 1, lastIndex + threshold);
    for (let i = lastIndex + 1; i <= end; i++) {
      const node = rows[i]?.original;
      if (isServerNode(node) && node.__dgServer === 'more' && (node.status === 'idle' || node.status === 'success')) {
        serverGroups.loadMore(node);
      }
    }
  }, [serverGroups, rows, lastIndex, threshold]);

  const showEnd = data.isServer && !data.hasNextPage && rows.length > 0 && data.status === 'success';

  return (
    <div
      role="rowgroup"
      className={`relative ${ui.classNames.body ?? ''}`}
      style={{ height: rowVirtualizer.getTotalSize() + (showEnd ? 32 : 0), width: layout.totalWidth }}
    >
      {items.map((item) => {
        const row = rows[item.index];
        if (!row) return <SkeletonRow key={item.key} start={item.start} index={item.index} />;
        if (isServerNode(row.original) && row.original.__dgServer === 'more') {
          return <GroupStatusRow key={item.key} node={row.original} start={item.start} index={item.index} />;
        }
        if (grid.isGroupRow(row)) {
          return <GroupRow key={item.key} row={row} index={item.index} start={item.start} />;
        }
        const detail =
          grid.options.renderDetail && row.getCanExpand() && row.getIsExpanded() ? <DetailRow row={row} index={item.index} /> : undefined;
        return (
          <Row
            key={item.key}
            row={row}
            index={item.index}
            start={item.start}
            selected={grid.selection.isSelected(row.id)}
            detail={detail}
          />
        );
      })}
      {showEnd ? (
        <div
          className="absolute start-0 flex h-8 items-center justify-center text-xs text-dg-muted"
          style={{ top: rowVirtualizer.getTotalSize(), width: Math.min(layout.totalWidth, ui.scrollRef.current?.clientWidth ?? layout.totalWidth) }}
        >
          {grid.locale.endOfData}
        </div>
      ) : null}
    </div>
  );
}
