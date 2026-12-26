// Links the CT slices to the 3D model. The slices of public/ct carry their height (y, in metres, the same frame as the model) and the box of the picture (xMin..xMax, zMin..zMax).
// - a thin see-through plane with an outline is put in the 3D scene at the height of the slice that is shown, and the camera moves to that level (the viewing direction is kept, but a bit from above);
// - an optional cut: everything above the slice is hidden with a clipping plane, so the cut surface can be seen from above like a CT image (the structures are not closed: you see into them);
// - the height of the selected structure (centre of its box), so that the CT can jump to the slice at that level.
// It reaches the viewer through window.__vesalioEngine (the same way the other extras do). Nothing changes in the models or the data; closing the CT tab removes the plane and the cut again.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three';

export interface CtBounds { xMin: number; xMax: number; zMin: number; zMax: number }

const engine = (): any => (window as any).__vesalioEngine;
let marker: THREE.Group | null = null;
let moveToken = 0;
let cutOn = false;
let prevClip: unknown = null;

function ensureMarker(e: any): THREE.Group {
  if (marker && marker.parent === e.scene) return marker;
  const g = new THREE.Group();
  g.name = 'ct-plane';
  g.renderOrder = 50;
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0x59d2e0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
  );
  fill.rotation.x = -Math.PI / 2;
  const pts = [new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 0, -0.5), new THREE.Vector3(0.5, 0, 0.5), new THREE.Vector3(-0.5, 0, 0.5)];
  const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x59d2e0, transparent: true, opacity: 0.95, toneMapped: false, depthTest: false }));
  fill.raycast = () => undefined; // never picked: clicks go to the model
  edge.raycast = () => undefined;
  g.add(fill, edge);
  e.scene.add(g);
  marker = g;
  return g;
}

function moveCamera(e: any, target: THREE.Vector3, radius: number, fromTop: boolean): void {
  const cam = e.camera as THREE.PerspectiveCamera | undefined;
  const ctl = e.controls as { target: THREE.Vector3; update(): void } | undefined;
  if (!cam || !ctl) return;
  const token = ++moveToken;
  const vHalf = THREE.MathUtils.degToRad(cam.fov / 2);
  const hHalf = Math.atan(Math.tan(vHalf) * Math.max(0.2, cam.aspect));
  const dist = Math.min(4, Math.max(0.4, (radius / Math.sin(Math.min(vHalf, hHalf))) * 1.1));
  const dir = cam.position.clone().sub(ctl.target);
  if (dir.lengthSq() < 1e-8) dir.set(0, 0.3, 1);
  dir.normalize();
  if (fromTop) dir.set(dir.x * 0.25, 1, dir.z * 0.25 + 0.35).normalize();
  else if (dir.y < 0.3) { dir.y = 0.35; dir.normalize(); }
  const fromT = ctl.target.clone(), fromP = cam.position.clone();
  const toT = target.clone(), toP = target.clone().addScaledVector(dir, dist);
  const start = performance.now(), dur = 450;
  const step = (): void => {
    if (token !== moveToken) return;
    const k = Math.min(1, (performance.now() - start) / dur), s = k * k * (3 - 2 * k);
    ctl.target.lerpVectors(fromT, toT, s);
    cam.position.lerpVectors(fromP, toP, s);
    ctl.update();
    try { e.invalidate?.(); } catch { /* the viewer draws on its own */ }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Puts the plane at height y over the box of the slice. fly: move the camera to that level too ('level' keeps the direction, 'top' looks down on it). */
export function ctShowPlane(b: CtBounds, y: number, fly: false | 'level' | 'top'): void {
  const e = engine();
  if (!e?.scene) return;
  const g = ensureMarker(e);
  const w = (b.xMax - b.xMin) * 1.25, d = (b.zMax - b.zMin) * 1.25;
  g.position.set((b.xMin + b.xMax) / 2, y, (b.zMin + b.zMax) / 2);
  g.scale.set(w, 1, d);
  g.visible = true;
  try { e.invalidate?.(); } catch { /* optional */ }
  if (fly) moveCamera(e, g.position, Math.max(w, d) / 2, fly === 'top');
}

/** Cut: hides everything above height y (on) or puts the clipping back as it was (off). */
export function ctCut(on: boolean, y = 0): void {
  const r = engine()?.renderer as THREE.WebGLRenderer | undefined;
  const e = engine();
  if (!r) return;
  if (on) {
    if (!cutOn) { prevClip = r.clippingPlanes; cutOn = true; }
    r.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), y)];
  } else if (cutOn) {
    r.clippingPlanes = (prevClip as THREE.Plane[] | null) ?? [];
    cutOn = false;
  }
  try { e.shadowDirty = true; e.invalidate?.(); } catch { /* optional */ }
}

/** Removes the plane and the cut (the CT tab is closed or the link is switched off). */
export function ctHidePlane(): void {
  moveToken++;
  ctCut(false);
  if (marker) marker.visible = false;
  try { engine()?.invalidate?.(); } catch { /* optional */ }
}

/** The selected structure of the 3D view and the height of the middle of its box, or null when nothing is selected. */
export function ctSelectionHeight(): { id: string; y: number } | null {
  const e = engine();
  const id = e?.selectionId as string | null | undefined;
  if (!id) return null;
  const en = e.entries?.get(id) as { root?: THREE.Object3D } | undefined;
  if (!en?.root) return null;
  const box = new THREE.Box3().setFromObject(en.root);
  if (box.isEmpty()) return null;
  return { id, y: (box.min.y + box.max.y) / 2 };
}
