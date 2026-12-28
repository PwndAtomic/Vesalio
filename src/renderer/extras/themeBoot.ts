// Two things at startup (called from main.tsx, before the app reads its settings):
// 1. Once per device: the theme is set to "system", so the app follows the light or dark setting of the phone or computer. The choice in Settings stays after that.
// 2. The accent colour is forced on every element with one style rule. Some style sheets define their own --accent lower in the page,
//    which hid the colour that applyTheme() sets on <html>; a rule with !important wins over all of them.
import { ACCENTS, type AccentId } from '../theme/theme';

const KEY = 'osteo.settings';

function read(): Record<string, unknown> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, unknown>; } catch { return {}; }
}

function migrateTheme(): void {
  try {
    if (localStorage.getItem('osteo.themev2')) return;
    localStorage.setItem('osteo.themev2', '1');
    localStorage.setItem(KEY, JSON.stringify({ ...read(), theme: 'system' }));
  } catch { /* storage not available: the default stays */ }
}

function paintAccent(s?: Record<string, unknown> | null): void {
  const o = s ?? read();
  const id = (typeof o.accent === 'string' && o.accent in ACCENTS ? o.accent : 'coral') as AccentId;
  const mode = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  const hex = ACCENTS[id][mode];
  const css = `html, html * { --accent: ${hex} !important; --accent-soft: ${hex}${mode === 'dark' ? '2e' : '1f'} !important; }`;
  let el = document.getElementById('accent-override') as HTMLStyleElement | null;
  if (!el) { el = document.createElement('style'); el.id = 'accent-override'; document.head.appendChild(el); }
  if (el.textContent !== css) el.textContent = css;
}

export function startThemeBoot(): void {
  migrateTheme();
  paintAccent();
  // a change of theme (dark / light / system) changes which shade of the accent is used
  new MutationObserver(() => paintAccent()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // a change of accent in Settings goes through setSettings
  const hook = (): void => {
    const api = (window as unknown as { osteo?: { setSettings?: (p: unknown) => Promise<unknown>; __accentHook?: boolean } }).osteo;
    if (!api?.setSettings || api.__accentHook) return;
    const orig = api.setSettings.bind(api);
    api.setSettings = async (patch: unknown) => { const r = await orig(patch); paintAccent(r as Record<string, unknown>); return r; };
    api.__accentHook = true;
  };
  hook();
  window.setInterval(() => { hook(); paintAccent(); }, 1000);
}
