'use client';
import type { ReactNode } from 'react';
import { useGridUi } from '../GridContext';

function Center({ children, label, busy }: { children: ReactNode; label: string; busy?: boolean }) {
  const { classNames } = useGridUi();
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={busy}
      aria-label={label}
      className={`pointer-events-none sticky start-0 flex w-full items-center justify-center p-8 text-dg-muted ${classNames.overlay ?? ''}`}
    >
      <div className="pointer-events-auto flex flex-col items-center gap-2 text-center">{children}</div>
    </div>
  );
}

export function Loading({ children }: { children?: ReactNode }) {
  const { grid } = useGridUi();
  return (
    <Center label={grid.locale.loading} busy>
      {children ?? grid.locale.loading}
    </Center>
  );
}

export function Empty({ children }: { children?: ReactNode }) {
  const { grid } = useGridUi();
  const filtered = grid.config.columnFilters.length > 0 || !!grid.config.globalFilter;
  const text = filtered ? grid.locale.noRowsFiltered : grid.locale.noRows;
  return (
    <Center label={text}>
      {children ?? (
        <>
          <span>{text}</span>
          {filtered ? (
            <button type="button" className="rounded-dg px-2 py-1 text-dg-accent hover:bg-dg-hover" onClick={() => grid.actions.clearFilters()}>
              {grid.locale.clearAllFilters}
            </button>
          ) : null}
        </>
      )}
    </Center>
  );
}

export function ErrorState({ error, retry, render }: { error: unknown; retry: () => void; render?: (error: unknown, retry: () => void) => ReactNode }) {
  const { grid } = useGridUi();
  return (
    <div role="alert" className="sticky start-0 flex w-full flex-col items-center justify-center gap-2 p-8 text-center">
      {render ? (
        render(error, retry)
      ) : (
        <>
          <span className="font-semibold text-dg-danger">{grid.locale.error}</span>
          {error instanceof Error ? <span className="text-xs text-dg-muted">{error.message}</span> : null}
          <button type="button" className="rounded-dg bg-dg-accent px-3 py-1 text-dg-accent-text" onClick={retry}>
            {grid.locale.retry}
          </button>
        </>
      )}
    </div>
  );
}
