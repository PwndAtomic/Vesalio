// "Mark in 3D" (Wikidata block and Connections block in the info panel) lights structures up and turns the camera to them. Both blocks used to remove the marking as soon as they were unmounted.
// Marking can change the selection, which closes or rebuilds the panel at that very moment, so the marking was wiped again at once and the view went back to the whole body.
// Now an unmount or a new structure only removes a marking that is older than a moment; the clear buttons always work.
let active = false;
let at = 0;
const WINDOW_MS = 1500;

export const markGuard = {
  set(): void { active = true; at = Date.now(); },
  unset(): void { active = false; },
  /** Calls clear() when a marking exists and is older than the window. */
  release(clear: () => void): void {
    if (active && Date.now() - at > WINDOW_MS) { active = false; clear(); }
  },
};
