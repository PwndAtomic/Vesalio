import { installTouchGuard } from './mobile/touchGuard';
// Phones: a pinch must zoom the 3D window (the camera does that itself), never the whole page.
// iOS Safari ignores user-scalable=no, so its gesture events are cancelled here; every browser gets touch-action rules, and a two-finger move on the page is cancelled.
export function installGuards(): void {
  installTouchGuard();
  const stop = (e: Event): void => { if ((e.target as Element | null)?.closest?.('.viewer')) e.preventDefault(); };
  for (const name of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(name, stop, { passive: false });
  document.addEventListener('touchmove', (e: TouchEvent) => { if (e.touches.length > 1 && (e.target as Element | null)?.closest?.('.viewer')) e.preventDefault(); }, { passive: false });
  const s = document.createElement('style');
  s.textContent = 'html,body{touch-action:manipulation;overscroll-behavior:none}canvas.viewer-canvas{touch-action:none!important}';
  document.head.appendChild(s);
}
