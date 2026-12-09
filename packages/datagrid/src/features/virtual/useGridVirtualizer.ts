'use client';
import { useEffect, useMemo, type RefObject } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

export interface GridVirtualizerOptions {
  scrollRef: RefObject<HTMLDivElement | null>;
  rowCount: number;
  rowHeight: number;
  getRowHeight?: (index: number) => number;
  getRowKey: (index: number) => string;
  dynamicRowHeight: boolean;
  overscan: number;
  /** Widths of the unpinned (center) columns, in display order. */
  centerColumnSizes: number[];
  startPinnedWidth: number;
  endPinnedWidth: number;
  columnOverscan: number;
  isRtl: boolean;
  /** Header height, so scrolled-to rows are not hidden under the sticky header. */
  headerHeight: number;
}

/**
 * Row and column virtualizers. Pinned columns are rendered outside the column
 * virtualizer and never virtualized away; the virtualizer only sees the center
 * columns, padded by the pinned widths on each side.
 */
export function useGridVirtualizer(options: GridVirtualizerOptions) {
  const {
    scrollRef,
    rowCount,
    rowHeight,
    getRowHeight,
    getRowKey,
    dynamicRowHeight,
    overscan,
    centerColumnSizes,
    startPinnedWidth,
    endPinnedWidth,
    columnOverscan,
    isRtl,
    headerHeight,
  } = options;

  const rowVirtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: getRowHeight ?? (() => rowHeight),
    getItemKey: getRowKey,
    overscan,
    scrollPaddingStart: headerHeight,
    initialRect: { width: 1024, height: 600 },
    ...(dynamicRowHeight
      ? { measureElement: (el: HTMLDivElement) => el.getBoundingClientRect().height }
      : {}),
  });

  const columnVirtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    horizontal: true,
    count: centerColumnSizes.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => centerColumnSizes[i] ?? 150,
    overscan: columnOverscan,
    paddingStart: startPinnedWidth,
    paddingEnd: endPinnedWidth,
    isRtl,
    initialRect: { width: 1024, height: 600 },
  });

  // Column widths change on resize: re-measure the horizontal virtualizer.
  const sizeKey = useMemo(() => centerColumnSizes.join(','), [centerColumnSizes]);
  useEffect(() => {
    columnVirtualizer.measure();
  }, [sizeKey, startPinnedWidth, endPinnedWidth, columnVirtualizer]);

  useEffect(() => {
    if (!dynamicRowHeight) rowVirtualizer.measure();
  }, [rowHeight, dynamicRowHeight, rowVirtualizer]);

  return { rowVirtualizer, columnVirtualizer };
}
