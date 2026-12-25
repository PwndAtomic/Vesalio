// Zoom speed on a computer: the mouse wheel and the touchpad pinch each have their own speed, set in Settings (sliders under Quality).
// The values are saved with the other settings (zoomSpeed, pinchSpeed). Phones keep their own pinch feel, so nothing happens on a touch screen.
// It reaches the viewer through window.__vesalioEngine (scripts/web-patch8.mjs); the engine file itself is not changed.
/* eslint-disable @typescript-eslint/no-explicit-any */
export const DEFAULT_ZOOM = 3.6;
export const DEFAULT_PINCH = 3.6;

export function startZoomSettings(): void {
  if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
  let zoom = DEFAULT_ZOOM, pinch = DEFAULT_PINCH;
  let attached: HTMLElement | null = null;
  let busy = false;

  const read = (s?: Record<string, unknown> | null): void => {
    try {
      const o = s ?? (JSON.parse(localStorage.getItem('osteo.settings') || '{}') as Record<string, unknown>);
      const z = Number(o.zoomSpeed), p = Number(o.pinchSpeed);
      zoom = z > 0 ? Math.min(10, z) : DEFAULT_ZOOM;
      pinch = p > 0 ? Math.min(10, p) : DEFAULT_PINCH;
    } catch { /* keep the defaults */ }
  };

  const onWheel = (ev: WheelEvent): void => {
    // a touchpad pinch arrives as a wheel event with Ctrl held: scale it so that the pinch speed is what the slider says
    if (busy || !ev.ctrlKey || !attached) return;
    const k = pinch / zoom;
    if (Math.abs(k - 1) < 0.02) return;
    ev.stopImmediatePropagation();
    ev.preventDefault();
    busy = true;
    try {
      attached.dispatchEvent(new WheelEvent('wheel', { deltaX: ev.deltaX, deltaY: ev.deltaY * k, deltaMode: ev.deltaMode, ctrlKey: true, clientX: ev.clientX, clientY: ev.clientY, bubbles: true, cancelable: true }));
    } finally { busy = false; }
  };

  const apply = (): void => {
    const e = (window as any).__vesalioEngine;
    if (!e?.controls || !e.renderer?.domElement) return;
    e.controls.zoomSpeed = zoom;
    const el = e.renderer.domElement as HTMLElement;
    if (attached !== el) {
      attached?.removeEventListener('wheel', onWheel, true);
      el.addEventListener('wheel', onWheel, { capture: true, passive: false });
      attached = el;
    }
  };

  read();
  // changes made in Settings: setSettings is wrapped so that the new values apply at once
  const hook = (): void => {
    const api = (window as any).osteo;
    if (!api?.setSettings || api.__zoomHook) return;
    const orig = api.setSettings.bind(api);
    api.setSettings = async (patch: unknown) => { const r = await orig(patch); read(r as Record<string, unknown>); apply(); return r; };
    api.__zoomHook = true;
  };
  hook();
  window.setInterval(() => { hook(); apply(); }, 1500);
}
