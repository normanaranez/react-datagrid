'use client';
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { GridUiContext } from '../GridContext';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface PopoverProps {
  open: boolean;
  anchor: HTMLElement | null;
  onClose: () => void;
  /** Element to render into; must be inside the grid root so theme variables apply. */
  container: HTMLElement | null;
  children: ReactNode;
  className?: string;
  role?: 'dialog' | 'menu';
  label: string;
  placement?: 'bottom-start' | 'bottom-end';
  /** Focus the first focusable child on open (default true). */
  autoFocus?: boolean;
}

/**
 * A positioned popover that traps Tab focus, closes on Escape or outside
 * click, and returns focus to its anchor when it closes.
 */
export function Popover({
  open,
  anchor,
  onClose,
  container,
  children,
  className,
  role = 'dialog',
  label,
  placement = 'bottom-start',
  autoFocus = true,
}: PopoverProps) {
  // Every grid menu goes through here, so `classNames.menu` applies to all of them.
  const menuClass = useContext(GridUiContext)?.classNames.menu ?? '';
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useIsoLayoutEffect(() => {
    if (!open || !anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const el = ref.current;
      const w = el?.offsetWidth ?? 220;
      const h = el?.offsetHeight ?? 200;
      const rtl = getComputedStyle(anchor).direction === 'rtl';
      const alignEnd = placement === 'bottom-end' ? !rtl : rtl;
      let left = alignEnd ? r.right - w : r.left;
      let top = r.bottom + 4;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
      setPos({ top, left });
    };
    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, anchor, placement]);

  // Focus in on open, back to the anchor on close.
  useEffect(() => {
    if (!open) return;
    const previous = (document.activeElement as HTMLElement | null) ?? anchor;
    if (autoFocus) {
      const id = requestAnimationFrame(() => {
        const first = ref.current?.querySelector<HTMLElement>(FOCUSABLE);
        (first ?? ref.current)?.focus();
      });
      return () => {
        cancelAnimationFrame(id);
        (anchor ?? previous)?.focus?.();
      };
    }
    return () => (anchor ?? previous)?.focus?.();
  }, [open, anchor, autoFocus]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor?.contains(t)) return;
      onClose();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open, anchor, onClose]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (items.length === 0) return;
      const first = items[0] as HTMLElement;
      const last = items[items.length - 1] as HTMLElement;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [onClose],
  );

  if (!open || !container) return null;
  return createPortal(
    <div
      ref={ref}
      role={role}
      aria-label={label}
      aria-modal={role === 'dialog' ? false : undefined}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      // React events bubble through portals: without this, a click in a header's
      // menu or filter would also sort the column, and a press could start a drag.
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className={`fixed z-50 min-w-48 rounded-dg bg-dg-menu p-1 text-dg-text shadow-dg-menu outline-none ${menuClass} ${className ?? ''}`}
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
    >
      {children}
    </div>,
    container,
  );
}
