import type { ReactNode } from 'react';

export const inputClass =
  'h-8 w-full rounded-dg border border-dg-input-border bg-dg-input px-2 text-dg-text outline-none focus-visible:border-dg-accent';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-dg-muted">
      <span>{label}</span>
      {children}
    </label>
  );
}

export interface FilterEditorProps<TValue> {
  value: TValue | undefined;
  onChange: (value: TValue | undefined) => void;
  label: string;
}
