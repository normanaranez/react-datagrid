import { Link } from 'react-router';
import QuickStart from '../../examples/QuickStart';
import source from '../../examples/QuickStart.tsx?raw';
import { CodeBlock } from '../CodeBlock';
import { ExampleFrame } from '../DocsSettings';
import { ArrowRightIcon } from '../site/Icons';
import { Reveal } from './Reveal';

/** The code on the left is the exact file that renders the grid on the right. */
export function CodeToResult() {
  return (
    <section className="ov-section" aria-labelledby="code">
      <div className="ov-container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="ov-eyebrow">From code to grid</p>
          <h2 id="code" className="ov-h2 mt-3">
            A few lines in, <span className="gw-gradient-text">a full grid out</span>
          </h2>
          <p className="ov-lead mt-4">
            Columns and rows in, and you get sorting, filters, resizing, reordering, selection, export and keyboard navigation by default.
          </p>
        </Reveal>
        <div className="mt-12 grid items-stretch gap-5 lg:grid-cols-2">
          <Reveal className="gw-card flex min-w-0 flex-col overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
              <span className="size-2.5 rounded-full bg-gw-blue-500" aria-hidden />
              <span className="size-2.5 rounded-full bg-gw-blue-800" aria-hidden />
              <span className="size-2.5 rounded-full bg-gw-mint-500" aria-hidden />
              <span className="ms-2 font-mono text-xs text-fg-muted">Team.tsx</span>
            </div>
            <div className="min-h-0 flex-1 px-3 [&>div]:my-3 [&>div]:border-0">
              <CodeBlock code={source.trim()} />
            </div>
          </Reveal>
          <Reveal delay={1} className="gw-card flex min-w-0 flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="font-mono text-xs text-fg-muted">Result</span>
              <Link to="/getting-started" className="flex items-center gap-1 text-xs font-semibold text-link">
                Full guide <ArrowRightIcon />
              </Link>
            </div>
            <div className="flex-1 p-4">
              <ExampleFrame>
                <QuickStart />
              </ExampleFrame>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
