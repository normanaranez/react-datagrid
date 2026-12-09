'use client';
import { useLocale } from '../../i18n/LocaleProvider';
import type { TextFilterOp, TextFilterValue } from '../filterFns';
import { Field, inputClass, type FilterEditorProps } from './shared';

export function TextFilter({ value, onChange, label }: FilterEditorProps<TextFilterValue>) {
  const t = useLocale();
  const op = value?.op ?? 'contains';
  const ops: [TextFilterOp, string][] = [
    ['contains', t.filterContains],
    ['notContains', t.filterNotContains],
    ['equals', t.filterEquals],
    ['startsWith', t.filterStartsWith],
    ['endsWith', t.filterEndsWith],
    ['blank', t.filterBlank],
    ['notBlank', t.filterNotBlank],
  ];
  const needsValue = op !== 'blank' && op !== 'notBlank';
  return (
    <div className="flex flex-col gap-2">
      <Field label={t.filterOperator}>
        <select
          className={inputClass}
          value={op}
          aria-label={`${label} ${t.filterOperator}`}
          onChange={(e) => onChange({ kind: 'text', op: e.target.value as TextFilterOp, value: value?.value ?? '' })}
        >
          {ops.map(([o, l]) => (
            <option key={o} value={o}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      {needsValue ? (
        <Field label={t.filterValue}>
          <input
            className={inputClass}
            value={value?.value ?? ''}
            aria-label={`${label} ${t.filterValue}`}
            onChange={(e) => onChange({ kind: 'text', op, value: e.target.value })}
          />
        </Field>
      ) : null}
    </div>
  );
}
