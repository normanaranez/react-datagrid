import { BMC_URL } from '../../brand/links';
import { HeartIcon } from './Icons';

/** Header sponsor link, to Buy Me a Coffee. The heart is mint (the logo's growth colour) in dark mode and blue in light mode. */
export function SponsorButton() {
  return (
    <a
      href={BMC_URL}
      target="_blank"
      rel="noreferrer"
      className="group flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-3 text-sm font-medium text-heading transition-colors hover:bg-hover"
    >
      <span className="text-gw-blue-700 transition-transform group-hover:scale-110 dark:text-gw-mint-400">
        <HeartIcon />
      </span>
      Sponsor
    </a>
  );
}
