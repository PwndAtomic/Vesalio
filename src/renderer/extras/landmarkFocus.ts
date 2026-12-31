// Landmark points only for the selected structure.
// The engine shows the landmark points of the selected structure, and at the closest zoom (detail) also those of everything else in focus, which crowds the view.
// This hook runs just before every draw and hides the landmark points that do not belong to the selected structure (the point that is being edited stays).
// With nothing selected no landmark point is drawn. It reaches the viewer through window.__vesalioEngine; the engine file is not changed (many build patches rewrite it).
// Switched off together with the other hooks: localStorage osteo.ui.hooks = 'off' or ?nohooks=1.
/* eslint-disable @typescript-eslint/no-explicit-any */

export function startLandmarkFocus(e: any): void {
  if (e.__vsLandmarkFocus) return;
  const r = e.renderer;
  if (!r || typeof r.render !== 'function') return;
  e.__vsLandmarkFocus = true;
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
