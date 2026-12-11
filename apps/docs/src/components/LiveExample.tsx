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
    <section className="not-prose gw-card my-8 overflow-hidden" aria-labelledby={id}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div className="flex items-baseline gap-2">
          <h3 id={id} className="text-sm font-bold text-heading">
            {title ?? 'Example'}
          </h3>
          {file ? <span className="font-mono text-xs text-fg-muted">{file}</span> : null}
        </div>
        <div role="tablist" aria-label="Example view" className="flex gap-1 rounded-[var(--radius-control)] border border-line p-0.5 text-xs">
          {(['preview', 'code'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 font-medium capitalize transition-colors ${tab === t ? 'bg-gw-blue-600 text-white' : 'text-fg-muted hover:text-heading'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {tab === 'preview' ? (
        <div className="bg-page p-3 sm:p-4">
          <ExampleFrame>
            <Example />
          </ExampleFrame>
        </div>
      ) : (
        <div className="px-4">
          <CodeBlock code={source} />
        </div>
      )}
    </section>
  );
}
