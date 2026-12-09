import { useState, type ComponentType } from 'react';
import { CodeBlock } from './CodeBlock';
import { ExampleFrame } from './DocsSettings';

/** A runnable example with its exact source code (imported with `?raw`). */
export function LiveExample({
  component: Example,
  source,
  title,
  file,
}: {
  component: ComponentType;
  source: string;
  title?: string;
  file?: string;
}) {
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const id = title?.toLowerCase().replace(/\W+/g, '-');
  return (
    <section className="not-prose my-6 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800" aria-labelledby={id}>
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-baseline gap-2">
          <h3 id={id} className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
            {title ?? 'Example'}
          </h3>
          {file ? <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{file}</span> : null}
        </div>
        <div role="tablist" aria-label="Example view" className="flex gap-1 text-xs">
          {(['preview', 'code'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-md px-2.5 py-1 capitalize ${tab === t ? 'bg-white font-semibold shadow-sm dark:bg-zinc-800' : 'text-zinc-600 dark:text-zinc-300'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {tab === 'preview' ? (
        <div className="p-3">
          <ExampleFrame>
            <Example />
          </ExampleFrame>
        </div>
      ) : (
        <div className="px-3">
          <CodeBlock code={source} />
        </div>
      )}
    </section>
  );
}
