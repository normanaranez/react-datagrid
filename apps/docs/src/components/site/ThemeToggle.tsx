import { useDocsSettings, type ColorPreference } from '../DocsSettings';
import { MonitorIcon, MoonIcon, SunIcon } from './Icons';

const NEXT: Record<ColorPreference, ColorPreference> = { system: 'light', light: 'dark', dark: 'system' };
const ICON = { system: MonitorIcon, light: SunIcon, dark: MoonIcon };

/** Cycles system → light → dark. The name says the current choice, so screen readers hear the state. */
export function ThemeToggle() {
  const { colorPreference, setColorPreference } = useDocsSettings();
  const Icon = ICON[colorPreference];
  return (
    <button
      type="button"
      aria-label={`Color theme: ${colorPreference}`}
      title={`Theme: ${colorPreference} (click for ${NEXT[colorPreference]})`}
      onClick={() => setColorPreference(NEXT[colorPreference])}
      className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-line text-heading transition-colors hover:bg-hover"
    >
      <Icon />
    </button>
  );
}
