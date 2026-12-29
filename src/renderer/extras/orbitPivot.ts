// Rotating around the middle of the body instead of around the selected structure.
// The viewer (viewer/engine.ts, OrbitControls) turns the model around the point it looks at. After you select or focus a structure that point is the structure itself (an arm, for example),
// so the whole body swings around it. This module moves the pivot, WITHOUT changing the picture, when you start to rotate (left mouse button or one finger, no Shift, Ctrl or Cmd):
// the new pivot is the point on the line of sight that lies closest to the vertical axis through the middle of the body (x = 0, z = 0). The camera and its viewing direction stay exactly the same,
// so nothing jumps; only the centre of the rotation is now on the middle of the body. Panning (right button, Shift, two fingers) and zooming are not touched.
// Skipped when the pivot is already within 12 cm of that axis, when looking straight up or down, or when the new pivot would be behind the camera or farther than the maximum distance.
// The engine is reached through window.__vesalioEngine (its private controls and camera). To get the old behaviour back (turning around the selected structure): localStorage.setItem('osteo.ui.orbit', 'target').
/* eslint-disable @typescript-eslint/no-explicit-any */

const NEAR_AXIS = 0.12, MIN_S = 0.1, MAX_DIST = 15;

export function startOrbitPivot(): void {
  let pointers = 0;
  const mode = (): string => { try { return localStorage.getItem('osteo.ui.orbit') || 'body'; } catch { return 'body'; } };

  window.addEventListener('pointerup', () => { pointers = Math.max(0, pointers - 1); }, true);
  window.addEventListener('pointercancel', () => { pointers = Math.max(0, pointers - 1); }, true);
  window.addEventListener('pointerdown', (e) => {
    pointers++;
    const t = e.target as HTMLElement | null;
    if (!t?.classList?.contains('viewer-canvas')) return;
    if (pointers > 1 || e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || mode() === 'target') return;
    const eng = (window as any).__vesalioEngine;
    const controls = eng?.controls, cam = eng?.camera;
    if (!controls?.target || !cam?.position) return;
    const T = controls.target, P = cam.position;
    if (Math.hypot(T.x, T.z) < NEAR_AXIS) return;
    let dx = T.x - P.x, dy = T.y - P.y, dz = T.z - P.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return;
    dx /= len; dy /= len; dz /= len;
    const h = dx * dx + dz * dz;
    if (h < 1e-4) return;
    const s = -(P.x * dx + P.z * dz) / h;
    if (!(s > MIN_S) || s > MAX_DIST) return;
    T.set(P.x + dx * s, P.y + dy * s, P.z + dz * s);
    controls.update?.();
  }, true);
}
