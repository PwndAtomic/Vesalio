// Debug helpers for the phone camera (extras/phoneCamera.ts).
// - Open the site with ?novs=1 (or set localStorage osteo.vsOff = 1): the phone camera hooks are NOT installed, so the engine runs as before. Use it to see whether the blank screen comes from them.
// - In the console: __vsDebug() prints and returns the camera, the target, the clipping planes, the body box, the parts that are shown and the canvas, as JSON. Copy it to report a blank view.
/* eslint-disable @typescript-eslint/no-explicit-any */
const off = (): boolean => { try { return new URLSearchParams(location.search).has('novs') || localStorage.getItem('osteo.vsOff') === '1'; } catch { return false; } };
const eng = (): any => (window as any).__vesalioEngine ?? null;

if (off()) {
  const t = window.setInterval(() => { const e = eng(); if (e) { e.__vsCam = true; window.clearInterval(t); console.info('[vs] phone camera hooks are off (novs)'); } }, 20);
}

(window as any).__vsDebug = () => {
  const e = eng();
  if (!e) return { error: 'engine not found' };
  const r = (el: Element | null) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
  const v = (x: any) => (x ? [x.x, x.y, x.z].map((n: number) => +n.toFixed(3)) : null);
  const entries = [...(e.entries?.values?.() ?? [])] as any[];
  const visible = entries.filter((en) => en.root?.visible);
  const canvas = e.renderer?.domElement as HTMLCanvasElement | undefined;
  let box: any = null;
  try { const b = e.bodyBox(); const s = b.getSize(new (b.min.constructor)()); box = { empty: b.isEmpty(), min: v(b.min), max: v(b.max), size: v(s) }; } catch (err) { box = { error: String(err) }; }
  const out = {
    hooks: !!e.__vsCam,
    camera: { pos: v(e.camera?.position), fov: e.camera?.fov, near: e.camera?.near, far: e.camera?.far, viewOffset: e.camera?.view?.enabled ? { y: e.camera.view.offsetY, fullH: e.camera.view.fullHeight } : null },
    target: v(e.controls?.target), dist: e.camera && e.controls ? +e.camera.position.distanceTo(e.controls.target).toFixed(3) : null, maxDistance: e.controls?.maxDistance, minDistance: e.controls?.minDistance,
    rig: e.rig ? { P: v(e.rig.P), yaw: +e.rig.yaw.toFixed(3), pitch: +e.rig.pitch.toFixed(3), dist: +e.rig.dist.toFixed(3), ax: +e.rig.ax.toFixed(3), ay: +e.rig.ay.toFixed(3) } : null,
    rigGoal: e.rigGoal ? { dist: +e.rigGoal.dist.toFixed(3), ax: +e.rigGoal.ax.toFixed(3), ay: +e.rigGoal.ay.toFixed(3) } : null,
    flags: { studyOn: e.studyOn, flying: e.flying, insetShift: e.insetShift, selectionId: e.selectionId, bodyPart: e.tools?.bodyPart ?? null, isolated: e.isolatedIds ? e.isolatedIds.size : null },
    box,
    entries: { total: entries.length, rootVisible: visible.length, effectiveOver002: entries.filter((en) => (en.effective ?? 1) > 0.02).length, shownBoth: visible.filter((en) => (en.effective ?? 1) > 0.02).length, sampleVisible: visible.slice(0, 5).map((en) => ({ id: en.id, layer: en.layer, effective: en.effective })) },
    layers: [...(e.layers?.entries?.() ?? [])].map(([id, l]: any) => ({ id, visible: l.group?.visible, load: l.state?.load })),
    canvas: canvas ? { rect: r(canvas), w: canvas.width, h: canvas.height, display: getComputedStyle(canvas).display, visibility: getComputedStyle(canvas).visibility, opacity: getComputedStyle(canvas).opacity } : null,
    viewer: r(document.querySelector('.viewer')),
    root: document.documentElement.className,
    app: (document.querySelector('.app') as HTMLElement | null)?.className ?? null,
  };
  console.info('[vs] __vsDebug', JSON.stringify(out, null, 1));
  return out;
};
