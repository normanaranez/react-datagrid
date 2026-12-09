'use client';
import type { RowData } from '@tanstack/react-table';
import type { GridHeader } from '../../types';

/** Drag handle on a header's trailing edge. Double-click auto-sizes the column(s). */
export function ResizeHandle<TData extends RowData>({
  header,
  label,
  onAutosize,
}: {
  header: GridHeader<TData>;
  label: string;
  onAutosize: () => void;
}) {
  const handler = header.getResizeHandler();
  const resizing = header.column.getIsResizing();
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={header.getSize()}
      tabIndex={-1}
      data-resizing={resizing || undefined}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        e.stopPropagation();
        handler(e);
      }}
      onTouchStart={(e) => {
        e.stopPropagation();
        handler(e);
      }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onAutosize();
      }}
      className={`absolute inset-y-0 end-0 z-10 w-1.5 cursor-col-resize touch-none select-none hover:bg-dg-accent ${resizing ? 'bg-dg-accent' : ''}`}
    />
  );
}
