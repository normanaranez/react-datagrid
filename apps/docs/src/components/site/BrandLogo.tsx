import { NavLink } from 'react-router';

const BASE = import.meta.env.BASE_URL;

/** The GridWise wordmark, linking home. Navy lettering in light mode, white lettering in dark mode. */
export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <NavLink to="/" aria-label="GridWise home" className={`flex shrink-0 items-center rounded-md ${className}`}>
      <img src={`${BASE}brand/wordmark-light.png`} alt="" width={136} height={28} className="h-7 w-auto dark:hidden" />
      <img src={`${BASE}brand/wordmark-dark.png`} alt="" width={136} height={28} className="hidden h-7 w-auto dark:block" />
    </NavLink>
  );
}
