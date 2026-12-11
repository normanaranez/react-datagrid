'use client';
import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/LocaleProvider';
import type { SetFilterValue } from '../filterFns';
import { inputClass, type FilterEditorProps } from './shared';

export interface SetFilterProps extends FilterEditorProps<SetFilterValue> {
  /** Distinct values: an array (client data) or a loader (server data). */
  options: string[] | ((signal: AbortSignal) => Promise<string[]> | string[]);
}

export function SetFilter({ value, onChange, label, options }: SetFilterProps) {
  const t = useLocale();
  const [all, setAll] = useState<string[]>(Array.isArray(options) ? options : []);
  const [loading, setLoading] = useState(!Array.isArray(options));
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (Array.isArray(options)) {
      setAll(options);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setLoading(true);
    Promise.resolve(options(controller.signal)).then(
      (v) => {
        if (!cancelled) {
          setAll(v);
          setLoading(false);
        }
      },
      () => !cancelled && setLoading(false),
    );
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [options]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? all.filter((v) => v.toLowerCase().includes(q)) : all;
  }, [all, search]);

  // No filter value means everything is selected.
  const selected = new Set(value?.values ?? all);
  const allShownSelected = shown.length > 0 && shown.every((v) => selected.has(v));
  const commit = (next: Set<string>) =>
    onChange(next.size === all.length ? undefined : { kind: 'set', values: all.filter((v) => next.has(v)) });

  return (
    <div className="flex flex-col gap-2">
      <input
        className={inputClass}
        placeholder={t.filterSearchValues}
        aria-label={`${label} ${t.filterSearchValues}`}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="max-h-56 overflow-auto" role="group" aria-label={label} aria-busy={loading}>
        {loading ? (
          <div className="p-2 text-dg-muted">{t.loading}</div>
        ) : (
          <>
            <label className="flex items-center gap-2 rounded-dg px-1 py-1 hover:bg-dg-hover">
              <input
                type="checkbox"
                checked={allShownSelected}
                onChange={() => {
                  const next = new Set(selected);
                  for (const v of shown) {
                    if (allShownSelected) next.delete(v);
                    else next.add(v);
                  }
                  commit(next);
                }}
              />
              <span>{t.filterSelectAll}</span>
            </label>
            {shown.map((v) => (
              <label key={v} className="flex items-center gap-2 rounded-dg px-1 py-1 hover:bg-dg-hover">
                <input
                  type="checkbox"
                  checked={selected.has(v)}
                  onChange={() => {
                    const next = new Set(selected);
                    if (next.has(v)) next.delete(v);
                    else next.add(v);
                    commit(next);
                  }}
                />
                <span className="truncate">{v === '' ? `(${t.filterBlank})` : v}</span>
              </label>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
