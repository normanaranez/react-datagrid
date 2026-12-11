import { BMC_URL, SPONSOR_URL } from '../../brand/links';
import { CoffeeIcon, HeartIcon } from './Icons';

const pill =
  'group flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-3 text-sm font-medium text-heading transition-colors hover:bg-hover';
const icon = 'text-gw-blue-700 transition-transform group-hover:scale-110 dark:text-gw-mint-400';

/** Header link to GitHub Sponsors. The heart is mint (the logo's growth colour) in dark mode and blue in light mode. */
export function SponsorButton() {
  return (
    <a href={SPONSOR_URL} target="_blank" rel="noreferrer" className={pill}>
      <span className={icon}>
        <HeartIcon />
      </span>
      Sponsor
    </a>
  );
}

/** Header link to Buy Me a Coffee. The label shows on wide screens; narrower ones keep it for screen readers only. */
export function CoffeeButton() {
  return (
    <a href={BMC_URL} target="_blank" rel="noreferrer" className={pill} title="Buy me a coffee">
      <span className={icon}>
        <CoffeeIcon />
      </span>
      <span className="sr-only xl:not-sr-only">Buy me a coffee</span>
    </a>
  );
}
