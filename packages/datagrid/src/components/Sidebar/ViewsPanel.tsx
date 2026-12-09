'use client';
import { useState } from 'react';
import { useGridUi } from '../GridContext';
import { inputClass } from '../../features/filter/filters/shared';

/** Saved views: switch, save, save as new, rename, duplicate, delete and set default. */
export function ViewsPanel({ onApplied }: { onApplied?: () => void }) {
  const { grid } = useGridUi();
  const { views, locale: t } = grid;
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const active = views.activeView;

  const btn = 'rounded-dg px-1.5 py-0.5 text-xs hover:bg-dg-hover disabled:opacity-40';
  return (
    <div className="flex flex-col gap-3 p-2">
      <ul className="flex flex-col gap-1" aria-label={t.views}>
        {views.state.views.length === 0 ? <li className="px-1 text-dg-muted">{t.noView}</li> : null}
        {views.state.views.map((v) => {
          const isActive = v.id === views.state.activeViewId;
          const isDefault = v.id === views.state.defaultViewId;
          return (
            <li key={v.id} className={`flex flex-col gap-1 rounded-dg border px-2 py-1.5 ${isActive ? 'border-dg-accent' : 'border-dg-border'}`}>
              {renaming === v.id ? (
                <form
                  className="flex gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (renameText.trim()) views.rename(v.id, renameText.trim());
                    setRenaming(null);
                  }}
                >
                  <input autoFocus className={inputClass} aria-label={t.viewName} value={renameText} onChange={(e) => setRenameText(e.target.value)} />
                  <button type="submit" className={btn}>{t.apply}</button>
                </form>
              ) : (
                <button
                  type="button"
                  aria-current={isActive || undefined}
                  className="flex items-center gap-1.5 text-start font-medium"
                  onClick={() => {
                    views.apply(v.id);
                    onApplied?.();
                  }}
                >
                  <span className="truncate">{v.name}</span>
                  {isActive && views.modified ? (
                    <span className="size-2 rounded-full bg-dg-accent" role="img" aria-label={t.viewModified} title={t.viewModified} />
                  ) : null}
                  {v.readOnly ? <span className="rounded bg-dg-hover px-1 text-[10px] text-dg-muted">{t.builtIn}</span> : null}
                  {isDefault ? <span className="rounded bg-dg-hover px-1 text-[10px] text-dg-muted">{t.defaultView}</span> : null}
                </button>
              )}
              <div className="flex flex-wrap gap-0.5 text-dg-muted">
                {!v.readOnly ? (
                  <button type="button" className={btn} onClick={() => { setRenaming(v.id); setRenameText(v.name); }}>
                    {t.renameView}
                  </button>
                ) : null}
                <button type="button" className={btn} onClick={() => views.duplicate(v.id)}>{t.duplicateView}</button>
                <button type="button" className={btn} onClick={() => views.setDefault(isDefault ? null : v.id)} aria-pressed={isDefault}>
                  {t.setDefaultView}
                </button>
                {!v.readOnly ? (
                  <button type="button" className={`${btn} hover:text-dg-danger`} onClick={() => views.remove(v.id)}>{t.deleteView}</button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {active && !active.readOnly && views.modified ? (
        <button type="button" className="rounded-dg bg-dg-accent px-2 py-1 text-dg-accent-text" onClick={() => views.saveActive()}>
          {t.saveView} “{active.name}”
        </button>
      ) : null}
      <form
        className="flex gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          views.saveAsNew(newName.trim() || t.newViewName);
          setNewName('');
        }}
      >
        <input className={inputClass} aria-label={t.viewName} placeholder={t.newViewName} value={newName} onChange={(e) => setNewName(e.target.value)} />
        <button type="submit" className="shrink-0 rounded-dg border border-dg-input-border px-2 text-xs hover:bg-dg-hover">
          {t.saveAsNewView}
        </button>
      </form>
    </div>
  );
}
