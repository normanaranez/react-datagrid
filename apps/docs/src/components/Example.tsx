import { lazy, Suspense, useMemo, type ComponentType } from 'react';
import { LiveExample } from './LiveExample';

const modules = import.meta.glob<{ default: ComponentType }>('../examples/*.tsx');
const sources = import.meta.glob<string>('../examples/*.tsx', { query: '?raw', import: 'default', eager: true });

/** `<Example name="Pinning" title="…" />` renders examples/Pinning.tsx with its source. */
export function Example({ name, title }: { name: string; title?: string }) {
  const path = `../examples/${name}.tsx`;
  const load = modules[path];
  // One stable component per example, so re-renders don't remount the grid.
  const Wrapped = useMemo(() => {
    if (!load) return null;
    const Lazy = lazy(load);
    return function ExamplePreview() {
      return (
        <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-surface" role="status" aria-label="Loading example" />}>
          <Lazy />
        </Suspense>
      );
    };
  }, [load]);
  if (!Wrapped) return <p className="text-rose-600">Unknown example “{name}”.</p>;
  return <LiveExample title={title ?? name} file={`${name}.tsx`} component={Wrapped} source={sources[path] ?? ''} />;
}
