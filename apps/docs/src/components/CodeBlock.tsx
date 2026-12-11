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
    <div className="group relative my-4 overflow-hidden rounded-2xl border border-line text-sm">
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="gw-glass absolute end-2 top-2 z-10 rounded-md border border-line px-2 py-1 text-xs font-medium text-heading opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
      {html ? (
        <div className="overflow-auto [&>pre]:p-4" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre className="overflow-auto bg-surface p-4"><code>{code}</code></pre>
      )}
    </div>
  );
}
