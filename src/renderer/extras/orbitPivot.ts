// Rotating around the middle of the body instead of around the selected structure.
// The viewer (viewer/engine.ts, OrbitControls) turns the model around the point it looks at. After you select or focus a structure that point is the structure itself (an arm, for example),
// so the whole body swings around it. This module moves the pivot, WITHOUT changing the picture, when you start to rotate with the MOUSE (left button, no Shift, Ctrl or Cmd):
// the new pivot is the point on the line of sight that lies closest to the vertical axis through the middle of the body (x = 0, z = 0). The camera and its viewing direction stay exactly the same,
// so nothing jumps; only the centre of the rotation is now on the middle of the body. Panning (right button, Shift) and zooming are not touched.
// Not on a touch screen: a pinch zooms towards the pivot, so a pivot on the middle of the body made it impossible to zoom in on a small part away from that axis (the zoom stopped short and the part stayed small).
// On touch the pivot stays on the selected structure, so a pinch goes into what you selected.
// Skipped when the pivot is already within 12 cm of that axis, when looking straight up or down, when the camera is flying to a target, or when the new pivot would be behind the camera,
// closer than the minimum distance or farther than the maximum distance of the controls (the controls would then pull the camera, and the model jumped).
// Safety net: if the camera has moved after the pivot was set (the controls corrected something), the old camera and the old pivot are put back, so the picture never jumps.
// The engine is reached through window.__vesalioEngine (its private controls and camera). To get the old behaviour back (turning around the selected structure): localStorage.setItem('osteo.ui.orbit', 'target').
/* eslint-disable @typescript-eslint/no-explicit-any */

const NEAR_AXIS = 0.12, MIN_S = 0.1, MAX_DIST = 15, MARGIN = 0.02, MOVED = 1e-4;

export function startOrbitPivot(): void {
  let pointers = 0;
  const mode = (): string => { try { return localStorage.getItem('osteo.ui.orbit') || 'body'; } catch { return 'body'; } };

  window.addEventListener('pointerup', () => { pointers = Math.max(0, pointers - 1); }, true);
  window.addEventListener('pointercancel', () => { pointers = Math.max(0, pointers - 1); }, true);
  window.addEventListener('pointerdown', (e) => {
    pointers++;
    const t = e.target as HTMLElement | null;
    if (!t?.classList?.contains('viewer-canvas')) return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') return; // touch: keep the pivot on the selected structure, so a pinch zooms into it
    if (pointers > 1 || e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || mode() === 'target') return;
    const eng = (window as any).__vesalioEngine;
    const controls = eng?.controls, cam = eng?.camera;
    if (!controls?.target || !cam?.position) return;
    if (eng.flying) return; // the camera is on its way somewhere: do not touch the pivot now
    const T = controls.target, P = cam.position;
    if (Math.hypot(T.x, T.z) < NEAR_AXIS) return;
    let dx = T.x - P.x, dy = T.y - P.y, dz = T.z - P.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return;
    dx /= len; dy /= len; dz /= len;
    const h = dx * dx + dz * dz;
    if (h < 1e-4) return;
    const s = -(P.x * dx + P.z * dz) / h;
    const minD = Number.isFinite(controls.minDistance) ? controls.minDistance : 0;
    const maxD = Number.isFinite(controls.maxDistance) ? controls.maxDistance : MAX_DIST;
    if (!(s > Math.max(MIN_S, minD + MARGIN)) || s > Math.min(MAX_DIST, maxD - MARGIN)) return;
    const t0 = { x: T.x, y: T.y, z: T.z }, p0 = { x: P.x, y: P.y, z: P.z };
    T.set(P.x + dx * s, P.y + dy * s, P.z + dz * s);
    controls.update?.();
    if (Math.hypot(P.x - p0.x, P.y - p0.y, P.z - p0.z) > MOVED) {
      P.set(p0.x, p0.y, p0.z);
      T.set(t0.x, t0.y, t0.z);
      controls.update?.();
    }
  }, true);
}
