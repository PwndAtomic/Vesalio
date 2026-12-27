// Extra menu: share link, ruler, drawing (saved as PNG), and peeling the layers one by one; more tools live in more.tsx.
// A Share button sits in the info panel next to the favourite and learned buttons.
// It reaches the viewer through window.__vesalioEngine (see scripts/web-patch8.mjs) and never changes the engine itself.
// The button sits in the left rail (computer) or in the top bar (phone). Study+ opens from here too.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { MoreTools, startMore } from './more';
import { encodeSession, decodeSession } from './shareCodec';
import './extras.css';

/* eslint-disable @typescript-eslint/no-explicit-any */
const eng = (): any => (window as any).__vesalioEngine ?? null;
const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (isNl() ? a : b);

// ---------------------------------------------------------------- share link
// Compact: numbers are rounded and the session is deflated (see shareCodec.ts); old #v= links still work.
async function makeLink(): Promise<string | null> {
  const e = eng();
  if (!e?.exportSession) return null;
  const token = await encodeSession(e.exportSession());
  const native = /Electron/.test(navigator.userAgent) || !!(window as any).Capacitor?.isNativePlatform?.();
  const base = !native && /^https?:$/.test(location.protocol) && location.hostname !== 'localhost' ? location.origin + location.pathname : 'https://pwndatomic.github.io/Vesalio/';
  return base + '#' + token;
}

/** Copies the link (on a touch screen the share sheet is tried first). Returns what happened. */
async function shareCurrent(): Promise<'shared' | 'copied' | 'prompt' | null> {
  const link = await makeLink();
  if (!link) return null;
  const touch = !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (touch && (navigator as any).share) {
    try { await (navigator as any).share({ title: 'Vesalio', url: link }); return 'shared'; } catch { /* cancelled: copy instead */ }
  }
  try { await navigator.clipboard.writeText(link); return 'copied'; }
  catch { window.prompt(T('Kopieer deze link', 'Copy this link'), link); return 'prompt'; }
}

async function readLink(): Promise<unknown | null> {
  const m = /[#&](v|z)=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!m) return null;
  return decodeSession(m[1]!, m[2]!);
}

function applyLinkWhenReady(): void {
  if (!/[#&][vz]=/.test(location.hash)) return;
  void readLink().then((session) => {
    if (!session) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const e = eng();
      if (++tries > 200) { window.clearInterval(timer); return; }
      if (!e || !e.ready) return;
      window.clearInterval(timer);
      window.setTimeout(() => {
        try { void e.applySession({ version: 1, ...(session as object) }); } catch { /* an old or damaged link */ }
        try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ignore */ }
      }, 1500);
    }, 300);
  });
}

// ---------------------------------------------------------------- ruler
// Clicks are caught on the window (the click does not have to land exactly on the canvas), only visible meshes are tested,
// and a bar at the top says what to do and shows the distance. Esc or the Stop button ends it.
class Measure {
  private pts: THREE.Vector3[] = [];
  private svg: SVGSVGElement | null = null;
  private chip: HTMLDivElement | null = null;
  private label: HTMLSpanElement | null = null;
  private raf = 0;
  private down: { x: number; y: number; t: number } | null = null;
  private el: HTMLCanvasElement | null = null;
  private upHandler: ((ev: Event) => void) | null = null;
  private readonly ray = new THREE.Raycaster();
  active = false;
  onStop: (() => void) | null = null;

