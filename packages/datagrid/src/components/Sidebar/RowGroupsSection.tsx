'use client';
import { useGridUi } from '../GridContext';
import { IconArrowDown, IconArrowUp, IconClose } from '../Icons';

const iconButton = 'rounded p-0.5 text-dg-muted hover:bg-dg-hover hover:text-dg-text disabled:opacity-30 disabled:hover:bg-transparent';

/** Grouped columns in order, with keyboard-friendly reorder and remove buttons. */
export function RowGroupsSection() {
  const { grid } = useGridUi();
  const t = grid.locale;
  const grouping = grid.config.grouping ?? [];
  const move = (i: number, delta: -1 | 1) => {
    const next = [...grouping];
    const j = i + delta;
    [next[i], next[j]] = [next[j]!, next[i]!];
    grid.actions.setGrouping(next);
  };
  return (
    <section role="region" aria-label={t.rowGroups} className="rounded-dg border border-dg-border p-2 text-xs">
      <h3 className="mb-1.5 font-semibold">{t.rowGroups}</h3>
      {grouping.length === 0 ? (
        <p className="text-dg-muted">{t.groupPanelPlaceholder}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {grouping.map((id, i) => {
            const label = grid.getLabel(id);
            return (
              <li key={id} className="flex items-center gap-1 rounded-dg border border-dg-border bg-dg-header px-2 py-1">
                <span className="text-dg-muted tabular-nums">{i + 1}.</span>
                <span className="flex-1 truncate">{label}</span>
                <button type="button" aria-label={t.moveGroupUp} className={iconButton} disabled={i === 0} onClick={() => move(i, -1)}>
                  <IconArrowUp width={12} height={12} />
                </button>
                <button type="button" aria-label={t.moveGroupDown} className={iconButton} disabled={i === grouping.length - 1} onClick={() => move(i, 1)}>
                  <IconArrowDown width={12} height={12} />
                </button>
                <button
                  type="button"
                  aria-label={`${t.ungroup} ${label}`}
                  className={`${iconButton} hover:text-dg-danger`}
                  onClick={() => grid.actions.setGrouping(grouping.filter((g) => g !== id))}
                >
                  <IconClose width={12} height={12} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
