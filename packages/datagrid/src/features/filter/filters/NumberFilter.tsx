'use client';
import { useLocale } from '../../i18n/LocaleProvider';
import type { NumberFilterOp, NumberFilterValue } from '../filterFns';
import { Field, inputClass, type FilterEditorProps } from './shared';

const toNum = (s: string): number | undefined => (s.trim() === '' ? undefined : Number(s));

export function NumberFilter({ value, onChange, label }: FilterEditorProps<NumberFilterValue>) {
  const t = useLocale();
  const op = value?.op ?? 'eq';
  const ops: [NumberFilterOp, string][] = [
    ['eq', t.filterEquals],
    ['ne', t.filterNotEquals],
    ['lt', t.filterLessThan],
    ['lte', t.filterLessThanOrEqual],
    ['gt', t.filterGreaterThan],
    ['gte', t.filterGreaterThanOrEqual],
    ['between', t.filterBetween],
    ['blank', t.filterBlank],
  ];
  const set = (patch: Partial<NumberFilterValue>) => {
    const next: NumberFilterValue = { kind: 'number', op, ...value, ...patch };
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
      {op !== 'blank' ? (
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
