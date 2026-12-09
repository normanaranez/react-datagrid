'use client';
import { useState, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { restrictToHorizontalAxis, restrictToVerticalAxis } from '@dnd-kit/modifiers';

export interface ColumnDragData {
  parentId: string | null;
  kind: 'header' | 'sidebar';
}

export function getDragData(data: unknown): ColumnDragData | null {
  if (typeof data !== 'object' || data === null || !('current' in data)) return null;
  const current = (data as { current: unknown }).current;
  if (typeof current !== 'object' || current === null || !('parentId' in current)) return null;
  return current as ColumnDragData;
}

/**
 * dnd-kit context for reordering columns. `onMove` applies the move rules and
 * returns false when a drop is not allowed (e.g. into another parent); the
 * screen-reader announcement then says the move was cancelled.
 */
export function ColumnDndContext({
  children,
  onMove,
  getLabel,
  axis,
  container,
}: {
  children: ReactNode;
  onMove: (activeId: string, overId: string) => boolean;
  getLabel: (id: string) => string;
  axis: 'horizontal' | 'vertical' | 'free';
  container?: HTMLElement | null;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Enter is reserved for sorting on headers; Space picks a column up.
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );

  const sameParent = (a: unknown, b: unknown) => {
    const da = getDragData(a);
    const db = getDragData(b);
    return !!da && !!db && da.parentId === db.parentId;
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up column ${getLabel(String(active.id))}.`,
    onDragOver: ({ active, over }) =>
      over
        ? sameParent(active.data, over.data)
          ? `Column ${getLabel(String(active.id))} is over ${getLabel(String(over.id))}.`
          : `Column ${getLabel(String(active.id))} cannot move outside its group.`
        : `Column ${getLabel(String(active.id))} is no longer over a drop target.`,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped column ${getLabel(String(active.id))} at ${getLabel(String(over.id))}.` : `Drop cancelled.`,
    onDragCancel: ({ active }) => `Moving column ${getLabel(String(active.id))} was cancelled.`,
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (!e.over || e.active.id === e.over.id) return;
    onMove(String(e.active.id), String(e.over.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={axis === 'free' ? [] : [axis === 'horizontal' ? restrictToHorizontalAxis : restrictToVerticalAxis]}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'To pick up a column, press Space. Use the arrow keys to move it within its group, then press Space or Enter to drop it, or Escape to cancel.',
        },
        ...(container ? { container } : {}),
      }}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {activeId ? (
          <div className="rounded-dg bg-dg-menu px-3 py-1.5 font-semibold text-dg-text shadow-dg-menu">
            {getLabel(activeId)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
