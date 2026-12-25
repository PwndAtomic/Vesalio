// Appearance settings: OLED black (on by default in the dark theme) and compact layout (two switches in Settings, saved as settings.oled and settings.compact).
// They change classes on <html> (see polish2.css); OLED also paints the 3D background black through window.__vesalioEngine.
/* eslint-disable @typescript-eslint/no-explicit-any */
export function startAppearance(): void {
  const root = document.documentElement;
  let oled = true;
  let painted = false;

  const apply = (s?: Record<string, unknown> | null): void => {
    let o = s;
    if (!o) { try { o = JSON.parse(localStorage.getItem('osteo.settings') || '{}') as Record<string, unknown>; } catch { o = {}; } }
    oled = o.oled !== false; // not set yet = on; only an explicit off turns it off
    root.classList.toggle('oled', oled);
    root.classList.toggle('compact', !!o.compact);
  };

  // the 3D background follows: black in OLED mode (dark theme only), and back to the normal colour when it is switched off
  const paint = (): void => {
    const e = (window as any).__vesalioEngine;
    const bg = e?.scene?.background;
    if (!bg || typeof bg.getHex !== 'function') return;
    const dark = root.getAttribute('data-theme') !== 'light';
    if (oled && dark) {
      if (bg.getHex() !== 0) { bg.setHex(0x000000); e.invalidate?.(); }
      painted = true;
    } else if (painted) {
      bg.setHex(dark ? 0x1a1d22 : 0xe8eaed); e.invalidate?.(); painted = false;
    }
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
