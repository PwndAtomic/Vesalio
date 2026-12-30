// Phone camera, on top of the camera rig of viewer/engine.ts (scripts/ios-patch18.mjs: rigZoom, rigPan, onRigMove ...) without changing the engine source (many build patches rewrite it). It hooks the running engine (window.__vesalioEngine).
// Only for touch screens; the mouse and wheel paths of the engine, and everything on a computer, stay exactly as they were.
// 0. The size of the body: engine.bodyBox() also counted the 551 landmark markers (hidden ones too) and other helper objects: a skeleton of 1.70 m came out at 20.7 m, so the start zoom was 4% and a body part showed only the black background.
//    It is replaced by the bounds of the geometry of entry.meshes of the entries that are really SHOWN (visible, not faded out, a material with opacity), cached until the set of shown parts changes. The box of one structure (subjectBox) is made the same way,
//    and engine.boxOfTarget() (focus on a structure, the Isolate button) too: a structure is its own meshes (or the meshes of its members), the whole body is bodyBox(), a region or division is the old box cut to the body (a shoulder blade of 16 cm came out at 2.15 m).
//    Without any shown mesh the old calculation is used. The zoom limit of the touch camera is 8 m (the engine had 5, the zoom buttons 3.6): a whole body on a small screen needs more than that.
//    Body parts (Studeren, engine.setTools({ bodyPart })): an isolation from before is cleared (otherwise the new part showed 0 structures), the cache is cleared, a flight in progress is stopped before studyView,
//    and studyView frames again 250 ms and 700 ms later, because the parts need a moment before they are shown or hidden. The size is written to the log ("phoneCamera: box").
// 1. Start: the whole body fills 85% of the free height (between the top bar and the sheet or tab bar) and fits the width (engine.phoneStart is replaced).
// 2. Pinch zooms around the point between the two fingers (the engine zoomed to the centre of the body); two fingers also move the picture; one finger turns. Touch follows the finger more tightly (rig speed 60 instead of 30).
//    Zoom sensitivity for touch: a row in More (0.5 to 2, saved as osteo.zoomSens).
// 3. Manual zoom wins: for 5 s after a pinch a new selection does not move the camera. A selection that is already well in view (not behind a panel, 12% to 100% of the free height) does not move the camera either.
// 4. One double-tap handler: a double tap on a structure flies smoothly to its detail view (engine.focusDetail). The engine used to isolate the part (openApart); the Isolate button still does that.
// 5. When a panel opens or closes, a subject that is now larger than the free space is zoomed out to 90% of it (not within 8 s of a manual zoom).
// 6. A small reset button under the view cube puts the camera back on the whole body (phoneStart). It hides while a dialog or a panel is open (phoneTidy.css).
// In landscape on a phone (short and wide) the panel stands at the side and the tab bar at the left, so nothing lies at the bottom: the free height is then the whole height below the top bar (phoneLayout.css).
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three';
import './phoneCamera.css';
import { mobileInsets } from '../mobile/layout';

const SENS_KEY = 'osteo.zoomSens', FILL = 0.85, MANUAL_MS = 5000, REFIT_QUIET_MS = 8000, TOUCH_SPEED = 60, MAX_DIST = 8;
const isPhone = (): boolean => !!document.querySelector('.app.phone');
const coarse = (): boolean => { try { return window.matchMedia('(pointer: coarse)').matches; } catch { return false; } };
const landscape = (): boolean => { try { return window.matchMedia('(orientation: landscape) and (max-height: 520px)').matches; } catch { return false; } };
const sens = (): number => { try { const v = Number(localStorage.getItem(SENS_KEY)); return v >= 0.5 && v <= 2 ? v : 1; } catch { return 1; } };
const nl = (): boolean => (document.documentElement.lang || 'nl').toLowerCase().startsWith('nl');
const hashStr = (s: string): number => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; };

