// Appearance settings: OLED black (on by default in the dark theme) and the view mode: compact, normal or roomy (saved as settings.oled and settings.density; settings.compact is kept in sync for older saves).
// They change classes on <html> (see polish2.css): compact, roomy and oled; OLED also paints the 3D background black through window.__vesalioEngine.
// Without OLED the 3D background takes the scene colour of the palette in theme/theme.ts (THEMES), so the viewer matches the panels around it.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { THEMES } from '../theme/theme';

const hexOf = (css: string): number => parseInt(css.replace('#', ''), 16);

export function startAppearance(): void {
  const root = document.documentElement;
  let oled = true;

  const apply = (s?: Record<string, unknown> | null): void => {
    let o = s;
    if (!o) { try { o = JSON.parse(localStorage.getItem('osteo.settings') || '{}') as Record<string, unknown>; } catch { o = {}; } }
    oled = o.oled !== false; // not set yet = on; only an explicit off turns it off
    const density = o.density === 'compact' || o.density === 'roomy' || o.density === 'normal' ? o.density : (o.compact ? 'compact' : 'normal'); // older saves only know compact
    root.classList.toggle('oled', oled);
    root.classList.toggle('compact', density === 'compact');
    root.classList.toggle('roomy', density === 'roomy');
  };

  // the 3D background follows: black in OLED mode (dark theme only), otherwise the scene colour of the palette
  const paint = (): void => {
    const e = (window as any).__vesalioEngine;
    const bg = e?.scene?.background;
    if (!bg || typeof bg.getHex !== 'function') return;
    const dark = root.getAttribute('data-theme') !== 'light';
    const want = oled && dark ? 0x000000 : hexOf(THEMES[dark ? 'dark' : 'light'].scene);
    if (bg.getHex() !== want) { bg.setHex(want); e.invalidate?.(); }
  };

  apply();
  const hook = (): void => {
    const api = (window as any).osteo;
    if (!api?.setSettings || api.__appearanceHook) return;
    const orig = api.setSettings.bind(api);
    api.setSettings = async (patch: unknown) => { const r = await orig(patch); apply(r as Record<string, unknown>); paint(); return r; };
    api.__appearanceHook = true;
  };
  hook();
  window.setInterval(() => { hook(); paint(); }, 1000);
}
