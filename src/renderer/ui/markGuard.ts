// "Mark in 3D" (Wikidata block and Connections block in the info panel) lights structures up and turns the camera to them.
// The two blocks used to remove the marking as soon as they were unmounted. Marking changes the selection, so the panel is rebuilt at once and the marking was wiped again.
// A first version only waited 1.5 seconds, which was still too short: the panel is rebuilt again later too (selection, layers, language).
// Now the marking stays until the user clears it ("Markering wissen" / "Clear marking"), marks something else, or goes back with the back button or Escape (the engine removes the isolation then).
let active = false;

export const markGuard = {
  set(): void { active = true; },
  unset(): void { active = false; },
  /** Kept for the two blocks: it no longer removes anything by itself. */
  release(_clear: () => void): void { void active; },
};
