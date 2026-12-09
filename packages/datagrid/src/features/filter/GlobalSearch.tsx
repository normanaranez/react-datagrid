'use client';
import { useEffect, useState } from 'react';
import { useDebouncedCallback } from '@tanstack/react-pacer';
import { useGridUi } from '../../components/GridContext';
import { IconClose, IconSearch } from '../../components/Icons';

/** Quick search across all columns, debounced so typing doesn't refilter on every key. */
export function GlobalSearch({ wait = 250 }: { wait?: number }) {
  const { grid, searchRef } = useGridUi();
  const current = grid.config.globalFilter ?? '';
  const [text, setText] = useState(current);
  useEffect(() => setText(current), [current]);
  const commit = useDebouncedCallback((v: string) => grid.actions.setGlobalFilter(v), { wait });

  return (
    <div className="relative flex items-center">
      <IconSearch className="pointer-events-none absolute start-2 text-dg-muted" />
      <input
        ref={searchRef}
        type="search"
        role="searchbox"
        aria-label={grid.locale.search}
        placeholder={grid.locale.searchPlaceholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          commit(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && text) {
            e.stopPropagation();
            setText('');
            grid.actions.setGlobalFilter('');
          }
        }}
        className="h-8 w-56 rounded-dg border border-dg-input-border bg-dg-input ps-7 pe-7 text-dg-text outline-none placeholder:text-dg-muted focus-visible:border-dg-accent [&::-webkit-search-cancel-button]:hidden"
      />
      {text ? (
        <button
          type="button"
          aria-label={grid.locale.clearSearch}
          onClick={() => {
            setText('');
            grid.actions.setGlobalFilter('');
            searchRef.current?.focus();
          }}
          className="absolute end-1.5 rounded p-0.5 text-dg-muted hover:bg-dg-hover"
        >
          <IconClose />
        </button>
      ) : null}
    </div>
  );
}
