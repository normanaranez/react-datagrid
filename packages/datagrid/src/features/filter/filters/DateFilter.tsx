'use client';
import { useLocale } from '../../i18n/LocaleProvider';
import type { DateFilterOp, DateFilterValue } from '../filterFns';
import { Field, inputClass, type FilterEditorProps } from './shared';

const PRESETS: DateFilterOp[] = ['today', 'last7Days', 'thisMonth'];

export function DateFilter({ value, onChange, label }: FilterEditorProps<DateFilterValue>) {
  const t = useLocale();
  const op = value?.op ?? 'on';
  const ops: [DateFilterOp, string][] = [
    ['on', t.filterOn],
    ['before', t.filterBefore],
    ['after', t.filterAfter],
    ['between', t.filterBetween],
    ['today', t.filterToday],
    ['last7Days', t.filterLast7Days],
    ['thisMonth', t.filterThisMonth],
    ['blank', t.filterBlank],
    ['notBlank', t.filterNotBlank],
  ];
  const set = (patch: Partial<DateFilterValue>) => onChange({ kind: 'date', op, ...value, ...patch });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={op === p}
            onClick={() => onChange({ kind: 'date', op: p })}
            className={`rounded-dg border px-2 py-0.5 text-xs ${op === p ? 'border-dg-accent bg-dg-accent text-dg-accent-text' : 'border-dg-input-border'}`}
          >
            {ops.find(([o]) => o === p)?.[1]}
          </button>
        ))}
      </div>
      <Field label={t.filterOperator}>
        <select
          className={inputClass}
          value={op}
          aria-label={`${label} ${t.filterOperator}`}
          onChange={(e) => set({ op: e.target.value as DateFilterOp })}
        >
          {ops.map(([o, l]) => (
            <option key={o} value={o}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      {!PRESETS.includes(op) && op !== 'blank' && op !== 'notBlank' ? (
        <Field label={t.filterValue}>
          <input
            type="date"
            className={inputClass}
            value={value?.value ?? ''}
            aria-label={`${label} ${t.filterValue}`}
            onChange={(e) => set({ value: e.target.value || undefined })}
          />
        </Field>
      ) : null}
      {op === 'between' ? (
        <Field label={t.filterValueTo}>
          <input
            type="date"
            className={inputClass}
            value={value?.valueTo ?? ''}
            aria-label={`${label} ${t.filterValueTo}`}
            onChange={(e) => set({ valueTo: e.target.value || undefined })}
          />
        </Field>
      ) : null}
    </div>
  );
}
