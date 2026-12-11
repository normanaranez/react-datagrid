import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import { Example } from './Example';
import { InstallTabs } from './InstallTabs';
import { PropsTable } from './PropsTable';

/** Element overrides for MDX pages: internal links use the router. */
export const mdxComponents = {
  a: ({ href = '', ...props }: ComponentProps<'a'>) =>
    href.startsWith('/') ? <Link to={href} {...props} /> : <a href={href} target="_blank" rel="noreferrer" {...props} />,
  Example,
  InstallTabs,
  PropsTable,
  Callout,
  AdvancedBadge,
  Kbd,
};

/** Callout box for tips and pitfalls. */
export function Callout({ type = 'note', children }: { type?: 'note' | 'warning' | 'pitfall'; children: React.ReactNode }) {
  const styles = {
    note: 'border-blue-300 bg-blue-50 text-blue-950 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-100',
    warning: 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100',
    pitfall: 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100',
  };
  return (
    <div role="note" className={`my-4 rounded-lg border px-4 py-3 text-sm ${styles[type]}`}>
      {children}
    </div>
  );
}

export function AdvancedBadge() {
  return (
    <span className="ms-2 inline-block rounded bg-amber-100 px-2 py-0.5 align-middle text-xs font-semibold uppercase text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
      Advanced · Phase 2
    </span>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-b-2 border-line bg-surface px-1.5 py-0.5 font-mono text-xs text-heading">{children}</kbd>;
}
