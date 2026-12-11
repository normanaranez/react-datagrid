'use client';
import type { RowData } from '@tanstack/react-table';
import type { GridColumnDef, GridRow, TreeDataCommonOptions } from '../../types';
import { asShape, resolveColumnId, type ColumnDefShape } from '../../core/columns';
import { aggregate } from '../grouping/aggregations';
import { useGridUi } from '../../components/GridContext';
import { IconChevronDown, IconChevronRight } from '../../components/Icons';
import { leafDescendantsOf, TREE_COLUMN_ID, type TreeModel } from './treeData';
import { SET_LEAF_READER } from '../editing/overlay';

/** Mutable holder so column accessors always read the latest tree. */
export interface TreeRef<TData> {
  current: TreeModel<TData> | null;
}

/** Reads `a.b.c` from an object, like TanStack's `accessorKey`. */
function readPath(row: unknown, key: string): unknown {
  let value: unknown = row;
  for (const part of key.split('.')) {
    if (value === null || typeof value !== 'object') return undefined;
    value = (value as Record<string, unknown>)[part];
  }
  return value;
}

/**
 * Wraps every leaf column's accessor for tree data: filler rows (no data) read
 * as `undefined`, and columns with `meta.aggregation` show the aggregate of a
 * parent's leaf rows, so sorting, filtering and export all see the same value.
 */
export function wrapColumnsForTree<TData extends RowData>(
  defs: ReadonlyArray<GridColumnDef<TData>>,
  tree: TreeRef<TData>,
): GridColumnDef<TData>[] {
  const wrap = (shape: ColumnDefShape): ColumnDefShape => {
    if (shape.columns?.length) return { ...shape, columns: shape.columns.map(wrap) };
    const { accessorFn, accessorKey } = shape;
    if (typeof accessorFn !== 'function' && typeof accessorKey !== 'string') return shape;
    const read = (row: TData, index: number): unknown =>
      typeof accessorFn === 'function'
        ? (accessorFn as (row: TData, index: number) => unknown)(row, index)
        : readPath(row, accessorKey as string);
    const base = (row: TData, index: number): unknown => (tree.current?.fillers.has(row) ? undefined : read(row, index));
    const agg = shape.meta?.aggregation;
    // Editable columns get a leaf reader that sees edits (set by the edit overlay).
    let leafRead = base;
    const wrapped = (row: TData, index: number): unknown => {
      const model = tree.current;
      if (agg && model && (model.children.get(row)?.length ?? 0) > 0) {
        return aggregate(agg, leafDescendantsOf(model, row).map((leaf) => leafRead(leaf, 0)));
      }
      return base(row, index);
    };
    if (agg) {
      (wrapped as typeof wrapped & { [SET_LEAF_READER]?: unknown })[SET_LEAF_READER] = (fn: (row: TData, index: number) => unknown) => {
        leafRead = fn;
      };
    }
    const next: ColumnDefShape = { ...shape, id: resolveColumnId(shape), accessorFn: wrapped };
    delete next.accessorKey;
    return next;
  };
  return defs.map((def) => wrap(asShape(def)) as unknown as GridColumnDef<TData>);
}

function TreeCell<TData extends RowData>({
  row,
  label,
  getOptions,
  tree,
}: {
  row: GridRow<TData>;
  label: string;
  getOptions: () => TreeDataCommonOptions<TData>['column'];
  tree: TreeRef<TData>;
}) {
  const { grid } = useGridUi<TData>();
  const options = getOptions();
  const canExpand = row.getCanExpand();
  const expanded = row.getIsExpanded();
  const childCount = tree.current?.children.get(row.original)?.length ?? 0;
  return (
    <span className="flex min-w-0 items-center gap-1" style={{ paddingInlineStart: row.depth * 18 }}>
      {canExpand ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={expanded ? grid.locale.collapseRow : grid.locale.expandRow}
          aria-expanded={expanded}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            row.toggleExpanded();
          }}
          className="shrink-0 rounded p-0.5 text-dg-muted hover:bg-dg-hover rtl:[&>svg]:-scale-x-100"
        >
          {expanded ? <IconChevronDown /> : <IconChevronRight />}
        </button>
      ) : (
        <span aria-hidden className="inline-block w-5 shrink-0" />
      )}
      <span className="min-w-0 truncate">{options?.renderLabel ? options.renderLabel(row, label) : label}</span>
      {options?.showChildCount && childCount > 0 ? <span className="shrink-0 text-dg-muted">({childCount})</span> : null}
    </span>
  );
}

/** The automatic tree column: indentation, expand button and the row's label. */
export function createTreeColumn<TData extends RowData>(
  getOptions: () => TreeDataCommonOptions<TData>['column'],
  header: string,
  labelOf: (row: TData) => string,
  tree: TreeRef<TData>,
): GridColumnDef<TData> {
  const shape: ColumnDefShape = {
    id: TREE_COLUMN_ID,
    header,
    accessorFn: (row: TData) => labelOf(row),
    size: getOptions()?.size ?? 260,
    minSize: getOptions()?.minSize ?? 120,
    cell: (ctx: { row: GridRow<TData>; getValue: () => unknown }) => (
      <TreeCell row={ctx.row} label={String(ctx.getValue() ?? '')} getOptions={getOptions} tree={tree} />
    ),
    meta: {
      label: header,
      filterType: 'text',
      // Exports show the hierarchy with indentation.
      exportValue: (value: unknown, row: unknown) =>
        `${'    '.repeat(tree.current?.depth.get(row as TData) ?? 0)}${String(value ?? '')}`,
    },
  };
  return shape as unknown as GridColumnDef<TData>;
}
