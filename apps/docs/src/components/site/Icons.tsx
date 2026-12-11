const base = { width: 16, height: 16, 'aria-hidden': true, focusable: false } as const;

export const HeartIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="currentColor">
    <path d="M8 14.3 6.9 13.3C3 9.8.5 7.6.5 4.9.5 2.7 2.2 1 4.4 1c1.2 0 2.4.6 3.1 1.5h1C9.2 1.6 10.4 1 11.6 1c2.2 0 3.9 1.7 3.9 3.9 0 2.7-2.5 4.9-6.4 8.4z" />
  </svg>
);

export const CoffeeIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 6h9v4.5a3.5 3.5 0 0 1-3.5 3.5H6a3.5 3.5 0 0 1-3.5-3.5z" />
    <path d="M11.5 7h1a2 2 0 0 1 0 4h-1" />
    <path d="M5 1.5v2M8 1.5v2" />
  </svg>
);

export const SunIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="8" cy="8" r="3" />
    <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1" />
  </svg>
);

export const MoonIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
    <path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a6 6 0 1 0 7 7z" />
  </svg>
);

export const MonitorIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1.5" y="2.5" width="13" height="9" rx="1.5" />
    <path d="M5.5 14h5M8 11.5V14" />
  </svg>
);

export const MenuIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <path d="M2 4h12M2 8h12M2 12h12" />
  </svg>
);

export const CloseIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
  </svg>
);

export const SearchIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5 14 14" />
  </svg>
);

export const ArrowRightIcon = () => (
  <svg viewBox="0 0 16 16" {...base} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 8h10M9 4l4 4-4 4" />
  </svg>
);