  private distanceText(): string {
    const m = this.pts[0]!.distanceTo(this.pts[1]!) * 100; // world units are metres
    return m < 1 ? (m * 10).toFixed(1) + ' mm' : m < 100 ? m.toFixed(1) + ' cm' : (m / 100).toFixed(2) + ' m';
  }
  private status(note = ''): void {
    if (!this.label) return;
    if (this.pts.length === 0) this.label.innerHTML = note || T('Meten: klik op het eerste punt', 'Measure: click the first point');
    else if (this.pts.length === 1) this.label.innerHTML = note || T('Klik op het tweede punt', 'Click the second point');
    else this.label.innerHTML = T('Afstand', 'Distance') + ': <b>\u2248 ' + this.distanceText() + '</b> \u00b7 ' + T('klik voor een nieuwe meting', 'click for a new measurement');
  }
  private inside(ev: PointerEvent): boolean {
    if (!this.el) return false;
    const t = ev.target as HTMLElement | null;
    if (t?.closest?.('button, input, select, textarea, a, label, .ex-menu, .ex-ruler-chip, [role="dialog"], .web-rail, .web-right, .web-dock, .web-controls, .web-studio, .web-pop, .info-wrap, .sidebar, .navbar, .tools-wrap, .modal')) return false;
    const r = this.el.getBoundingClientRect();
    return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
  }
  private pick(ev: PointerEvent): THREE.Vector3 | null {
    const e = eng();
    if (!e || !this.el) return null;
    const r = this.el.getBoundingClientRect();
    const meshes: THREE.Object3D[] = [];
    e.modelRoot.traverseVisible((o: any) => { if (o.isMesh) meshes.push(o); });
    this.ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), e.camera);
    const hit = this.ray.intersectObjects(meshes, false)[0];
    return hit ? hit.point.clone() : null;
  }
  private onDown = (ev: PointerEvent): void => { this.down = this.inside(ev) ? { x: ev.clientX, y: ev.clientY, t: performance.now() } : null; };
  private onUp = (ev: PointerEvent): void => {
    const d = this.down; this.down = null;
    if (!d || !this.inside(ev) || Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 6 || performance.now() - d.t > 600) return;
    const p = this.pick(ev);
    if (!p) { this.status(T('Geen onderdeel geraakt: klik op het model', 'Nothing hit: click on the model')); return; }
    if (this.pts.length >= 2) this.pts = [];
    this.pts.push(p);
    this.status();
  };
  private onKey = (ev: KeyboardEvent): void => { if (ev.key === 'Escape') { this.stop(); this.onStop?.(); } };
  private draw = (): void => {
    const e = eng();
    if (!this.active || !e || !this.svg || !this.el) return;
    const r = this.el.getBoundingClientRect(), host = this.svg.getBoundingClientRect();
    const sc = this.pts.map((p) => { const v = p.clone().project(e.camera); return { x: (v.x * 0.5 + 0.5) * r.width + r.left - host.left, y: (-v.y * 0.5 + 0.5) * r.height + r.top - host.top, behind: v.z > 1 }; });
    let s = '';
    if (sc.length === 2 && !sc[0]!.behind && !sc[1]!.behind) {
      const text = this.distanceText();
      const mx = (sc[0]!.x + sc[1]!.x) / 2, my = (sc[0]!.y + sc[1]!.y) / 2;
      s += `<line x1="${sc[0]!.x}" y1="${sc[0]!.y}" x2="${sc[1]!.x}" y2="${sc[1]!.y}" stroke="#ffd23f" stroke-width="2"/>`;
      s += `<rect x="${mx - 38}" y="${my - 28}" width="76" height="22" rx="11" fill="#14161b" fill-opacity=".85"/><text x="${mx}" y="${my - 13}" fill="#ffd23f" font-size="12" font-weight="700" text-anchor="middle">${text}</text>`;
    }
    for (const c of sc) if (!c.behind) s += `<circle cx="${c.x}" cy="${c.y}" r="5" fill="#ffd23f" stroke="#14161b" stroke-width="2"/>`;
    this.svg.innerHTML = s;
    this.raf = requestAnimationFrame(this.draw);
  };
  start(): boolean {
    const e = eng();
    const stage = document.querySelector('.stage') as HTMLElement | null;
    if (!e || !stage || !e.modelRoot) return false;
    this.el = e.renderer.domElement as HTMLCanvasElement;
    this.upHandler = e.onPointerUp ?? null;
    if (this.upHandler) this.el.removeEventListener('pointerup', this.upHandler); // a click measures, it does not select
    window.addEventListener('pointerdown', this.onDown, true);
    window.addEventListener('pointerup', this.onUp, true);
    window.addEventListener('keydown', this.onKey);
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'ex-measure');
    stage.appendChild(this.svg);
    const chip = document.createElement('div');
    chip.className = 'ex-ruler-chip glass';
    this.label = document.createElement('span');
    const stop = document.createElement('button');
    stop.type = 'button'; stop.className = 'chip'; stop.textContent = T('Stop', 'Stop');
    stop.addEventListener('click', () => { this.stop(); this.onStop?.(); });
    chip.append(this.label, stop);
    document.body.appendChild(chip);
    this.chip = chip;
    this.pts = []; this.active = true;
    this.status();
    this.raf = requestAnimationFrame(this.draw);
    return true;
  }
  stop(): void {
    if (!this.active) return;
    this.active = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('pointerdown', this.onDown, true);
    window.removeEventListener('pointerup', this.onUp, true);
    window.removeEventListener('keydown', this.onKey);
    if (this.el && this.upHandler) this.el.addEventListener('pointerup', this.upHandler);
    this.svg?.remove(); this.svg = null;
    this.chip?.remove(); this.chip = null; this.label = null;
    this.pts = [];
  }
}

