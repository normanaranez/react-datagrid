'use client';
import { useLocale } from '../../i18n/LocaleProvider';
import { LEGACY_NUMBER_OPS, type LegacyNumberFilterOp, type NumberFilterOp, type NumberFilterValue } from '../filterFns';
import { Field, inputClass, type FilterEditorProps } from './shared';

const toNum = (s: string): number | undefined => (s.trim() === '' ? undefined : Number(s));

export function NumberFilter({ value, onChange, label }: FilterEditorProps<NumberFilterValue>) {
  const t = useLocale();
  // A filter set from code may still use an old short name ('gte'): show it by its long name.
  const op: NumberFilterOp = LEGACY_NUMBER_OPS[value?.op as LegacyNumberFilterOp] ?? value?.op ?? 'equals';
  const ops: [NumberFilterOp, string][] = [
    ['equals', t.filterEquals],
    ['notEquals', t.filterNotEquals],
    ['lessThan', t.filterLessThan],
    ['lessThanOrEqual', t.filterLessThanOrEqual],
    ['greaterThan', t.filterGreaterThan],
    ['greaterThanOrEqual', t.filterGreaterThanOrEqual],
    ['between', t.filterBetween],
    ['blank', t.filterBlank],
    ['notBlank', t.filterNotBlank],
  ];
  const set = (patch: Partial<NumberFilterValue>) => {
    const next: NumberFilterValue = { kind: 'number', ...value, op, ...patch };
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-2">
      <Field label={t.filterOperator}>
        <select
          className={inputClass}
          value={op}
          aria-label={`${label} ${t.filterOperator}`}
          onChange={(e) => set({ op: e.target.value as NumberFilterOp })}
        >
          {ops.map(([o, l]) => (
            <option key={o} value={o}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      {op !== 'blank' && op !== 'notBlank' ? (
        <Field label={t.filterValue}>
          <input
            type="number"
            className={inputClass}
            value={value?.value ?? ''}
            aria-label={`${label} ${t.filterValue}`}
            onChange={(e) => set({ value: toNum(e.target.value) })}
          />
        </Field>
      ) : null}
      {op === 'between' ? (
        <Field label={t.filterValueTo}>
          <input
            type="number"
            className={inputClass}
            value={value?.valueTo ?? ''}
            aria-label={`${label} ${t.filterValueTo}`}
            onChange={(e) => set({ valueTo: toNum(e.target.value) })}
          />
        </Field>
      ) : null}
    </div>
  );
}
