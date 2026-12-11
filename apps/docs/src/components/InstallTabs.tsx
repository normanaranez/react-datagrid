import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { NPM_PACKAGE } from './RepoLinks';

const MANAGERS = [
  { id: 'npm', command: 'npm install' },
  { id: 'pnpm', command: 'pnpm add' },
  { id: 'yarn', command: 'yarn add' },
  { id: 'bun', command: 'bun add' },
] as const;
type Manager = (typeof MANAGERS)[number]['id'];

const KEY = 'docs:pm';
const EVENT = 'docs:pm-change';

function storedManager(): Manager {
  try {
    const v = localStorage.getItem(KEY);
    return MANAGERS.some((m) => m.id === v) ? (v as Manager) : 'npm';
  } catch {
    return 'npm';
  }
}

/**
 * Install command with npm / pnpm / yarn / bun tabs and a copy button.
 * The choice is remembered and shared by every instance on the site.
 */
export function InstallTabs({ pkg = NPM_PACKAGE, className = '' }: { pkg?: string; className?: string }) {
  const [pm, setPm] = useState<Manager>(storedManager);
  const [copied, setCopied] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const uid = useId();

  useEffect(() => {
    const sync = () => setPm(storedManager());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const choose = (id: Manager) => {
    setPm(id);
    try {
      localStorage.setItem(KEY, id);
    } catch {
      // private mode: the choice just isn't remembered
    }
    window.dispatchEvent(new Event(EVENT));
  };

  // Arrow keys move between tabs (WAI-ARIA tabs pattern, automatic activation).
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? MANAGERS.length - 1 : (i + delta + MANAGERS.length) % MANAGERS.length;
    if (!delta && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    choose(MANAGERS[to]!.id);
    tabs.current[to]?.focus();
  };

  const command = `${MANAGERS.find((m) => m.id === pm)!.command} ${pkg}`;

  return (
    <div className={`not-prose gw-card overflow-hidden ${className}`}>
      <div role="tablist" aria-label="Package manager" className="flex gap-1 border-b border-line px-2 pt-2">
        {MANAGERS.map((m, i) => (
          <button
            key={m.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${uid}-tab-${m.id}`}
            aria-selected={pm === m.id}
            aria-controls={`${uid}-panel`}
            tabIndex={pm === m.id ? 0 : -1}
            onClick={() => choose(m.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`-mb-px border-b-2 px-3 py-2 font-mono text-xs font-medium transition-colors ${
              pm === m.id ? 'border-gw-blue-500 text-heading' : 'border-transparent text-fg-muted hover:text-heading'
            }`}
          >
            {m.id}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${pm}`} className="flex items-center gap-3 px-4 py-3">
        <code className="min-w-0 flex-1 overflow-x-auto font-mono text-sm whitespace-nowrap text-heading">
          <span aria-hidden className="me-2 text-gw-blue-700 select-none dark:text-gw-mint-400">
            $
          </span>
          {command}
        </code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(command).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="shrink-0 rounded-md border border-line px-2.5 py-1 text-xs font-medium text-heading transition-colors hover:bg-hover"
        >
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );
}
