import { useEffect, useState } from 'react';
import { useDocsSettings } from './DocsSettings';

let highlighterPromise: Promise<import('shiki').HighlighterGeneric<'tsx' | 'ts' | 'bash' | 'json' | 'css', 'github-light' | 'github-dark'>> | null = null;
function getHighlighter() {
  highlighterPromise ??= import('shiki').then(({ createHighlighter }) =>
    createHighlighter({ themes: ['github-light', 'github-dark'], langs: ['tsx', 'ts', 'bash', 'json', 'css'] }),
  );
  return highlighterPromise;
}

/** Syntax-highlighted code with a copy button. Shiki loads on first use. */
export function CodeBlock({ code, lang = 'tsx' }: { code: string; lang?: 'tsx' | 'ts' | 'bash' | 'json' | 'css' }) {
  const { colorMode } = useDocsSettings();
  const [html, setHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getHighlighter().then((h) => {
      if (!cancelled) setHtml(h.codeToHtml(code, { lang, theme: colorMode === 'dark' ? 'github-dark' : 'github-light' }));
    });
    return () => {
      cancelled = true;
    };
  }, [code, lang, colorMode]);

  return (
    <div className="group relative my-4 overflow-hidden rounded-lg border border-zinc-200 text-sm dark:border-zinc-800">
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="absolute end-2 top-2 z-10 rounded-md border border-zinc-300 bg-white/90 px-2 py-1 text-xs text-zinc-700 opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-200"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
      {html ? (
        <div className="overflow-auto [&>pre]:p-4" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre className="overflow-auto bg-zinc-50 p-4 dark:bg-zinc-900"><code>{code}</code></pre>
      )}
    </div>
  );
}