/** The free part of the screen, measured as PhoneChrome measures it: below the top bar, above the sheet, the card or the tab bar (in landscape: nothing at the bottom). */
function free(): { top: number; bottom: number } {
  if(document.documentElement.classList.contains('m2'))return mobileInsets();
  const bar = document.querySelector('.ptop,.m2-top') as HTMLElement | null, low = [...document.querySelectorAll<HTMLElement>('.sheet,.peek,.m2-sheet,.m2-peek,.vs-mw')].filter(e=>{ const r=e.getBoundingClientRect();return r.height>0 && r.width>=innerWidth*.65 && getComputedStyle(e).visibility!=='hidden' && getComputedStyle(e).display!=='none'; }).sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)[0], tab = document.querySelector('.tabbar,.m2-tabs') as HTMLElement | null;
  const top = bar ? bar.getBoundingClientRect().bottom : 8;
  if (landscape() && !document.documentElement.classList.contains('m2')) return { top, bottom: 0 };
  const bottom = low ? window.innerHeight - low.getBoundingClientRect().top : tab ? tab.getBoundingClientRect().height : 60;
  return { top, bottom: Math.min(bottom, window.innerHeight * 0.62) };
}

/** The box of the geometry of these meshes in world space (no markers, no helper objects). */
function meshesBox(meshes: THREE.Mesh[], into: THREE.Box3, tmp: THREE.Box3): void {
  for (const m of meshes) {
    const g = m.geometry;
    if (!g) continue;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!g.boundingBox) continue;
    m.updateWorldMatrix(true, false);
    tmp.copy(g.boundingBox).applyMatrix4(m.matrixWorld);
    into.union(tmp);
  }
}

let manualAt = 0;
let tapFlag = false;

