// Gestures on the 3D view that the viewer itself does not have: double tap and long press. Turning, panning and pinching stay with the viewer.
// The listeners only watch (they never stop an event), so the viewer keeps working as before.
import { buzz } from './haptics';

export interface GestureHandlers { onDouble: () => void; onLong: (x: number, y: number) => void }

export function attachGestures(el: HTMLElement, h: GestureHandlers): () => void {
  const down = new Set<number>();
  let timer = 0, t0 = 0, x0 = 0, y0 = 0, moved = false, long = false, lastTap = 0, lastX = 0, lastY = 0;
  const clear = (): void => { window.clearTimeout(timer); timer = 0; };

  const onDown = (e: PointerEvent): void => {
    down.add(e.pointerId);
    if (down.size > 1) { clear(); moved = true; return; }
    t0 = performance.now(); x0 = e.clientX; y0 = e.clientY; moved = false; long = false;
    clear();
    timer = window.setTimeout(() => { if (!moved && down.size === 1) { long = true; h.onLong(x0, y0); } }, 520);
  };
  const onMove = (e: PointerEvent): void => {
    if (down.has(e.pointerId) && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) { moved = true; clear(); }
  };
  const onUp = (e: PointerEvent): void => {
    const was = down.size;
    down.delete(e.pointerId);
    clear();
    if (was !== 1 || moved || long) return;
    const now = performance.now();
    if (now - t0 > 300) return;
    if (now - lastTap < 320 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < 30) {
      lastTap = 0;
      window.setTimeout(() => { buzz('select'); h.onDouble(); }, 90); // after the viewer has handled the tap
    } else { lastTap = now; lastX = e.clientX; lastY = e.clientY; buzz('tap'); }
  };
  const onCancel = (e: PointerEvent): void => { down.delete(e.pointerId); clear(); };
  const noMenu = (e: Event): void => e.preventDefault();

  el.addEventListener('pointerdown', onDown, { passive: true });
  el.addEventListener('pointermove', onMove, { passive: true });
  el.addEventListener('pointerup', onUp, { passive: true });
  el.addEventListener('pointercancel', onCancel, { passive: true });
  el.addEventListener('contextmenu', noMenu);
  return () => {
    clear();
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onCancel);
    el.removeEventListener('contextmenu', noMenu);
  };
}
