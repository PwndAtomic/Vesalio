// Study (Studeren) on the phone: framing of a body part or of the whole body from one of the six directions, done here instead of by the engine (engine.studyView -> fitCameraToBox), so it does not depend on the engine's own box calculations.
// The shown parts (engine.bodyBox, installed by extras/phoneCamera.ts: only the geometry of the parts that are really shown) decide the size. The camera is put on the line through the middle of that box, at a distance where the box fills 84% of the free height
// (and fits the width), and the camera rig is told (rigStale + rigEnsure). It frames again after 300 ms and 800 ms, because the parts need a moment to appear or disappear.
// Also: window.__vsErrors collects script errors (message and place) so a blank view can be reported: run __vsErrors in the console.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three';

const errors: { msg: string; at: string; t: number }[] = [];
(window as any).__vsErrors = errors;
window.addEventListener('error', (ev) => { errors.push({ msg: String(ev.message), at: `${ev.filename}:${ev.lineno}:${ev.colno}`, t: Date.now() }); });
window.addEventListener('unhandledrejection', (ev) => { errors.push({ msg: 'promise: ' + String((ev.reason as Error | undefined)?.message ?? ev.reason), at: '', t: Date.now() }); });

const DIRS: Record<string, [number, number, number]> = {
  ventral: [0, 0.04, 1], dorsal: [0, 0.04, -1], 'lateral-left': [1, 0.04, 0], 'lateral-right': [-1, 0.04, 0], cranial: [0, 1, 0.002], caudal: [0, -1, 0.002],
};
const landscape = (): boolean => { try { return window.matchMedia('(orientation: landscape) and (max-height: 520px)').matches; } catch { return false; } };

function free(): { top: number; bottom: number } {
  const bar = document.querySelector('.ptop') as HTMLElement | null, low = document.querySelector('.sheet, .peek') as HTMLElement | null, tab = document.querySelector('.tabbar') as HTMLElement | null;
  const top = bar ? bar.getBoundingClientRect().bottom : 8;
  if (landscape()) return { top, bottom: 0 };
  const bottom = low ? window.innerHeight - low.getBoundingClientRect().top : tab ? tab.getBoundingClientRect().height : 60;
  return { top, bottom: Math.min(bottom, window.innerHeight * 0.62) };
}

function install(e: any): void {
  if (e.__vsStudy) return;
  e.__vsStudy = true;
  e.studyView = (view: string): void => {
    const d = new THREE.Vector3(...(DIRS[view] ?? DIRS.ventral!)).normalize();
    try { e.setFocus({ kind: 'body' }, { record: false, keepCamera: true }); } catch { /* the focus is only bookkeeping here */ }
    const run = (): void => {
      const box: THREE.Box3 = e.bodyBox();
      if (!box || box.isEmpty()) return;
      if (e.flying) e.cancelFlight();
      const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
      const lateral = view === 'lateral-left' || view === 'lateral-right', vertical = view === 'cranial' || view === 'caudal';
      const w = lateral ? s.z : s.x, h = vertical ? s.z : s.y, dep = lateral ? s.x : vertical ? s.y : s.z;
      const tanV = Math.tan(THREE.MathUtils.degToRad(e.camera.fov / 2)), aspect = Math.max(0.3, e.viewW / Math.max(1, e.viewH)), fr = free();
      const freePx = Math.max(160, window.innerHeight - fr.top - fr.bottom), viewPx = Math.max(1, (e.renderer.domElement as HTMLElement).clientHeight || window.innerHeight);
      const dist = Math.min(e.controls.maxDistance, Math.max(0.08, Math.max((h * viewPx) / (2 * tanV * 0.84 * freePx), w / (2 * tanV * aspect * 0.92)) + dep / 2));
      e.controls.target.copy(c);
      e.camera.position.copy(c).addScaledVector(d, dist);
      e.camera.lookAt(c);
      e.camera.updateMatrixWorld();
      e.rigStale = true;
      e.rigEnsure();
      e.markMotion();
      e.invalidate();
    };
    run();
    window.setTimeout(() => { if (e.studyOn) run(); }, 300);
    window.setTimeout(() => { if (e.studyOn) run(); }, 800);
  };
}

const poll = window.setInterval(() => {
  const e = (window as any).__vesalioEngine;
  if (e && e.__vsCam && e.studyView && e.rigEnsure && document.querySelector('.app.phone')) { install(e); window.clearInterval(poll); }
}, 300);
