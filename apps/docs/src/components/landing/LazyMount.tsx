import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Renders its children only once they come near the viewport, so the landing page's
 * many live grids don't all mount (and cost CPU) on first load.
 */
export function LazyMount({ height, label, children }: { height: number; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setMounted(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setMounted(true);
          io.disconnect();
        }
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ minHeight: height }}>
      {mounted ? children : <div className="ov-skeleton" style={{ height }} role="status" aria-label={`Loading ${label}`} />}
    </div>
  );
}