// ---------------------------------------------------------------- drawing
interface Stroke { c: string; w: number; p: [number, number][] }
class Draw {
  private strokes: Stroke[] = [];
  private cur: Stroke | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private bar: HTMLDivElement | null = null;
  private ro: ResizeObserver | null = null;
  private color = '#ff6b5b';
  private width = 4;
  active = false;
  onClose: (() => void) | null = null;

  private ensure(): boolean {
    if (this.canvas) return true;
    const stage = document.querySelector('.stage') as HTMLElement | null;
    if (!stage) return false;
    const c = document.createElement('canvas');
    c.className = 'ex-draw';
    stage.appendChild(c);
    c.addEventListener('pointerdown', (ev) => { if (!this.active) return; c.setPointerCapture(ev.pointerId); this.cur = { c: this.color, w: this.width, p: [this.norm(ev)] }; this.strokes.push(this.cur); });
    c.addEventListener('pointermove', (ev) => { if (!this.cur) return; this.cur.p.push(this.norm(ev)); this.redraw(); });
    const end = (): void => { this.cur = null; };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    this.ro = new ResizeObserver(() => this.redraw()); this.ro.observe(stage);
    this.canvas = c;
    this.redraw();
    return true;
  }
  private norm(ev: PointerEvent): [number, number] { const r = this.canvas!.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height]; }
  private paint(ctx: CanvasRenderingContext2D, w: number, h: number, k: number): void {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of this.strokes) {
      ctx.strokeStyle = s.c; ctx.lineWidth = s.w * k; ctx.beginPath();
      s.p.forEach((q, i) => { if (i === 0) ctx.moveTo(q[0] * w, q[1] * h); else ctx.lineTo(q[0] * w, q[1] * h); });
      if (s.p.length === 1) ctx.lineTo(s.p[0]![0] * w + 0.1, s.p[0]![1] * h);
      ctx.stroke();
    }
  }
  private redraw(): void {
    const c = this.canvas; if (!c) return;
    const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.paint(ctx, r.width, r.height, 1);
  }
  start(): boolean {
    if (!this.ensure()) return false;
    this.active = true;
    this.canvas!.style.pointerEvents = 'auto';
    this.buildBar();
    return true;
  }
  stop(): void {
    this.active = false;
    if (this.canvas) this.canvas.style.pointerEvents = 'none';
    this.bar?.remove(); this.bar = null;
  }
  clear(): void { this.strokes = []; this.redraw(); }
  private buildBar(): void {
    this.bar?.remove();
    const bar = document.createElement('div');
    bar.className = 'ex-drawbar glass';
    const add = (label: string, fn: () => void, cls = ''): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip ' + cls; b.textContent = label; b.addEventListener('click', fn); bar.appendChild(b); return b; };
    for (const col of ['#ff6b5b', '#59d2e0', '#ffd23f', '#ffffff']) {
      const b = add('', () => { this.color = col; bar.querySelectorAll('.ex-col').forEach((x) => x.classList.remove('on')); b.classList.add('on'); }, 'ex-col' + (col === this.color ? ' on' : ''));
      b.style.background = col; b.setAttribute('aria-label', col);
    }
    add(T('Dun', 'Thin'), () => { this.width = 2; });
    add(T('Dik', 'Thick'), () => { this.width = 7; });
    add(T('Ongedaan', 'Undo'), () => { this.strokes.pop(); this.redraw(); });
    add(T('Wis', 'Clear'), () => this.clear());
    add('PNG', () => { void this.save(); }, 'ex-primary');
    add(T('Klaar', 'Done'), () => { this.stop(); this.onClose?.(); });
    document.body.appendChild(bar);
    this.bar = bar;
  }
  async save(): Promise<void> {
    const e = eng();
    if (!e?.captureImage) return;
    const url: string = e.captureImage(false, 1);
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('image')); img.src = url; }).catch(() => undefined);
    if (!img.width) return;
    const out = document.createElement('canvas');
    out.width = img.width; out.height = img.height;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const cssW = this.canvas?.getBoundingClientRect().width || img.width;
    this.paint(ctx, out.width, out.height, out.width / cssW);
    await (window as any).osteo.saveScreenshot(out.toDataURL('image/png'));
  }
}

