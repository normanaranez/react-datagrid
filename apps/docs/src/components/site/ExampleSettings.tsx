import { themes, type ThemeName } from '@normanaranez/react-gridwise';
import { useDocsSettings, type DocsThemeName } from '../DocsSettings';

const label = (t: DocsThemeName) =>
  t === 'gridwise' ? 'GridWise' : t === 'antd' ? 'Ant Design' : t === 'shadcn' ? 'shadcn/ui' : t[0]!.toUpperCase() + t.slice(1);

const control =
  'h-9 rounded-[var(--radius-control)] border border-line bg-page px-2.5 text-sm text-heading transition-colors hover:bg-hover';

/** Grid theme preset and text direction for every example on the site. */
export function ExampleSettings({ showLabel = false }: { showLabel?: boolean }) {
  const settings = useDocsSettings();
  return (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-2 text-sm">
        <span className={showLabel ? 'text-fg-muted' : 'sr-only'}>Grid theme</span>
        <select
          aria-label="Grid theme for examples"
          value={settings.themeName}
          onChange={(e) => settings.setThemeName(e.target.value as DocsThemeName)}
          className={control}
        >
          {(['gridwise', ...(Object.keys(themes) as ThemeName[])] as DocsThemeName[]).map((t) => (
            <option key={t} value={t}>
              {label(t)}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        aria-pressed={settings.dir === 'rtl'}
        aria-label="Right-to-left examples"
        title="Show examples right-to-left"
        onClick={() => settings.setDir(settings.dir === 'rtl' ? 'ltr' : 'rtl')}
        className={`${control} font-mono text-xs`}
      >
        {settings.dir.toUpperCase()}
      </button>
    </div>
  );
}