function hook(e: any): void {
  if (e.__vsCam) return;
  e.__vsCam = true;
  const el: HTMLCanvasElement = e.renderer.domElement;
  if (coarse()) e.controls.maxDistance = Math.max(e.controls.maxDistance, MAX_DIST);

  // ---- 0. the size of the body from the geometry of the shown entries, cached
  const bodyBox0 = e.bodyBox.bind(e);
  const hashes = new Map<string, number>();
  let cacheKey = '', cacheBox: THREE.Box3 | null = null;
  const shown = (en: any): boolean => {
    if (!en.root.visible || !en.meshes.length || e.layers.get(en.layer)?.group.visible === false || (en.effective ?? 1) <= 0.02) return false;
    const mats: any[] = en.materials ?? [];
    return mats.length === 0 || mats.some((m) => m.visible !== false && (m.opacity ?? 1) > 0.02);
  };
  const worldBox = (ens: any[]): THREE.Box3 => { const box = new THREE.Box3(), tmp = new THREE.Box3(); for (const en of ens) meshesBox(en.meshes, box, tmp); return box; };
  e.bodyBox = (): THREE.Box3 => {
    let n = 0, h = 0;
    const list: any[] = [];
    for (const en of e.entries.values()) {
      if (!shown(en)) continue;
      list.push(en);
      let x = hashes.get(en.id);
      if (x === undefined) { x = hashStr(en.id); hashes.set(en.id, x); }
      n++; h = (h + x) | 0;
    }
    const key = n + ':' + h + ':' + (e.moveRevision ?? 0) + ':' + (e.explodeSpring?.value ?? 0);
    if (cacheBox && key === cacheKey) return cacheBox.clone();
    e.modelRoot.updateMatrixWorld(true);
    const box = worldBox(list);
    if (box.isEmpty()) return bodyBox0();
    cacheKey = key; cacheBox = box;
    const s = box.getSize(new THREE.Vector3());
    try { (window as any).osteo?.log?.('info', `phoneCamera: box entries=${n} size=(${s.x.toFixed(2)}, ${s.y.toFixed(2)}, ${s.z.toFixed(2)}) m`); } catch { /* the log is only a help */ }
    return box.clone();
  };

  // the box of a focus target: a structure is its own meshes (or those of its members), never its markers
  const boxOfTarget0 = typeof e.boxOfTarget === 'function' ? e.boxOfTarget.bind(e) : null;
  if (boxOfTarget0) e.boxOfTarget = (...args: any[]) => {
    const t = args[0];
    if (t?.kind === 'structure') {
      const en = e.entries.get(t.id);
      const ens: any[] = en?.meshes?.length ? [en] : ((en?.structure?.members ?? []) as string[]).map((id) => e.entries.get(id)).filter((x: any) => x?.meshes?.length);
      if (ens.length) { e.modelRoot.updateMatrixWorld(true); const b = worldBox(ens); if (!b.isEmpty()) return b; }
    } else if (t?.kind === 'body') {
      const b = e.bodyBox();
      if (!b.isEmpty()) return b;
    }
    const b0: THREE.Box3 = boxOfTarget0(...args);
    const body: THREE.Box3 = e.bodyBox();
    if (b0 && !b0.isEmpty() && !body.isEmpty()) { const cut = b0.clone().intersect(body); if (!cut.isEmpty()) return cut; }
    return b0;
  };

  // body parts: clear an old isolation and the cache when one is chosen, stop a flight before studyView, frame again when the parts have settled
  const setTools0 = e.setTools?.bind(e);
  if (setTools0) e.setTools = (p: any) => {
    const part = p && 'bodyPart' in p;
    if (part) { cacheKey = ''; if (e.isolatedIds) { try { e.showAll(); } catch { /* nothing to clear */ } } }
    const r = setTools0(p);
    if (part) cacheKey = '';
    return r;
  };
  let studyRequest=0;
  const studyView0 = e.studyView?.bind(e);
  if (studyView0) e.studyView = (v: string) => {
    cacheKey = '';
    if (e.flying) e.cancelFlight();
    studyView0(v);
    const request=++studyRequest;
    for (const ms of [250, 700]) window.setTimeout(() => { if (request===studyRequest && e.studyOn && Date.now()-manualAt>MANUAL_MS) { cacheKey = ''; if (e.flying) e.cancelFlight(); studyView0(v); } }, ms);
  };

  const project = (box: THREE.Box3): { x0: number; x1: number; y0: number; y1: number; behind: boolean } => {
    const r = el.getBoundingClientRect(), v = new THREE.Vector3();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, behind = false;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(e.camera);
      if (v.z > 1 || v.z < -1 || !Number.isFinite(v.x) || !Number.isFinite(v.y)) behind = true;
      const px = r.left + (v.x * 0.5 + 0.5) * r.width, py = r.top + (-v.y * 0.5 + 0.5) * r.height;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    return { x0, x1, y0, y1, behind };
  };
  const subjectBox = (id: string | null): THREE.Box3 | null => {
    if (id && typeof e.boxOfTarget === 'function') { const b=e.boxOfTarget({kind:'structure',id}); if(b && !b.isEmpty()) return b; }
    const en = id ? e.entries?.get(id) : null;
    if (en?.meshes?.length) { const b = new THREE.Box3(); meshesBox(en.meshes, b, new THREE.Box3()); if (!b.isEmpty()) return b; }
    const b = e.bodyBox?.();
    return b && !b.isEmpty() ? b : null;
  };

  // ---- 2. pinch around the fingers, tighter following on touch
  const zoomAt = (k: number, cx: number, cy: number, speed: number): void => {
    e.rigEnsure();
    const g = e.rigGoal, r = el.getBoundingClientRect(), f = e.rigFocalPx();
    const nd = Math.min(e.controls.maxDistance, Math.max(e.controls.minDistance, g.dist * k));
    const ke = nd / g.dist;
    if (ke === 1) return;
    const sx = cx - (r.left + r.width / 2), sy = (r.top + r.height / 2 - e.insetShift) - cy;
    const px = -g.ax * f, py = -g.ay * f;
    g.dist = nd;
    g.ax = -(sx - (sx - px) / ke) / f;
    g.ay = -(sy - (sy - py) / ke) / f;
    e.rigClamp(); e.rigSpeed = speed; e.invalidate();
  };
  const move = (ev: PointerEvent): void => {
    const pts: Map<number, { x: number; y: number }> = e.rigPts, p = pts.get(ev.pointerId);
    if (!p) return;
    const sp = ev.pointerType === 'mouse' ? 30 : TOUCH_SPEED;
    if (pts.size === 1) {
      const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
      p.x = ev.clientX; p.y = ev.clientY;
      if(Math.abs(dx)+Math.abs(dy)>2)manualAt=Date.now();
      if (e.rigMode === 'rotate' && e.studyOn) { const f0 = e.rigFocalPx(); e.rigPan(-dx / f0, dy / f0, sp); }
      else if (e.rigMode === 'rotate') { const s = Math.PI / Math.min(660, Math.max(260, Math.min(e.viewW, e.viewH))); e.rigOrbit(-dx * s, dy * s, sp); }
      else if (e.rigMode === 'pan') { const f = e.rigFocalPx(); e.rigPan(-dx / f, dy / f, sp); }
    } else if (pts.size === 2) {
      const a = [...pts.values()];
      const ox = (a[0]!.x + a[1]!.x) / 2, oy = (a[0]!.y + a[1]!.y) / 2;
      p.x = ev.clientX; p.y = ev.clientY;
      const nx = (a[0]!.x + a[1]!.x) / 2, ny = (a[0]!.y + a[1]!.y) / 2;
      const span = e.rigSpanNow();
      if (e.rigSpan > 4 && span > 4) { manualAt = Date.now(); zoomAt(Math.pow(e.rigSpan / span, sens()), nx, ny, sp); }
      e.rigSpan = span;
      const f = e.rigFocalPx();
      e.rigPan(-(nx - ox) / f, (ny - oy) / f, sp);
    }
  };
  if (coarse()) {
    el.removeEventListener('pointermove', e.onRigMove);
    e.onRigMove = move;
    el.addEventListener('pointermove', move);
  }

  // ---- 3. manual zoom wins, a well visible selection does not move the camera
  const wellInView = (id: string): boolean => {
    const box = subjectBox(id);
    if (!box) return false;
    const p = project(box), fr = free(), freeH = el.getBoundingClientRect().height - fr.top - fr.bottom, h = p.y1 - p.y0;
    return !p.behind && p.y0 >= el.getBoundingClientRect().top + fr.top - 4 && p.y1 <= el.getBoundingClientRect().bottom - fr.bottom + 4 && p.x0 >= el.getBoundingClientRect().left - 4 && p.x1 <= el.getBoundingClientRect().right + 4 && h >= freeH * 0.12 && h <= freeH;
  };
  const setFocus0 = e.setFocus.bind(e);
  e.setFocus = (t: any, o: any = {}) => {
    if (isPhone() && t?.kind === 'structure' && !o.detail && !o.forceCamera && !o.keepCamera && (Date.now() - manualAt < MANUAL_MS || wellInView(t.id))) o = { ...o, keepCamera: true };
    return setFocus0(t, o);
  };

  // ---- 4. one double-tap handler: a tap on the canvas that ends in openApart (the engine's double tap) becomes a smooth detail zoom
  const openApart0 = e.openApart.bind(e);
  e.openApart = (id: string) => (isPhone() && tapFlag ? e.focusDetail(id) : openApart0(id));

  // ---- 1. start: 85% of the free height, and the width of the body also fits
  e.phoneStart = (): void => {
    const box = e.bodyBox();
    if (box.isEmpty()) return;
    if (e.flying) e.cancelFlight();
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const tanV = Math.tan(THREE.MathUtils.degToRad(e.camera.fov / 2)), aspect = Math.max(0.3, e.viewW / Math.max(1, e.viewH)), fr = free();
    const freePx = Math.max(100, el.getBoundingClientRect().height - fr.top - fr.bottom), viewPx = Math.max(1, el.clientHeight || window.innerHeight);
    const byHeight = (size.y * viewPx) / (2 * tanV * FILL * freePx), byWidth = size.x / (2 * tanV * aspect * 0.95);
    const dist = Math.max(byHeight, byWidth) + size.z / 2;
    e.controls.target.copy(c);
    e.camera.position.set(c.x, c.y, c.z + dist);
    e.camera.lookAt(c);
    e.camera.updateMatrixWorld();
    e.rigStale = true;
    e.rigEnsure();
    e.markMotion();
    e.invalidate();
  };

  // ---- 5. a panel opens or closes: the subject must still fit the free space (in landscape the bottom is free: PhoneChrome measures the side panel as a bottom sheet, so it is told 0)
  let fitTimer = 0;
  const setInsets0 = e.setViewInsets.bind(e);
  e.setViewInsets = (top: number, bottom: number) => {
    setInsets0(top, isPhone() && landscape() && !document.documentElement.classList.contains('m2') ? 0 : bottom);
    window.clearTimeout(fitTimer);
    fitTimer = window.setTimeout(() => {
      if (!isPhone() || e.studyOn || e.isMoveMode?.() || Date.now() - manualAt < REFIT_QUIET_MS) return;
      const box = subjectBox(e.selectionId ?? null);
      if (!box) return;
      const p = project(box), fr = free(), freeH = el.getBoundingClientRect().height - fr.top - fr.bottom, h = p.y1 - p.y0;
      const w=p.x1-p.x0, freeW=Math.max(100,el.getBoundingClientRect().width);
      if (p.behind || (h <= freeH && w <= freeW)) return;
      e.rigEnsure();
      e.rigGoal.dist = Math.min(e.controls.maxDistance, e.rigGoal.dist * Math.max(1,h / (Math.max(120,freeH)*0.9),w/(freeW*0.9)));
      e.rigClamp(); e.rigSpeed = 8; e.invalidate();
    }, 500);
  };
}

