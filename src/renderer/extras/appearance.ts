// Appearance settings: OLED black (on by default in the dark theme), the view mode (compact or roomy, saved as settings.density; settings.compact is kept in sync for older saves) and the warm light variant
// (localStorage osteo.ui.warm = 1; there is no switch for it in Settings yet). They change classes on <html> (see calm.css and polish2.css): compact, roomy, oled and vs-warm;
// OLED and warm light also paint the 3D background (the viewer) through window.__vesalioEngine: OLED #0B0B0C, warm light #EBE9E5. On the phone in the light theme the viewer is a slightly darker grey (#E6E8EB, see phoneUx.css).
// Without them the 3D background takes the scene colour of the palette in theme/theme.ts (THEMES), so the viewer matches the panels around it.
// It also starts the focus mode (extras/focusMode.ts, Shift+F), the placement of the bottom toolbar (extras/toolbarPlace.ts), the rotation around the middle of the body (extras/orbitPivot.ts),
// the phone extras (extras/phoneUx.ts) and puts the real cache size and a complete "Clear cache" on the website (extras/cacheTools.ts).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { THEMES } from '../theme/theme';
import { startFocusMode } from './focusMode';
import { startToolbarPlace } from './toolbarPlace';
import { startOrbitPivot } from './orbitPivot';
import { startPhoneUx } from './phoneUx';
import { wrapCacheApi } from './cacheTools';

const hexOf = (css: string): number => parseInt(css.replace('#', ''), 16);
const OLED_VIEWER = 0x0b0b0c;
const WARM_VIEWER = 0xebe9e5;
const PHONE_LIGHT_VIEWER = 0xe6e8eb;

export function startAppearance(): void {
  const root = document.documentElement;
  let oled = true;
  let warm = false;

  const apply = (s?: Record<string, unknown> | null): void => {
    let o = s;
    if (!o) { try { o = JSON.parse(localStorage.getItem('osteo.settings') || '{}') as Record<string, unknown>; } catch { o = {}; } }
    oled = o.oled !== false; // not set yet = on; only an explicit off turns it off
    try { warm = localStorage.getItem('osteo.ui.warm') === '1'; } catch { warm = false; }
    const density = o.density === 'compact' || o.density === 'roomy' || o.density === 'normal' ? o.density : (o.compact ? 'compact' : 'normal'); // older saves only know compact
    root.classList.toggle('oled', oled);
    root.classList.toggle('vs-warm', warm);
    root.classList.toggle('compact', density === 'compact');
    root.classList.toggle('roomy', density === 'roomy');
  };

  // the 3D background follows: OLED in the dark theme, warm in the light theme when asked for, otherwise the scene colour of the palette
  const paint = (): void => {
    const e = (window as any).__vesalioEngine;
    const bg = e?.scene?.background;
    if (!bg || typeof bg.getHex !== 'function') return;
    const dark = root.getAttribute('data-theme') !== 'light';
    const phone = !!document.querySelector('.app.phone');
    const want = dark ? (oled ? OLED_VIEWER : hexOf(THEMES.dark.scene)) : (warm ? WARM_VIEWER : phone ? PHONE_LIGHT_VIEWER : hexOf(THEMES.light.scene));
    if (bg.getHex() !== want) { bg.setHex(want); e.invalidate?.(); }
  };

  apply();
  startFocusMode();
  startToolbarPlace();
  startOrbitPivot();
  startPhoneUx();
  const hook = (): void => {
    const api = (window as any).osteo;
    if (!api) return;
    wrapCacheApi(api);
    if (!api.setSettings || api.__appearanceHook) return;
    const orig = api.setSettings.bind(api);
    api.setSettings = async (patch: unknown) => { const r = await orig(patch); apply(r as Record<string, unknown>); paint(); return r; };
    api.__appearanceHook = true;
  };
  hook();
  window.setInterval(() => { hook(); paint(); }, 1000);
}
