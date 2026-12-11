import type { RowData } from '@tanstack/react-table';
import type { Align, AlignmentConfig, GridColumnDef, GridColumnMeta } from '../types';
import type { ColumnNode } from './columnTree';
import { wrapAccessor, type OverlayStore } from '../features/editing/overlay';

/** Structural view of a column definition, independent of its row type. */
export interface ColumnDefShape {
  id?: string;
  accessorKey?: unknown;
  accessorFn?: unknown;
  header?: unknown;
  columns?: ReadonlyArray<ColumnDefShape>;
  meta?: GridColumnMeta;
  size?: number;
  minSize?: number;
  maxSize?: number;
  filterFn?: unknown;
  cell?: unknown;
  sortFn?: unknown;
  enableSorting?: boolean;
  enableColumnFilter?: boolean;
  enableGlobalFilter?: boolean;
  enableResizing?: boolean;
  enableHiding?: boolean;
  enablePinning?: boolean;
  enableGrouping?: boolean;
  enableCellSelection?: boolean;
  getGroupingValue?: unknown;
}

export const SELECT_COLUMN_ID = '__select__';
export const EXPAND_COLUMN_ID = '__expand__';
export const isSystemColumn = (id: string): boolean => id === SELECT_COLUMN_ID || id === EXPAND_COLUMN_ID;

export function asShape<TData extends RowData>(def: GridColumnDef<TData>): ColumnDefShape {
  return def as unknown as ColumnDefShape;
}

/** Same id rule as TanStack Table: `id`, then `accessorKey` (dots → `_`), then a string `header`. */
export function resolveColumnId(def: ColumnDefShape): string {
  const id =
    def.id ??
    (def.accessorKey === undefined ? undefined : String(def.accessorKey).replaceAll('.', '_')) ??
    (typeof def.header === 'string' ? def.header : undefined);
  if (!id) throw new Error('[datagrid] Every column needs an `id`, `accessorKey` or string `header`.');
  return id;
}

export function buildTreeFromDefs(defs: ReadonlyArray<ColumnDefShape>, parentId: string | null = null, depth = 0): ColumnNode[] {
  return defs.map((def) => {
    const id = resolveColumnId(def);
    return { id, parentId, depth, children: buildTreeFromDefs(def.columns ?? [], id, depth + 1) };
  });
}

export interface ColumnInfo {
  id: string;
  label: string;
  meta: GridColumnMeta;
  isGroup: boolean;
  parentId: string | null;
  def: ColumnDefShape;
}

/** Flat lookup of every column (groups and leaves) by id. */
export function indexColumnDefs(defs: ReadonlyArray<ColumnDefShape>, parentId: string | null = null): Map<string, ColumnInfo> {
  const map = new Map<string, ColumnInfo>();
  for (const def of defs) {
    const id = resolveColumnId(def);
    const meta = def.meta ?? {};
    const label = meta.label ?? (typeof def.header === 'string' ? def.header : id);
    map.set(id, { id, label, meta, isGroup: !!def.columns?.length, parentId, def });
    for (const [k, v] of indexColumnDefs(def.columns ?? [], id)) map.set(k, v);
  }
  return map;
}

/** Alignment declared in meta. Numbers default to right, everything else to left. */
export function getDefaultAlignment(info: ColumnInfo | undefined): Required<AlignmentConfig> {
  const meta = info?.meta ?? {};
  const numeric = meta.dataType === 'number' || meta.filterType === 'number';
  const align: Align = meta.align ?? (numeric ? 'right' : 'left');
  const headerAlign: Align = meta.headerAlign ?? (info?.isGroup ? 'center' : align);
  return { align, headerAlign };
}

/** Reads a leaf column's raw value the way TanStack does (accessorFn, or a dotted accessorKey). */
function readerOf(shape: ColumnDefShape): ((row: unknown, index: number) => unknown) | undefined {
  if (typeof shape.accessorFn === 'function') return shape.accessorFn as (row: unknown, index: number) => unknown;
  if (typeof shape.accessorKey !== 'string') return undefined;
  const key = shape.accessorKey;
  const path = key.includes('.') ? key.split('.') : null;
  return (row) => {
    if (row == null) return undefined;
    if (!path || key in (row as object)) return (row as Record<string, unknown>)[key];
    let v: unknown = row;
    for (const k of path) v = v == null ? undefined : (v as Record<string, unknown>)[k];
    return v;
  };
}

/** True for values grouped under "(Blank)". */
export function isBlankGroupValue(v: unknown): boolean {
  return v === null || v === undefined || v === '';
}

// TanStack keys groups by `${value}`, so every blank maps to '' (not "null" / "undefined").
const blankToEmpty = (v: unknown) => (isBlankGroupValue(v) ? '' : v);

/**
 * Applies grid defaults derived from `meta` to each definition: the shared filter
 * function and the enable flags. Explicit TanStack options on a column win.
 */
export function prepareColumnDefs<TData extends RowData>(
  defs: ReadonlyArray<GridColumnDef<TData>>,
  overlay?: OverlayStore,
): GridColumnDef<TData>[] {
  return defs.map((def) => {
    const shape = asShape(def);
    const meta = shape.meta ?? {};
    const prepared: ColumnDefShape = {
      ...shape,
      enableSorting: shape.enableSorting ?? meta.sortable !== false,
      enableColumnFilter: shape.enableColumnFilter ?? meta.filterable !== false,
      enableResizing: shape.enableResizing ?? meta.resizable !== false,
      enableHiding: shape.enableHiding ?? meta.hideable !== false,
      enablePinning: shape.enablePinning ?? meta.pinnable !== false,
    };
    if (shape.columns?.length) {
      prepared.columns = prepareColumnDefs(shape.columns as ReadonlyArray<GridColumnDef<TData>>, overlay).map(asShape);
    } else {
      if (!shape.filterFn) prepared.filterFn = 'grid';
      let read = readerOf(shape);
      // Editable columns read edited values from the overlay, so sorting, filtering, grouping, copy and export see them.
      if (read && overlay && meta.editable) {
        const id = resolveColumnId(shape);
        read = wrapAccessor(overlay, id, read);
        prepared.id = id;
        prepared.accessorFn = read;
      }
      // Blank values (null, undefined, '') share one group, labelled "(Blank)".
      const groupRead = read;
      if (groupRead && !shape.getGroupingValue) prepared.getGroupingValue = (row: unknown, index: number) => blankToEmpty(groupRead(row, index));
    }
    if (!shape.sortFn && (meta.dataType === 'date' || meta.filterType === 'date')) prepared.sortFn = 'datetime';
    return prepared as unknown as GridColumnDef<TData>;
  });
}
