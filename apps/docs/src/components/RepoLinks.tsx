import { useEffect, useState } from 'react';

export const NPM_PACKAGE = '@normanaranez/react-gridwise';
/** Earlier name of the package; its downloads still count towards the total. */
const FORMER_PACKAGES = ['@normanaranez/react-datagrid'];
export const GITHUB_REPO = 'normanaranez/react-gridwise';

const NPM_URL = `https://www.npmjs.com/package/${NPM_PACKAGE}`;
const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;
const CACHE_KEY = 'docs:repo-stats';
const CACHE_MS = 60 * 60 * 1000;

interface Stats {
  downloads?: number;
  stars?: number;
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en-US');

async function weeklyDownloads(name: string, signal: AbortSignal): Promise<number | undefined> {
  const res = await fetch(`https://api.npmjs.org/downloads/point/last-week/${name}`, { signal });
  if (!res.ok) return undefined; // npm has no stats yet for brand-new packages
  const body = (await res.json()) as { downloads?: unknown };
  return typeof body.downloads === 'number' ? body.downloads : undefined;
}

async function loadStats(signal: AbortSignal): Promise<Stats> {
  const [downloads, stars] = await Promise.all([
    Promise.all([NPM_PACKAGE, ...FORMER_PACKAGES].map((n) => weeklyDownloads(n, signal).catch(() => undefined))).then((counts) =>
      counts.some((c) => c !== undefined) ? counts.reduce<number>((a, c) => a + (c ?? 0), 0) : undefined,
    ),
    fetch(`https://api.github.com/repos/${GITHUB_REPO}`, { signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ stargazers_count?: unknown }>) : undefined))
      .then((b) => (typeof b?.stargazers_count === 'number' ? b.stargazers_count : undefined))
      .catch(() => undefined),
  ]);
  return { downloads, stars };
}

/** Download and star counts, cached for an hour per browser session (GitHub allows 60 requests an hour). */
function useRepoStats(): Stats {
  const [stats, setStats] = useState<Stats>(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? 'null') as { at: number; stats: Stats } | null;
      return cached && Date.now() - cached.at < CACHE_MS ? cached.stats : {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    if (stats.downloads !== undefined || stats.stars !== undefined) return;
    const controller = new AbortController();
    loadStats(controller.signal).then((s) => {
      if (controller.signal.aborted) return;
      setStats(s);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), stats: s }));
      } catch {
        // storage unavailable: refetch next time
      }
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return stats;
}

// Single-colour marks: the site only uses colours from the GridWise logo.
export const NpmIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" fill="currentColor">
    <path fillRule="evenodd" d="M0 0h16v16H0zM3 3v10h5V5.5h2.5V13H13V3z" />
  </svg>
);

export const GithubIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" fill="currentColor">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
  </svg>
);

export const StarIcon = () => (
  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false" fill="currentColor">
    <path d="M8 .25a.75.75 0 01.67.42l1.88 3.81 4.2.61a.75.75 0 01.42 1.28l-3.04 2.96.72 4.19a.75.75 0 01-1.09.79L8 12.33l-3.76 1.98a.75.75 0 01-1.09-.79l.72-4.19L.83 6.37a.75.75 0 01.42-1.28l4.2-.61L7.33.67A.75.75 0 018 .25z" />
  </svg>
);

const linkClass =
  'flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-2.5 text-heading transition-colors hover:bg-hover';
const countClass = 'tabular-nums text-xs text-fg-muted';

/** Header links to the npm package and the GitHub repo, with weekly downloads and stars. */
export function RepoLinks() {
  const { downloads, stars } = useRepoStats();
  return (
    <div className="flex items-center gap-2">
      {/* The accessible name is built from the visible text plus hidden words, so it always contains what's on screen. */}
      <a
        href={NPM_URL}
        target="_blank"
        rel="noreferrer"
        className={linkClass}
        title={downloads === undefined ? 'npm package' : `${full.format(downloads)} downloads last week`}
      >
        <NpmIcon />
        <span className="sr-only">npm package{downloads !== undefined ? ', ' : ''}</span>
        {downloads !== undefined ? (
          <span className={countClass}>
            {compact.format(downloads)}
            <span className="sr-only"> downloads last week</span>
          </span>
        ) : null}
      </a>
      <a
        href={GITHUB_URL}
        target="_blank"
        rel="noreferrer"
        className={linkClass}
        title={stars === undefined ? 'GitHub repository' : `${full.format(stars)} stars on GitHub`}
      >
        <GithubIcon />
        <span className="sr-only">GitHub repository{stars !== undefined ? ', ' : ''}</span>
        {stars !== undefined ? (
          <span className={`flex items-center gap-0.5 ${countClass}`}>
            <StarIcon />
            {compact.format(stars)}
            <span className="sr-only"> stars</span>
          </span>
        ) : null}
      </a>
    </div>
  );
}
