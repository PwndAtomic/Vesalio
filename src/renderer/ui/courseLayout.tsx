// The layout rules of the Course, for other tabs that show parts in 3D with a panel over the model (used by the nerve maps and the CT tab):
// - while the tab is open the body gets the class crs-open (src/renderer/courseDock.css): the left panels are closed and, on the computer, the 3D view shrinks to the free left part of the window;
// - a button at the top left shows or hides the left dock (class crs-dock). The choice is remembered (localStorage osteo.ui.dock), so the tab opens the way you left it;
// - on the computer the camera is moved so that the shown parts (or the whole body) fit and are centred in that free part. It waits until the viewer's own camera flight is over,
//   keeps the viewing direction and only changes the distance and the centre.
// Same behaviour as CourseTab.tsx (which keeps its own copy, and does not remember the dock yet).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import '../courseDock.css';

const DOCK_KEY = 'osteo.ui.dock';
const readDock = (): boolean => { try { return localStorage.getItem(DOCK_KEY) === '1'; } catch { return false; } };
const writeDock = (v: boolean): void => { try { localStorage.setItem(DOCK_KEY, v ? '1' : '0'); } catch { /* storage not available: the choice is kept for this session only */ } };

let fitToken = 0;
function applyFit(e: any, ids: string[], token: number): void {
  const cam = e?.camera as THREE.PerspectiveCamera | undefined;
  const ctl = e?.controls as { target: THREE.Vector3; update(): void } | undefined;
  const entries = e?.entries as Map<string, { root: THREE.Object3D }> | undefined;
  if (!cam || !ctl || !entries) return;
  let box = new THREE.Box3();
  for (const id of ids) { const en = entries.get(id); if (en?.root) box.expandByObject(en.root); }
  if (box.isEmpty() && typeof e.bodyBox === 'function') { try { box = (e.bodyBox() as THREE.Box3).clone(); } catch { /* no body box */ } }
  if (box.isEmpty()) return;
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  if (!(sphere.radius > 0) || !Number.isFinite(sphere.radius)) return;
  const vHalf = THREE.MathUtils.degToRad(cam.fov / 2);
  const hHalf = Math.atan(Math.tan(vHalf) * Math.max(0.2, cam.aspect));
  const dist = Math.min(14, (sphere.radius / Math.sin(Math.min(vHalf, hHalf))) * 1.12);
  const dir = cam.position.clone().sub(ctl.target);
  if (dir.lengthSq() < 1e-8) dir.set(0, 0.2, 1);
  dir.normalize();
  const fromT = ctl.target.clone(), fromP = cam.position.clone();
  const toT = sphere.center.clone(), toP = toT.clone().addScaledVector(dir, dist);
  const start = performance.now(), dur = 380;
  const step = (): void => {
    if (token !== fitToken) return;
    const k = Math.min(1, (performance.now() - start) / dur), s = k * k * (3 - 2 * k);
    ctl.target.lerpVectors(fromT, toT, s);
    cam.position.lerpVectors(fromP, toP, s);
    ctl.update();
    try { e.invalidate?.(); } catch { /* the viewer draws on its own */ }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Fit and centre these structures (an empty list: the whole body) in the free part of the window. Computer only. */
export function scheduleFit(engine: unknown, ids: string[]): void {
  if (window.innerWidth < 900) return;
  const token = ++fitToken;
  const e = engine as any;
  const t0 = performance.now();
  const tick = (): void => {
    if (token !== fitToken) return;
    const t = performance.now() - t0;
    if (t < 450 || (e?.flying && t < 4000)) { window.setTimeout(tick, 80); return; }
    applyFit(e, ids, token);
  };
  window.setTimeout(tick, 80);
}
export const cancelFit = (): void => { fitToken++; };

/** Left panels closed and the 3D view made room for while the tab is open; returns the state of the dock button. fitBody: also fit the whole body when the tab opens (the CT tab moves the camera to the slice itself). */
export function useCourseLayout(engine: unknown, fitBody = true): [boolean, (v: boolean | ((x: boolean) => boolean)) => void] {
  const [dock, setDock] = useState<boolean>(readDock);
  useEffect(() => {
    document.body.classList.add('crs-open');
    const kick = (): void => { window.dispatchEvent(new Event('resize')); };
    kick();
    const t1 = window.setTimeout(kick, 120);
    const t2 = window.setTimeout(kick, 340);
    if (fitBody) scheduleFit(engine, []);
    return () => {
      cancelFit();
      window.clearTimeout(t1); window.clearTimeout(t2);
      document.body.classList.remove('crs-open');
      document.body.classList.remove('crs-dock');
      kick();
      window.setTimeout(kick, 120);
      window.setTimeout(kick, 340);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.body.classList.toggle('crs-dock', dock); writeDock(dock); }, [dock]);
  return [dock, setDock];
}

/** The button at the top left that shows or hides the left dock. */
export function CourseDockButton({ dock, onToggle, en }: { dock: boolean; onToggle: () => void; en: boolean }) {
  const label = dock ? (en ? 'Hide the left panel' : 'Linkerpaneel verbergen') : (en ? 'Show the left panel' : 'Linkerpaneel tonen');
  return createPortal(
    <button className={'crs-dockbtn' + (dock ? ' on' : '')} onClick={onToggle} aria-label={label} aria-pressed={dock} title={label}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" />{dock ? <path d="m16 9-3 3 3 3" /> : <path d="m14 9 3 3-3 3" />}</svg>
    </button>,
    document.body,
  );
}
