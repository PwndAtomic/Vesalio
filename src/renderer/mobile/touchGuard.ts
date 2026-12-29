// Touch fixes in front of the viewer's own pointer handlers (viewer/engine.ts listens to pointerdown and pointerup on the canvas, not to pointercancel). Touch only; the mouse is not touched.
// - After a gesture with two fingers (a pinch, a two-finger move) the lifting of the fingers must not count as a tap: no accidental selection. The viewer still gets a pointerup (so turning and pinching end
//   properly), but at a place far away from where the finger came down, so it sees a drag and not a tap.
// - A finger is never perfectly still: a tap that moved 6 to 10 px within 350 ms is passed on at the place where the finger came down (the viewer itself accepts 5 px).
// - pointercancel (the system takes over a touch) ends the gesture without a tap.
// The events that are made here are not trusted, so this script ignores them.
const TAP_PX = 10;
const TAP_MS = 350;

interface Down { x: number; y: number; t: number }

export function installTouchGuard(): void {
  if (typeof window === 'undefined' || typeof PointerEvent === 'undefined') return;
  const down = new Map<number, Down>();
  let multi = false;
  const onCanvas = (t: EventTarget | null): boolean => t instanceof HTMLCanvasElement && t.classList.contains('viewer-canvas');

  const pass = (target: EventTarget, e: PointerEvent, x: number, y: number): void => {
    target.dispatchEvent(new PointerEvent('pointerup', {
      pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, button: e.button, buttons: 0,
      clientX: x, clientY: y, screenX: e.screenX, screenY: e.screenY, bubbles: true, cancelable: true, composed: true,
    }));
  };

  window.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || e.pointerType !== 'touch' || !onCanvas(e.target)) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
    if (down.size > 1) multi = true;
  }, true);

  window.addEventListener('pointerup', (e) => {
    if (!e.isTrusted || e.pointerType !== 'touch') return;
    const d = down.get(e.pointerId);
    if (!d) return;
    down.delete(e.pointerId);
    const last = down.size === 0;
    const wasMulti = multi;
    if (last) multi = false;
    if (!e.target || !onCanvas(e.target)) return;
    if (wasMulti) { e.stopPropagation(); pass(e.target, e, e.clientX + 10000, e.clientY + 10000); return; }
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (moved > 5 && moved <= TAP_PX && performance.now() - d.t < TAP_MS) { e.stopPropagation(); pass(e.target, e, d.x, d.y); }
  }, true);

  window.addEventListener('pointercancel', (e) => {
    down.delete(e.pointerId);
    if (down.size === 0) multi = false;
  }, true);
}
