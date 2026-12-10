import type { SVGProps } from 'react';

const base = (props: SVGProps<SVGSVGElement>) => ({
  width: 14,
  height: 14,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
  ...props,
});

export const IconArrowUp = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M8 13V3M4 7l4-4 4 4" /></svg>
);
export const IconArrowDown = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M8 3v10M4 9l4 4 4-4" /></svg>
);
export const IconFilter = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2 3h12l-4.5 5.5V13l-3-1.5v-3z" /></svg>
);
export const IconMenu = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="8" cy="3.5" r=".6" /><circle cx="8" cy="8" r=".6" /><circle cx="8" cy="12.5" r=".6" /></svg>
);
export const IconGrip = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="6" cy="4" r=".5" /><circle cx="10" cy="4" r=".5" /><circle cx="6" cy="8" r=".5" /><circle cx="10" cy="8" r=".5" /><circle cx="6" cy="12" r=".5" /><circle cx="10" cy="12" r=".5" /></svg>
);
export const IconClose = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M4 4l8 8M12 4l-8 8" /></svg>
);
export const IconSearch = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></svg>
);
export const IconColumns = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><rect x="2" y="2.5" width="12" height="11" rx="1.5" /><path d="M6 2.5v11M10 2.5v11" /></svg>
);
export const IconDownload = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M3 13.5h10" /></svg>
);
export const IconUndo = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M5 3L2 6l3 3" /><path d="M2 6h7.5a4 4 0 010 8H7" /></svg>
);
export const IconRedo = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M11 3l3 3-3 3" /><path d="M14 6H6.5a4 4 0 000 8H9" /></svg>
);
export const IconKeyboard = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><rect x="1.5" y="4" width="13" height="8" rx="1.5" /><path d="M4 7h.01M6.5 7h.01M9 7h.01M11.5 7h.01M5 9.5h6" /></svg>
);
export const IconPin = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M6 2h4l-.5 4 2.5 2.5H4L6.5 6zM8 8.5V14" /></svg>
);
export const IconChevronRight = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M6 3.5L10.5 8 6 12.5" /></svg>
);
export const IconChevronDown = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M3.5 6L8 10.5 12.5 6" /></svg>
);
export const IconAlignLeft = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2.5 4h11M2.5 8h7M2.5 12h9" /></svg>
);
export const IconAlignCenter = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2.5 4h11M4.5 8h7M3.5 12h9" /></svg>
);
export const IconAlignRight = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2.5 4h11M6.5 8h7M4.5 12h9" /></svg>
);
export const IconViews = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2 4.5h12M2 8h12M2 11.5h7" /></svg>
);
export const IconGroup = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M2 3h12M4 7h10M4 11h10M2 3v8" /></svg>
);
