'use client';
import { useGridUi } from '../../components/GridContext';
import { IconClose } from '../../components/Icons';
import { LEGACY_NUMBER_OPS, isColumnFilterValue, type ColumnFilterValue, type LegacyNumberFilterOp } from './filterFns';
import type { GridLocale } from '../i18n/locales/en';

export function describeFilter(v: ColumnFilterValue, t: GridLocale): string {
  switch (v.kind) {
    case 'text': {
      const ops = { contains: t.filterContains, notContains: t.filterNotContains, equals: t.filterEquals, startsWith: t.filterStartsWith, endsWith: t.filterEndsWith, blank: t.filterBlank, notBlank: t.filterNotBlank };
      return v.op === 'blank' || v.op === 'notBlank' ? ops[v.op] : `${ops[v.op].toLowerCase()} “${v.value ?? ''}”`;
    }
    case 'number': {
      const sym = { equals: '=', notEquals: '≠', lessThan: '<', lessThanOrEqual: '≤', greaterThan: '>', greaterThanOrEqual: '≥' };
      const op = LEGACY_NUMBER_OPS[v.op as LegacyNumberFilterOp] ?? v.op;
      if (op === 'blank') return t.filterBlank;
      if (op === 'notBlank') return t.filterNotBlank;
      if (op === 'between') return `${v.value ?? ''} – ${v.valueTo ?? ''}`;
      return `${sym[op as keyof typeof sym]} ${v.value ?? ''}`;
    }
    case 'date': {
      const ops = { on: t.filterOn, before: t.filterBefore, after: t.filterAfter, between: t.filterBetween, today: t.filterToday, last7Days: t.filterLast7Days, thisMonth: t.filterThisMonth, blank: t.filterBlank, notBlank: t.filterNotBlank };
      if (v.op === 'between') return `${v.value ?? ''} – ${v.valueTo ?? ''}`;
      return v.value ? `${ops[v.op].toLowerCase()} ${v.value}` : ops[v.op];
    }
    case 'set':
      return v.values.length > 3 ? `${v.values.slice(0, 3).join(', ')} +${v.values.length - 3}` : v.values.join(', ');
  }
}

/** One chip per active filter with a remove button, plus "Clear all filters". */
export function FilterChips() {
  const { grid } = useGridUi();
  const t = grid.locale;
  const filters = grid.config.columnFilters.filter((f) => isColumnFilterValue(f.value));
  const search = grid.config.globalFilter ?? '';
  if (filters.length === 0 && !search) return null;
  return (
    <div role="region" aria-label={t.activeFilters} className="flex flex-wrap items-center gap-1.5 border-b border-dg-border px-2 py-1.5 text-xs">
      {search ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-dg-hover px-2 py-0.5">
          {t.search}: “{search}”
          <button type="button" aria-label={t.clearSearch} className="rounded-full hover:text-dg-danger" onClick={() => grid.actions.setGlobalFilter('')}>
            <IconClose width={12} height={12} />
          </button>
        </span>
      ) : null}
      {filters.map((f) => (
        <span key={f.id} className="inline-flex items-center gap-1 rounded-full bg-dg-hover px-2 py-0.5">
          <strong className="font-semibold">{grid.getLabel(f.id)}</strong>
          {describeFilter(f.value as ColumnFilterValue, t)}
          <button
            type="button"
            aria-label={`${t.clearFilter} ${grid.getLabel(f.id)}`}
            className="rounded-full hover:text-dg-danger"
            onClick={() => grid.actions.setColumnFilter(f.id, undefined)}
          >
            <IconClose width={12} height={12} />
          </button>
        </span>
      ))}
      <button type="button" className="ms-1 rounded-dg px-1.5 py-0.5 text-dg-accent hover:bg-dg-hover" onClick={() => grid.actions.clearFilters()}>
        {t.clearAllFilters}
      </button>
    </div>
  );
}
