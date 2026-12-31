// Phone: tap a landmark point to see its name.
// The engine draws the names of landmark points only on the computer (it skips them on the phone), so on the phone a point was just a dot.
// This hook looks at every short tap on the 3D view: if it lands within about 32 px of a landmark point that is on screen, a small label shows the Latin name of the point
// (with the side and the structure it belongs to) above it for four seconds. A tap on a point does not select what lies under it (the engine's pending tap is cancelled, the same way extras/cameraPolicy.ts does for a pinch).
// A drag, a pinch or a long press is not a tap. The label goes away when you touch the screen again, when the camera moves, or after four seconds.
// Only on the phone interface (class m2 on the page). It reaches the viewer through window.__vesalioEngine; the engine file is not changed. Switched off together with the other hooks (osteo.ui.hooks = 'off' or ?nohooks=1).
/* eslint-disable @typescript-eslint/no-explicit-any */

const TAP_PX = 12, TAP_MS = 600, HIT_PX = 32, SHOW_MS = 4000, CAMERA_GRACE_MS = 250;

export function startLandmarkTap(e: any): void {
  if (e.__vsLandmarkTap) return;
  const el: HTMLCanvasElement | undefined = e.renderer?.domElement;
  if (!el || !e.camera) return;
  e.__vsLandmarkTap = true;
  const phone = (): boolean => document.documentElement.classList.contains('m2');
  const nl = (): boolean => (document.documentElement.lang || 'nl').toLowerCase().startsWith('nl');

  let tip: HTMLDivElement | null = null;
  let timer = 0;
  let shownAt = 0;
  const hide = (): void => {
    if (timer) { window.clearTimeout(timer); timer = 0; }
    if (tip) { tip.remove(); tip = null; }
  };

  const sideWord = (side: unknown): string => (side === 'left' ? (nl() ? 'links' : 'left') : side === 'right' ? (nl() ? 'rechts' : 'right') : '');

  const show = (m: any, x: number, y: number): void => {
    hide();
    const entry = e.entries?.get?.(m.entryId);
    const side = sideWord(entry?.structure?.side);
    const owner: unknown = entry?.structure?.latin;
    const div = document.createElement('div');
    div.className = 'vs-lm-tip';
    div.setAttribute('role', 'status');
    const name = document.createElement('strong');
    name.textContent = String(m.latin ?? m.key ?? '') + (side ? ' (' + side + ')' : '');
    div.appendChild(name);
    if (typeof owner === 'string' && owner && owner !== m.latin) {
      const sub = document.createElement('span');
      sub.textContent = owner;
      div.appendChild(sub);
    }
    Object.assign(div.style, {
      position: 'fixed', zIndex: '9999', left: x + 'px', top: Math.max(8, y - 16) + 'px', transform: 'translate(-50%, -100%)',
      display: 'flex', flexDirection: 'column', gap: '2px', maxWidth: '70vw', padding: '6px 10px', borderRadius: '8px',
      background: 'rgba(20, 24, 34, 0.94)', color: '#fff', font: '13px/1.3 system-ui, -apple-system, sans-serif',
      boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35)', pointerEvents: 'none',
    } as Partial<CSSStyleDeclaration>);
    (div.querySelector('span') as HTMLElement | null)?.style.setProperty('opacity', '.7');
    document.body.appendChild(div);
    const w = div.getBoundingClientRect().width;
    const left = Math.min(Math.max(x, 8 + w / 2), window.innerWidth - 8 - w / 2);
    div.style.left = left + 'px';
    tip = div;
    shownAt = Date.now();
    timer = window.setTimeout(hide, SHOW_MS);
  };

  // the marker nearest to the tap, in screen pixels
  const hit = (px: number, py: number): { m: any; x: number; y: number } | null => {
    const markers: any[] | undefined = e.markers;
    if (!Array.isArray(markers) || !markers.length) return null;
    const rect = el.getBoundingClientRect();
    const Vec = e.camera.position.constructor as new () => any;
    let best: { m: any; x: number; y: number } | null = null;
    let bestD = HIT_PX;
    for (const m of markers) {
      if (!m?.mesh?.visible) continue;
      const v = m.mesh.getWorldPosition(new Vec());
      v.project(e.camera);
      if (!(v.z > -1 && v.z < 1)) continue;
      const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestD) { bestD = d; best = { m, x: sx, y: sy }; }
    }
    return best;
  };

  const downs = new Map<number, { x: number; y: number; t: number }>();
  let multi = false;
  window.addEventListener('pointerdown', (ev) => {
    if (tip) hide();
    if (ev.target !== el) return;
    downs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, t: Date.now() });
    if (downs.size > 1) multi = true;
  }, true);
  window.addEventListener('pointercancel', (ev) => {
    downs.delete(ev.pointerId);
    if (downs.size === 0) multi = false;
  }, true);
  window.addEventListener('pointerup', (ev) => {
    const d = downs.get(ev.pointerId);
    downs.delete(ev.pointerId);
    const wasMulti = multi;
    if (downs.size === 0) multi = false;
    if (!d || wasMulti || !phone() || ev.target !== el || ev.button > 0) return;
    if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > TAP_PX || Date.now() - d.t > TAP_MS) return;
    let found: { m: any; x: number; y: number } | null = null;
    try { found = hit(ev.clientX, ev.clientY); } catch { found = null; }
    if (!found) return;
    if ('down' in e) e.down = null; // the tap belongs to the point: do not select what lies under it
    show(found.m, found.x, found.y);
  }, true);

  try { e.controls?.addEventListener?.('change', () => { if (tip && Date.now() - shownAt > CAMERA_GRACE_MS) hide(); }); } catch { /* no controls events */ }
}
