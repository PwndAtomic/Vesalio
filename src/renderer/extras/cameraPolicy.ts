// Predictable camera (points 4, 5 and 6 of the plan), on top of extras/cameraController.ts. Reaches the running viewer through window.__vesalioEngine.
// 4. Selecting a structure moves the camera only when that is needed:
//    - automatic framing on a click on the model is ON by default (Settings: "Automatisch kaderen bij klik"); localStorage osteo.ui.clickZoom = '0' switches it off, and then a click on the model never moves the camera (the part is under the pointer, so it is in view); a double click still does what it did;
//    - a selection from a list or the search moves it only when the part is off the screen, or smaller than 10% or larger than 95% of the view height, and not for 5 s after you zoomed or dragged yourself while the part is still on the screen;
//    - The phone has its own rules in extras/phoneCamera.ts and is not touched here.
// 5. Switching layers keeps the camera: when a layer finishes loading and the camera jumped although nobody asked for it (the skeleton fits the whole body when it has loaded), it goes back to where it was. Every ingreep is logged.
// 6. Touch: a pinch or a two-finger move no longer ends as a tap on what lies under the remaining finger, and a cancelled touch (a system gesture) clears the tap that was waiting.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { getCameraController } from './cameraController';

const DRAG_PX = 6;
const isPhone = (): boolean => !!document.querySelector('.app.phone');
const log = (msg: string): void => { try { (window as any).osteo?.log?.('info', 'cameraPolicy: ' + msg); } catch { /* the log is only a help */ } };
export const oldClickZoom = (): boolean => { try { return localStorage.getItem('osteo.ui.clickZoom') !== '0'; } catch { return true; } };

export function setClickZoom(on: boolean): void { try { localStorage.setItem('osteo.ui.clickZoom', on ? '1' : '0'); } catch { /* storage unavailable */ } }

export function startCameraPolicy(e: any): void {
  if (e.__vsPolicy) return;
  const ctl = getCameraController();
  if (!ctl) return;
  e.__vsPolicy = true;
  const el: HTMLCanvasElement = e.renderer.domElement;
  let downAt: { x: number; y: number } | null = null;

  // ---- what counts as the person moving the camera: wheel, or a drag of more than a few pixels
  el.addEventListener('wheel', () => ctl.markManual(), { passive: true });
  el.addEventListener('pointerdown', (ev) => { downAt = { x: ev.clientX, y: ev.clientY }; }, { passive: true });
  el.addEventListener('pointermove', (ev) => {
    if (downAt && ev.buttons && Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > DRAG_PX) ctl.markManual();
  }, { passive: true });
  window.addEventListener('pointerup', (ev) => {
    if (ev.target === el && ev.button === 0 && downAt && Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) <= (ev.pointerType === 'touch' ? 12 : DRAG_PX)) ctl.markClick();
    downAt = null;
  }, true);

  // ---- 4. a selection moves the camera only when needed
  const setFocus0 = typeof e.setFocus === 'function' ? e.setFocus.bind(e) : null;
  if (setFocus0) {
    e.setFocus = (t: any, o: any = {}) => {
      ctl.markProgram();
      if (!isPhone() && t?.kind === 'structure' && e.tools?.autoZoom !== false && !o.detail && !o.forceCamera && !o.keepCamera) {
        if (!(oldClickZoom() && ctl.clickRecent()) && ctl.shouldKeep(t.id, ctl.clickRecent())) o = { ...o, keepCamera: true };
      }
      return setFocus0(t, o);
    };
  }
  for (const name of ['focusTarget', 'backToBody', 'phoneStart', 'focusDetail']) {
    const f0 = typeof e[name] === 'function' ? e[name].bind(e) : null;
    if (f0) e[name] = (...args: any[]) => { ctl.markProgram(); return f0(...args); };
  }

  // ---- 5. a layer that finishes loading does not throw the camera back
  const ensure0 = typeof e.ensureLayer === 'function' ? e.ensureLayer.bind(e) : null;
  if (ensure0) {
    e.ensureLayer = (id: string, ...rest: unknown[]) => {
      const before = ctl.lastManualAt > 0 && e.ready ? { p: e.camera.position.clone(), t: e.controls.target.clone() } : null;
      const m0 = ctl.lastManualAt, p0 = ctl.lastProgramAt;
      const p: Promise<void> = ensure0(id, ...rest);
      if (!before) return p;
      return Promise.resolve(p).then(() => {
        if (ctl.lastManualAt !== m0 || ctl.lastProgramAt !== p0 || e.flying) return; // somebody moved the camera on purpose meanwhile
        const dp = e.camera.position.distanceTo(before.p), dt = e.controls.target.distanceTo(before.t);
        if (dp < 0.02 && dt < 0.02) return;
        e.camera.position.copy(before.p);
        e.controls.target.copy(before.t);
        e.controls.update?.();
        if ('rigStale' in e) { e.rigStale = true; try { e.rigEnsure?.(); } catch { /* no rig on this build */ } }
        try { e.markMotion?.(); e.invalidate?.(); } catch { /* the viewer draws on its own */ }
        log(`camera put back after layer ${id} loaded (moved ${dp.toFixed(2)} m, target ${dt.toFixed(2)} m)`);
      });
    };
  }

  // ---- 6. touch hygiene
  const touches = new Set<number>();
  let multi = false;
  window.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType !== 'touch') return;
    touches.add(ev.pointerId);
    if (touches.size > 1) multi = true;
  }, true);
  const end = (ev: PointerEvent): void => {
    if (ev.pointerType !== 'touch') return;
    // the engine decides on "a tap" with its own remembered pointer-down; take it away before it looks, when this was a pinch or the touch was cancelled
    if ((multi || ev.type === 'pointercancel') && 'down' in e) e.down = null;
    touches.delete(ev.pointerId);
    if (touches.size === 0) multi = false;
  };
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);
}
