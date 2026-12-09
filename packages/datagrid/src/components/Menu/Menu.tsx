'use client';
import type { KeyboardEvent, ReactNode } from 'react';
import { Popover } from './Popover';

export interface MenuEntry {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Display string for the shortcut, e.g. `⌘⇧L`. */
  shortcut?: string;
  separatorBefore?: boolean;
  icon?: ReactNode;
  checked?: boolean;
}

/** Moves focus between menu items with the arrow, Home and End keys. */
export function onMenuKeyDown(e: KeyboardEvent<HTMLElement>) {
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])'));
  const i = items.indexOf(document.activeElement as HTMLElement);
  let next: HTMLElement | undefined;
  if (e.key === 'ArrowDown') next = items[(i + 1) % items.length];
  else if (e.key === 'ArrowUp') next = items[(i - 1 + items.length) % items.length];
  else if (e.key === 'Home') next = items[0];
  else if (e.key === 'End') next = items[items.length - 1];
  if (next) {
    e.preventDefault();
    next.focus();
  }
}

export function MenuList({ items, onClose, label }: { items: MenuEntry[]; onClose: () => void; label: string }) {
  return (
    <div role="none" onKeyDown={onMenuKeyDown} aria-label={label} className="flex flex-col">
      {items.map((item) => (
        <div key={item.id} role="none">
          {item.separatorBefore ? <div role="separator" className="my-1 h-px bg-dg-border" /> : null}
          <button
            type="button"
            role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={item.checked}
            aria-disabled={item.disabled || undefined}
            disabled={item.disabled}
            onClick={() => {
              item.onSelect();
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-dg px-2 py-1.5 text-start hover:bg-dg-hover focus-visible:bg-dg-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="flex w-4 justify-center text-dg-muted">{item.icon}</span>
            <span className="flex-1 whitespace-nowrap">{item.label}</span>
            {item.shortcut ? <kbd className="ms-4 font-dg text-xs text-dg-muted">{item.shortcut}</kbd> : null}
          </button>
        </div>
      ))}
    </div>
  );
}

export function Menu(props: {
  open: boolean;
  anchor: HTMLElement | null;
  container: HTMLElement | null;
  onClose: () => void;
  items: MenuEntry[];
  label: string;
  placement?: 'bottom-start' | 'bottom-end';
}) {
  return (
    <Popover
      open={props.open}
      anchor={props.anchor}
      container={props.container}
      onClose={props.onClose}
      role="menu"
      label={props.label}
      {...(props.placement ? { placement: props.placement } : {})}
    >
      <MenuList items={props.items} onClose={props.onClose} label={props.label} />
    </Popover>
  );
}
