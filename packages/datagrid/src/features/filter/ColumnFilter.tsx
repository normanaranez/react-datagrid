'use client';
import { useCallback, useMemo } from 'react';
import type { RowData } from '@tanstack/react-table';
import type { FilterType, GridColumn, GridColumnMeta } from '../../types';
import { useGridUi } from '../../components/GridContext';
import { useLocale } from '../i18n/LocaleProvider';
import { DateFilter } from './filters/DateFilter';
import { NumberFilter } from './filters/NumberFilter';
import { SetFilter } from './filters/SetFilter';
import { TextFilter } from './filters/TextFilter';
import type { DateFilterValue, NumberFilterValue, SetFilterValue, TextFilterValue } from './filterFns';
import { isColumnFilterValue } from './filterFns';

export function getFilterType(meta: GridColumnMeta | undefined): FilterType {
  if (meta?.filterType) return meta.filterType;
  if (meta?.dataType === 'number') return 'number';
  if (meta?.dataType === 'date') return 'date';
  return 'text';
}

/** The filter editor for one column, chosen by `meta.filterType`. */
export function ColumnFilter<TData extends RowData>({ column }: { column: GridColumn<TData> }) {
  const { grid, getFilterOptions } = useGridUi<TData>();
  const t = useLocale();
  const meta = column.columnDef.meta;
  const type = getFilterType(meta);
  const label = grid.getLabel(column.id);
  const raw = grid.config.columnFilters.find((f) => f.id === column.id)?.value;
  const value = isColumnFilterValue(raw) ? raw : undefined;
  const onChange = useCallback(
    (v: unknown) => grid.actions.setColumnFilter(column.id, v),
    [grid.actions, column.id],
  );

  const options = useMemo(() => {
    if (type !== 'set') return [];
    if (meta?.filterOptions) return [...meta.filterOptions];
    if (getFilterOptions && grid.data.isServer) return () => getFilterOptions(column.id);
    const values = new Set<string>();
    for (const key of column.getFacetedUniqueValues().keys()) values.add(key === null || key === undefined ? '' : String(key));
    return [...values].sort((a, b) => a.localeCompare(b, t.code));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, meta?.filterOptions, getFilterOptions, grid.data.isServer, column.id, grid.rows.length]);

  return (
    <div className="flex w-64 flex-col gap-2 p-2">
      {type === 'text' ? (
        <TextFilter value={value?.kind === 'text' ? (value as TextFilterValue) : undefined} onChange={onChange} label={label} />
      ) : type === 'number' ? (
        <NumberFilter value={value?.kind === 'number' ? (value as NumberFilterValue) : undefined} onChange={onChange} label={label} />
      ) : type === 'date' ? (
        <DateFilter value={value?.kind === 'date' ? (value as DateFilterValue) : undefined} onChange={onChange} label={label} />
      ) : (
        <SetFilter
          value={value?.kind === 'set' ? (value as SetFilterValue) : undefined}
          onChange={onChange}
          label={label}
          options={options}
        />
      )}
      <div className="flex justify-end">
        <button
          type="button"
          className="rounded-dg px-2 py-1 text-xs text-dg-accent hover:bg-dg-hover disabled:opacity-40"
          disabled={!value}
          onClick={() => onChange(undefined)}
        >
          {t.clearFilter}
        </button>
      </div>
    </div>
  );
}
