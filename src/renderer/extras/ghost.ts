// PC and phone: while a muscle is selected, ambient occlusion and shadows are on (the browser version switches them off to be fast, the phone build keeps them on;
// they give the muscles their soft, grainy depth). They are not switched on in Eco or Low quality. When the selection ends, the quality settings are applied again.
// Ghost parts (faint context around the selected structure) do not cast shadows. The ghost opacity itself is set in scripts/web-patch11.mjs.
/* eslint-disable @typescript-eslint/no-explicit-any */
function hook(e: any): void {
  if (e.__ghostHook) return;
  e.__ghostHook = true;
  const apply = e.applyEntry.bind(e) as (en: any) => void;
  e.applyEntry = (en: any): void => {
    apply(en);
    const eff: number = en.effective;
    const ghost = eff > 0.01 && eff < 0.5;
    for (const m of en.meshes) if (m.castShadow === ghost) m.castShadow = !ghost;
  };
  let boosted = false;
  if (typeof e.setFocus === 'function') {
    const setFocus = e.setFocus.bind(e) as (t: any, o?: any) => void;
    e.setFocus = (t: any, o?: any): void => {
      setFocus(t, o);
      const en = t && t.kind === 'structure' ? e.entries.get(t.id) : null;
      const want = !!en && en.layer === 'muscles' && (e.quality === 'high' || e.quality === 'balanced');
      if (want) { e.useComposer = true; e.keyLight.castShadow = true; e.shadowDirty = true; e.invalidate(); boosted = true; }
      else if (boosted) { boosted = false; e.applyQuality(); }
    };
  }
  e.recompute?.();
}

export function startGhost(): void {
  const timer = window.setInterval(() => {
    const e = (window as any).__vesalioEngine;
    if (e && typeof e.applyEntry === 'function') { window.clearInterval(timer); hook(e); }
  }, 400);
}
