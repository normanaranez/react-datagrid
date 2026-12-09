import { IconArrowDown, IconArrowUp } from '../../components/Icons';

export function SortIndicator({ direction, index, multi }: { direction: false | 'asc' | 'desc'; index: number; multi: boolean }) {
  if (!direction) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-dg-accent" aria-hidden="true">
      {direction === 'asc' ? <IconArrowUp /> : <IconArrowDown />}
      {multi ? (
        <span className="min-w-3.5 rounded-full bg-dg-accent px-1 text-center text-[10px] leading-3.5 text-dg-accent-text">
          {index + 1}
        </span>
      ) : null}
    </span>
  );
}
