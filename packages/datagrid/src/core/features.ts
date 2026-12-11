import {
  cellSelectionFeature,
  columnFacetingFeature,
  columnFilteringFeature,
  columnGroupingFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  constructFilterFn,
  createExpandedRowModel,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  metaHelper,
  rowAggregationFeature,
  rowExpandingFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
} from '@tanstack/react-table';
import type { GridColumnMeta } from '../types';
import { serverGroupExpandingFeature } from '../features/grouping/toggleGroup';
import { isColumnFilterValue, matchFilter, matchGlobal } from '../features/filter/filterFns';

/**
 * Value-agnostic filter function: the filter value carries its own `kind`, so
 * one registered function covers text, number, date and set filters.
 */
const gridFilter = constructFilterFn({
  filter: (dataValue: unknown, filterValue: unknown) =>
    isColumnFilterValue(filterValue) ? matchFilter(dataValue, filterValue) : true,
  autoRemove: (value: unknown) => !isColumnFilterValue(value),
});

const gridGlobalFilter = constructFilterFn({
  filter: (dataValue: unknown, filterValue: unknown) =>
    matchGlobal(dataValue, typeof filterValue === 'string' ? filterValue : ''),
  autoRemove: (value: unknown) => typeof value !== 'string' || value === '',
});

const stockFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  columnFacetingFeature,
  rowSortingFeature,
  columnVisibilityFeature,
  columnOrderingFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  cellSelectionFeature,
  columnGroupingFeature,
  rowAggregationFeature,
  rowExpandingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  filterFns: { grid: gridFilter, gridGlobal: gridGlobalFilter },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
  columnMeta: metaHelper<GridColumnMeta>(),
});

/**
 * Every TanStack Table feature the grid uses. Stable, module-scoped. The server-group feature comes last, after the
 * `rowExpandingFeature` whose row methods it wraps; it adds no API, so the type stays TanStack's (no `Plugins` merge,
 * which would reach users' own TanStack types).
 */
export const gridFeatures: typeof stockFeatures = { ...stockFeatures, serverGroupExpandingFeature } as typeof stockFeatures;

export type GridFeatures = typeof gridFeatures;