// ---------------------------------------------------------------- peeling the layers
const ALL = ['skeleton', 'joints', 'ligaments', 'muscles', 'nerves', 'vessels', 'organs'];
const GROUPS = [['muscles'], ['vessels', 'nerves'], ['organs'], ['ligaments', 'joints']];
const STEP_NAMES: [string, string][] = [['Alle lagen', 'All layers'], ['Zonder spieren', 'Without muscles'], ['Zonder spieren, vaten en zenuwen', 'Without muscles, vessels and nerves'], ['Zonder ook organen', 'Without organs as well'], ['Alleen het skelet', 'Skeleton only']];
async function applyPeel(step: number): Promise<boolean> {
  const e = eng();
  if (!e?.setLayerVisible) return false;
  const hidden = new Set(GROUPS.slice(0, step).flat());
  for (const id of ALL) {
    const on = !hidden.has(id);
    if (on) { try { e.setLayerVisible(id, true); await e.ensureLayer?.(id); } catch { /* layer not available */ } }
    else e.setLayerVisible(id, false);
  }
  return true;
}

const measure = new Measure();
const draw = new Draw();

// ---------------------------------------------------------------- share button in the info panel
const SHARE_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
const CHECK_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';

function startInfoShare(): void {
  const add = (): void => {
    const box = document.querySelector('.info-panel .title-actions');
    if (!box || box.querySelector('.ex-share-info')) return;
    const idle = T('Link naar deze weergave kopi\u00ebren', 'Copy a link to this view');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'icon-btn ex-share-info';
    b.setAttribute('aria-label', T('Delen', 'Share'));
    b.title = idle; b.innerHTML = SHARE_SVG;
    b.addEventListener('click', () => {
      void shareCurrent().then((r) => {
        const ok = r === 'copied' || r === 'shared';
        b.innerHTML = ok ? CHECK_SVG : SHARE_SVG;
        b.title = r === 'copied' ? T('Link gekopieerd', 'Link copied') : r === 'shared' ? T('Gedeeld', 'Shared') : idle;
        window.setTimeout(() => { b.innerHTML = SHARE_SVG; b.title = idle; }, 1800);
      });
    });
    box.appendChild(b);
  };
  let timer = 0;
  new MutationObserver(() => { if (!timer) timer = window.setTimeout(() => { timer = 0; add(); }, 120); }).observe(document.body, { childList: true, subtree: true });
  add();
}