// the double-tap flag: set while a pointer-up on the canvas is being handled (the engine reacts in the same event)
window.addEventListener('pointerup', (ev) => {
  if ((ev.target as HTMLElement | null)?.classList?.contains('viewer-canvas')) { tapFlag = true; window.setTimeout(() => { tapFlag = false; }, 0); }
}, true);

function chrome(): void {
  if (!isPhone()) return;
  const cube = document.querySelector('.pcube') as HTMLElement | null;
  let btn = document.querySelector('.vs-cam-reset') as HTMLButtonElement | null;
  if (cube) {
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'vs-cam-reset';
      const label = nl() ? 'Camera herstellen' : 'Reset camera';
      btn.setAttribute('aria-label', label); btn.title = label;
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';
      btn.addEventListener('click', () => (window as any).__vesalioEngine?.phoneStart?.());
      document.body.appendChild(btn);
    }
    const r = cube.getBoundingClientRect();
    btn.style.left = Math.round(r.left + r.width / 2 - 22) + 'px';
    btn.style.top = Math.round(r.bottom + 6) + 'px';
  }
  document.querySelectorAll<HTMLElement>('.sheet .more-list').forEach((list) => {
    if (list.querySelector('.vs-zoom-sens') || !list.closest('.sheet')?.getAttribute('aria-label')?.match(/^(Meer|More)$/)) return;
    const row = document.createElement('label');
    row.className = 'vs-zoom-sens';
    const t = document.createElement('span');
    t.textContent = nl() ? 'Zoomgevoeligheid' : 'Zoom sensitivity';
    const input = document.createElement('input');
    input.type = 'range'; input.min = '0.5'; input.max = '2'; input.step = '0.1'; input.value = String(sens());
    input.addEventListener('input', () => { try { localStorage.setItem(SENS_KEY, input.value); } catch { /* storage not available */ } });
    row.append(t, input);
    list.appendChild(row);
  });
}

const poll = window.setInterval(() => {
  const e = (window as any).__vesalioEngine;
  if (e && e.rigPts && e.setFocus && e.setViewInsets && e.bodyBox && document.querySelector('.app.phone')) { hook(e); window.clearInterval(poll); }
}, 400);
let raf = 0;
window.setInterval(() => { if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; chrome(); }); }, 500);
window.addEventListener('resize', chrome);
