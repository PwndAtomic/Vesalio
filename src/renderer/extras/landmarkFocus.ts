// Landmark points only for the selected structure.
// The engine shows the landmark points of the selected structure, and at the closest zoom (detail) also those of everything else in focus, which crowds the view.
// This hook runs just before every draw and hides the landmark points that do not belong to the selected structure (the point that is being edited stays).
// With nothing selected no landmark point is drawn. It reaches the viewer through window.__vesalioEngine; the engine file is not changed (many build patches rewrite it).
// Phone: the engine only drew landmark points when a second switch (mobileLandmarks, the "Selected landmarks" button in the 3D view sheet, off at the start) was on as well,
// so the Landmarks button of the 3D tools did nothing visible and no point was ever shown. Now the phone follows the Landmarks tool (tools.landmarks, on by default) alone:
// that switch is kept equal to it, and the engine's own calls to setMobileLandmarks no longer turn it off.
// Switched off together with the other hooks: localStorage osteo.ui.hooks = 'off' or ?nohooks=1.
/* eslint-disable @typescript-eslint/no-explicit-any */

export function startLandmarkFocus(e: any): void {
  if (e.__vsLandmarkFocus) return;
  const r = e.renderer;
  if (!r || typeof r.render !== 'function') return;
  e.__vsLandmarkFocus = true;
  const phone = (): boolean => document.documentElement.classList.contains('m2');

  // ---- phone: the selected structure's points follow the Landmarks tool
  const sync = (): void => {
    try {
      if (!phone()) return;
      const want = e.tools?.landmarks !== false;
      if (e.mobileLandmarks !== want) {
        e.mobileLandmarks = want;
        e.labelsDirty = true;
        e.invalidate?.();
      }
    } catch { /* the viewer works without it */ }
  };
  if (typeof e.setMobileLandmarks === 'function') e.setMobileLandmarks = (): void => { sync(); };
  const setTools0 = typeof e.setTools === 'function' ? e.setTools.bind(e) : null;
  if (setTools0) e.setTools = (...args: any[]) => { const out = setTools0(...args); sync(); return out; };
  sync();

  // ---- every device: only the selected structure's points are drawn
  const render0 = r.render.bind(r);
  r.render = (...args: any[]) => {
    try {
      const markers: any[] | undefined = e.markers;
      if (Array.isArray(markers) && markers.length) {
        const selected = e.selectionId ?? null;
        const editing = e.landmarkEditKey ?? null;
        for (const m of markers) {
          if (m?.mesh?.visible && m.entryId !== selected && (editing === null || m.key !== editing)) m.mesh.visible = false;
        }
      }
    } catch { /* the draw must never fail because of this */ }
    return render0(...args);
  };
}