// ---------------------------------------------------------------- menu
interface Pos { left: number }
function Menu() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [msg, setMsg] = useState('');
  const [meas, setMeas] = useState(false);
  const [drw, setDrw] = useState(false);
  const [step, setStep] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const toggle = (): void => {
      const l = document.querySelector('.ex-launch') as HTMLElement | null;
      if (l) setPos({ left: Math.max(8, Math.min(window.innerWidth - 290, l.getBoundingClientRect().right + 12)) });
      setMsg('');
      setOpen((o) => !o);
    };
    window.addEventListener('vesalio:extra', toggle);
    return () => window.removeEventListener('vesalio:extra', toggle);
  }, []);
  useEffect(() => {
    draw.onClose = () => setDrw(false);
    measure.onStop = () => setMeas(false);
  }, []);
  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    // the wheel scrolls the menu: nothing above it may swallow the event
    const wheel = (ev: WheelEvent): void => { ev.stopPropagation(); };
    el?.addEventListener('wheel', wheel, { passive: true });
    const away = (ev: Event): void => { const t = ev.target as HTMLElement; if (ref.current && !ref.current.contains(t) && !t.closest?.('.ex-launch')) setOpen(false); };
    const esc = (ev: KeyboardEvent): void => { if (ev.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away, true); window.addEventListener('keydown', esc);
    return () => { el?.removeEventListener('wheel', wheel); document.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', esc); };
  }, [open]);
  if (!open) return null;
  const phone = !!document.querySelector('.app.phone');
  const need = (): any => { const e = eng(); if (!e) setMsg(T('Het 3D-venster is hier nog niet beschikbaar.', 'The 3D view is not available here yet.')); return e; };
  const share = async (): Promise<void> => {
    if (!need()) return;
    const r = await shareCurrent();
    setMsg(r === 'copied' ? T('Link gekopieerd: plak hem waar je wilt.', 'Link copied: paste it anywhere.') : r === 'shared' ? T('Gedeeld.', 'Shared.') : r === null ? T('Delen is hier niet mogelijk.', 'Sharing is not possible here.') : '');
  };
  const toggleMeasure = (): void => {
    if (measure.active) { measure.stop(); setMeas(false); return; }
    if (!need()) return;
    if (draw.active) { draw.stop(); setDrw(false); }
    if (measure.start()) { setMeas(true); setOpen(false); } else setMsg(T('Meten is hier niet beschikbaar.', 'Measuring is not available here.'));
  };
  const toggleDraw = (): void => {
    if (draw.active) { draw.stop(); setDrw(false); return; }
    if (!need()) return;
    if (measure.active) { measure.stop(); setMeas(false); }
    if (draw.start()) { setDrw(true); setOpen(false); }
  };
  const peel = async (d: number): Promise<void> => {
    if (!need()) return;
    const n = Math.min(STEP_NAMES.length - 1, Math.max(0, step + d));
    setStep(n);
    if (!(await applyPeel(n))) setMsg(T('Lagen wisselen is hier niet mogelijk.', 'Switching layers is not possible here.'));
  };
  // on a computer the menu starts at the top and is as tall as the window; what does not fit scrolls
  const style = phone ? undefined : { left: pos?.left ?? 84, top: 12, maxHeight: 'calc(100vh - 24px)' };
  return (
    <div ref={ref} className={'ex-menu glass' + (phone ? ' phone' : '')} style={style} role="menu">
      <button className="chip" role="menuitem" onClick={() => { setOpen(false); window.dispatchEvent(new Event('vesalio:study')); }}>Study+ <small>Ctrl+Shift+L</small></button>
      <button className="chip" role="menuitem" onClick={() => { void share(); }}>{T('Link delen (huidige weergave)', 'Share link (current view)')}</button>
      <button className={'chip' + (meas ? ' selected' : '')} role="menuitem" onClick={toggleMeasure}>{T('Meten (liniaal)', 'Measure (ruler)')}</button>
      <button className={'chip' + (drw ? ' selected' : '')} role="menuitem" onClick={toggleDraw}>{T('Tekenen en PNG opslaan', 'Draw and save PNG')}</button>
      <div className="ex-peel">
        <button className="chip" aria-label={T('Vorige', 'Previous')} onClick={() => { void peel(-1); }}>◀</button>
        <span>{T('Lagen afpellen', 'Peel layers')}<small>{T(STEP_NAMES[step]![0], STEP_NAMES[step]![1])}</small></span>
        <button className="chip" aria-label={T('Volgende', 'Next')} onClick={() => { void peel(1); }}>▶</button>
      </div>
      <MoreTools setMsg={setMsg} need={need} close={() => setOpen(false)} />
      {msg && <p className="ex-msg" role="status">{msg}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- launcher
function inject(): boolean {
  if (document.querySelector('.ex-launch')) return true;
  const rail = document.querySelector('.web-rail');
  const top = document.querySelector('.ptop');
  const host = rail ?? top;
  if (!host) return false;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = rail ? 'text ex-launch' : 'chip ex-launch';
  b.textContent = rail ? '+' : T('Extra', 'Extra');
  b.setAttribute('data-tip', 'Extra');
  b.setAttribute('aria-label', 'Extra');
  host.appendChild(b);
  return true;
}

export function mountExtras(): void {
  const el = document.createElement('div');
  el.id = 'extras-root';
  document.body.appendChild(el);
  createRoot(el).render(<Menu />);
  // one click listener for every launcher button (works even if the page re-creates the rail)
  document.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement | null;
    if (t?.closest?.('.ex-launch, .ex-fab')) { ev.stopPropagation(); window.dispatchEvent(new Event('vesalio:extra')); }
  }, true);
  let timer = 0;
  new MutationObserver(() => { if (!timer && !document.querySelector('.ex-launch')) timer = window.setTimeout(() => { timer = 0; inject(); }, 400); }).observe(document.body, { childList: true, subtree: true });
  window.setTimeout(() => {
    if (!inject() && !document.querySelector('.ex-fab')) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip ex-fab'; b.textContent = 'Extra';
      document.body.appendChild(b);
    }
  }, 6000);
  applyLinkWhenReady();
  startInfoShare();
  startMore();
}
