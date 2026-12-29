// A short, skippable, interactive tour of the 3D model for a new user, built around ONE bone: the right shoulder blade (scapula dextra).
// The tour finds it in the data, shows it on its own (the same call as the Course: courseShow), and walks through: turn, zoom, pick it, look at its points (acromion, processus coracoideus ...), the names of those points, and taking layers away.
// While it runs, everything except the place where the person has to act is blurred and darkened; that place gets a glowing frame, an animated demo (a finger that drags, pinches or taps) and rings around the buttons that do the same thing.
// The card lists ALL the ways to do each step (mouse, finger, keys, buttons). Each step waits for the real action and then moves on with a small burst; "Next", "Skip" (or Escape) are always there. At the end (or on skip) the model goes back to the whole body.
// The card sits at the SIDE, not over the model: on a computer on the left, over the blurred layer panel (the right side holds the info panel and the turn and zoom buttons the tour points at); in the last step, when the layer panel is the place to act, it moves to the right. On a phone it sits at the bottom, small, above the bottom bar.
// If the shoulder blade cannot be found, the tour still works with the whole body. Shown once, for a person on the first or second visit (osteo.profile.visits), after the welcome dialog and the keyboard overview have gone. A shared link (#...) never starts it.
// Settings and About have a button that starts it again (scripts/rate-patch.mjs). Starts, finishes and skips are counted anonymously (tour3d_start, tour3d_done, tour3d_skip), only while the statistics are on.
// The viewer is only driven through the calls the app itself uses (ensureLayer, courseShow, courseClear, focusDetail, setTools, backToBody); the rest of the tour reads the page and listens for input. Without animation (reduced motion) the frame and the card stay, the movement goes.
const KEY = 'osteo.tour3d';
const VISITS = 'osteo.profile.visits';

const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (nl() ? a : b);
const coarse = (): boolean => { try { return window.matchMedia('(pointer: coarse)').matches; } catch { return false; } };
const calm = (): boolean => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const count = (name: string): void => { void import('../profile').then((m) => m.track(name)).catch(() => undefined); };
const inViewer = (t: EventTarget | null): boolean => t instanceof Element && !!t.closest('.viewer');
const latinNow = (): string => { const id = (eng() as unknown as { getSelectionId?: () => string | null } | null)?.getSelectionId?.(); if (id !== undefined) return id ?? ''; return ((document.querySelector('.info-panel .latin-name')?.childNodes[0] ?? document.querySelector('.peek strong, .m2-peek strong'))?.textContent ?? '').trim(); }; /*m14s2*/
const badgeNow = (): string => (document.querySelector('.zoom-badge')?.textContent ?? '').trim();
const typing = (): boolean => { const el = document.activeElement as HTMLElement | null; return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable); };

// ---- the viewer, through the calls the app itself uses
interface Eng {
  ensureLayer?(id: string): Promise<void>;
  setLayerVisible?(id: string, on: boolean): void;
  hasEntry?(id: string): boolean;
  courseShow?(only: string[], highlight: string[], focus: string[], angle: number | null): void;
  courseClear?(): void;
  backToBody?(): void;
  focusTarget?(t: unknown): void;
  focusDetail?(id: string): void;
  setTools?(p: Record<string, unknown>): void;
}
const eng = (): Eng | null => (window as unknown as { __vesalioEngine?: Eng }).__vesalioEngine ?? null;

let subject: { id: string } | null = null;
let points: string[] = [];
let savedCam: unknown = null;

/** Finds the right shoulder blade and its points in the data, and shows the bone on its own. */
async function prepare(): Promise<void> {
  subject = null; points = []; try { savedCam = (eng() as unknown as { getCameraState?: () => unknown } | null)?.getCameraState?.() ?? null; } catch { savedCam = null; }
  try {
    const boot = await window.osteo.bootstrap();
    const skel = boot.layers.find((l) => l.id === 'skeleton')?.structures ?? [];
    const scap = skel.filter((s) => !(s.members && s.members.length) && /scapula/i.test(s.latin + ' ' + s.meshName));
    const right = scap.filter((s) => s.side === 'dexter');
    const pool = right.length ? right : scap.filter((s) => /dextr|right|rechts|[._\- ]r$/i.test(s.latin + ' ' + s.dutch + ' ' + s.meshName + ' ' + s.id));
    pool.sort((a, b) => a.latin.length - b.latin.length);
    const pick = pool[0];
    if (pick) subject = { id: pick.id };
    const seen = new Set<string>();
    for (const l of boot.landmarks) {
      if (!/scapula/i.test(l.structureLatin)) continue;
      const name = (nl() ? (l.dutch && l.dutch.toLowerCase() !== l.latin.toLowerCase() ? l.dutch + ' (' + l.latin + ')' : l.latin) : l.latin).trim();
      const key = l.latin.toLowerCase().replace(/\s*(dextr\w*|sinistr\w*)\s*/g, ' ').trim();
      if (!name || seen.has(key)) continue;
      seen.add(key); points.push(name);
      if (points.length >= 10) break;
    }
  } catch { subject = null; }
  const e = eng();
  if (subject && e?.ensureLayer) {
    try { e.setLayerVisible?.('skeleton', true); await e.ensureLayer('skeleton'); } catch { /* the layer may not load */ }
    if (e.hasEntry?.(subject.id)) { if (e.courseShow) e.courseShow([subject.id], [], [subject.id], 0); else e.focusTarget?.({ kind: 'structure', id: subject.id }); } else subject = null;
  } else subject = null;
}
function restore(): void { const e = eng(); try { e?.courseClear?.(); e?.backToBody?.(); } catch { /* ignore */ } }
function showPoints(): void {
  const e = eng();
  try { if (subject) e?.focusDetail?.(subject.id); e?.setTools?.({ labels: true }); } catch { /* ignore */ }
}

/** Buttons found by their label (aria-label or title), in Dutch or English. */
function byLabel(...names: string[]): Element[] {
  const want = names.map((n) => n.toLowerCase());
  return [...document.querySelectorAll('button, [role="button"]')].filter((b) => {
    const parts = [b.getAttribute('aria-label') || '', b.getAttribute('title') || ''].map((p) => p.toLowerCase());
    return want.some((n) => parts.some((p) => p === n || p.startsWith(n + ' ')));
  });
}
const viewer = (): Element[] => { const v = document.querySelector('.viewer'); return v ? [v] : []; };
const infoPanel = (): Element[] => { const p = document.querySelector('.info-wrap, .info-panel'); return p ? [p] : []; };
const labelsBtn = (): Element[] => { const b = document.querySelectorAll('.float-toolbar .ft-btn')[2]; return b ? [b] : []; };

type StepId = 'rotate' | 'zoom' | 'select' | 'detail' | 'points' | 'layers';
type Demo = 'rot' | 'zoom' | 'tap' | 'tap2' | 'none';
interface Opt { icon: string; nl: string; en: string }
interface Step {
  id: StepId; demo: Demo; title: () => string; text: () => string; opts: Opt[];
  focus: () => Element[]; rings: () => Element[];
  enter?: () => void; action?: { label: () => string; run: () => void }; chips?: () => string[];
}

const STEPS: Step[] = [
  {
    id: 'rotate', demo: 'rot', title: () => T('Draaien', 'Turn the model'),
    text: () => subject ? T('Dit is het rechter schouderblad (scapula dextra), los van de rest van het lichaam. Draai het om het van alle kanten te zien:', 'This is the right shoulder blade (scapula dextra), on its own. Turn it to see it from every side:') : T('Draai het model om het van alle kanten te zien. Kies zelf wat bij jou past:', 'Turn the model to see it from every side. Pick whatever suits you:'),
    opts: [
      { icon: '\u{1F5B1}\uFE0F', nl: 'Sleep met de muis', en: 'Drag with the mouse' },
      { icon: '\u{1F446}', nl: 'Sleep met \u00e9\u00e9n vinger', en: 'Drag with one finger' },
      { icon: '\u2328\uFE0F', nl: 'Pijltjestoetsen', en: 'Arrow keys' },
      { icon: '\u{1F518}', nl: 'De draaiknoppen rechts', en: 'The turn buttons on the right' },
    ],
    focus: () => [...viewer(), ...byLabel('Draai naar links', 'Turn left', 'Draai naar rechts', 'Turn right')],
    rings: () => byLabel('Draai naar links', 'Turn left', 'Draai naar rechts', 'Turn right', 'Van boven bekijken', 'View from above', 'Van onder bekijken', 'View from below'),
  },
  {
    id: 'zoom', demo: 'zoom', title: () => T('Zoomen', 'Zoom'),
    text: () => subject ? T('Ga dichter op het schouderblad zitten, of verder weg. Dat kan op vier manieren:', 'Get closer to the shoulder blade, or move away. There are four ways:') : T('Ga dichterbij of verder weg. Dat kan op vier manieren:', 'Get closer or move away. There are four ways:'),
    opts: [
      { icon: '\u{1F5B1}\uFE0F', nl: 'Muiswiel', en: 'Mouse wheel' },
      { icon: '\u{1F90F}', nl: 'Twee vingers knijpen of spreiden', en: 'Pinch or spread two fingers' },
      { icon: '\u2795', nl: 'De knoppen + en \u2212 rechts', en: 'The + and \u2212 buttons on the right' },
      { icon: '\u2328\uFE0F', nl: 'Toetsen + en \u2212 (of A en E)', en: 'Keys + and \u2212 (or A and E)' },
    ],
    focus: () => [...viewer(), ...byLabel('Inzoomen', 'Zoom in', 'Uitzoomen', 'Zoom out')],
    rings: () => byLabel('Inzoomen', 'Zoom in', 'Uitzoomen', 'Zoom out'),
  },
  {
    id: 'select', demo: 'tap', title: () => T('Het bot kiezen', 'Pick the bone'),
    text: () => subject ? T('Kies het schouderblad zelf om zijn naam en uitleg te zien:', 'Pick the shoulder blade itself to see its name and explanation:') : T('Kies een onderdeel om de naam en uitleg te zien:', 'Pick a part to see its name and explanation:'),
    opts: [
      { icon: '\u{1F5B1}\uFE0F', nl: 'Klik op het model', en: 'Click the model' },
      { icon: '\u{1F446}', nl: 'Tik op het model', en: 'Tap the model' },
      { icon: '\u{1F50D}', nl: 'Zoek een naam, bijvoorbeeld \u201cscapula\u201d (Ctrl+K)', en: 'Search a name, for example \u201cscapula\u201d (Ctrl+K)' },
    ],
    focus: () => [...viewer(), ...infoPanel()],
    rings: () => [],
  },
  {
    id: 'detail', demo: 'tap2', title: () => T('De punten van een bot', 'The points of a bone'),
    text: () => T('Een bot heeft punten: knobbels, randen en kuiltjes. Het schouderblad heeft er veel, zoals het acromion en de processus coracoideus. Zo laat je ze zien:', 'A bone has points: knobs, borders and hollows. The shoulder blade has many, such as the acromion and the coracoid process. Here is how to show them:'),
    opts: [
      { icon: '\u{1F446}\u{1F446}', nl: 'Klik of tik nog een keer op het schouderblad: het komt groot in beeld', en: 'Click or tap the shoulder blade again: it fills the view' },
      { icon: '\u{1F3F7}\uFE0F', nl: 'Zet Namen aan (knop of L): de punten krijgen een naam', en: 'Switch Names on (button or L): the points get a name' },
      { icon: '\u{1F50D}', nl: 'Zoek een punt, bijvoorbeeld \u201cacromion\u201d (Ctrl+K)', en: 'Search a point, for example \u201cacromion\u201d (Ctrl+K)' },
    ],
    action: { label: () => T('Toon de punten voor mij', 'Show the points for me'), run: showPoints },
    focus: () => [...viewer(), ...infoPanel(), ...labelsBtn()],
    rings: () => labelsBtn(),
  },
  {
    id: 'points', demo: 'none', title: () => T('Dit zijn de punten', 'These are the points'),
    text: () => points.length ? T('Zo ziet het rechter schouderblad eruit met zijn punten. Klik of tik op een punt op het model om zijn naam te zien. Deze punten horen bij het schouderblad:', 'This is the right shoulder blade with its points. Click or tap a point on the model to see its name. These points belong to the shoulder blade:') : T('Zo ziet het bot eruit met zijn punten. Klik of tik op een punt op het model om zijn naam te zien.', 'This is the bone with its points. Click or tap a point on the model to see its name.'),
    opts: [
      { icon: '\u{1F446}', nl: 'Klik of tik op een punt: de naam verschijnt', en: 'Click or tap a point: the name appears' },
      { icon: '\u{1F504}', nl: 'Draai het bot om de punten van alle kanten te zien', en: 'Turn the bone to see the points from every side' },
    ],
    chips: () => points,
    enter: showPoints,
    focus: () => [...viewer(), ...infoPanel()],
    rings: () => [],
  },
  {
    id: 'layers', demo: 'none', title: () => T('Lagen weghalen', 'Peel the layers'),
    text: () => T('Nu zie je weer het hele lichaam. Kijk dieper door lagen weg te halen, bijvoorbeeld de spieren:', 'Now you see the whole body again. Look deeper by taking layers away, for example the muscles:'),
    opts: [
      { icon: '\u{1F4DA}', nl: 'Open Lagen met de ronde knop linksonder (op een telefoon: onderaan)', en: 'Open Layers with the round button at the bottom left (on a phone: at the bottom)' },
      { icon: '\u{1F441}\uFE0F', nl: 'Zet een laag aan of uit', en: 'Switch a layer on or off' },
      { icon: '\u{1F3E0}', nl: 'Home: terug naar het hele lichaam', en: 'Home: back to the whole body' },
    ],
    enter: restore,
    focus: () => { const f = document.querySelector('.web-layers-fab') ?? [...document.querySelectorAll('.tabbar .tab, .m2-tabs button')].find((b) => /lagen|layers/i.test(b.textContent ?? '')) ?? null; if (f && f.getBoundingClientRect().width > 4) return [f, ...document.querySelectorAll('.web-layers-dock.is-open')]; const s = document.querySelector('.sidebar'); return s ? [s] : [...document.querySelectorAll('.float-toolbar .ft-btn')].slice(0, 1); },
    rings: () => { const f = document.querySelector('.web-layers-fab') ?? [...document.querySelectorAll('.tabbar .tab, .m2-tabs button')].find((b) => /lagen|layers/i.test(b.textContent ?? '')) ?? null; if (f && f.getBoundingClientRect().width > 4) return [f]; const s = document.querySelector('.sidebar'); return s ? [] : [...document.querySelectorAll('.float-toolbar .ft-btn')].slice(0, 1); },
  },
];

const CSS = [
  '.tr3-dim{position:fixed;inset:0;z-index:280;background:rgba(6,10,18,.58);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);animation:tr3fade .4s ease-out}',
  '.tr3-spot{position:fixed;z-index:286;pointer-events:none;border:2px solid var(--accent,#59d2e0);border-radius:18px;box-shadow:0 0 30px rgba(89,210,224,.5),inset 0 0 24px rgba(89,210,224,.16);transition:left .45s cubic-bezier(.2,.8,.2,1),top .45s cubic-bezier(.2,.8,.2,1),width .45s cubic-bezier(.2,.8,.2,1),height .45s cubic-bezier(.2,.8,.2,1);animation:tr3glow 2.2s ease-in-out infinite}',
  '.tr3-ring{position:fixed;z-index:287;pointer-events:none;border:2px solid var(--accent,#59d2e0);border-radius:12px;animation:tr3pulse 1.4s ease-in-out infinite}',
  '.tr3-demo{position:fixed;width:0;height:0;z-index:288;pointer-events:none}',
  '.tr3-fing{position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;background:rgba(89,210,224,.88);box-shadow:0 0 0 7px rgba(89,210,224,.26),0 4px 14px rgba(0,0,0,.4)}',
  '.tr3-demo.rot .tr3-fing{animation:tr3rot 1.8s ease-in-out infinite alternate}',
  '.tr3-demo.zoom .tr3-fing:nth-child(1){animation:tr3zl 1.7s ease-in-out infinite alternate}',
  '.tr3-demo.zoom .tr3-fing:nth-child(2){animation:tr3zr 1.7s ease-in-out infinite alternate}',
  '.tr3-demo.tap .tr3-fing{animation:tr3tap 1.5s ease-out infinite}',
  '.tr3-demo.tap2 .tr3-fing{animation:tr3tap2 1.8s ease-out infinite}',
  '.tr3-card{animation:tr3in .35s cubic-bezier(.2,.8,.2,1)}',
  '.tr3-opts{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:5px}',
  '.tr3-opts li{display:flex;align-items:center;gap:9px;padding:6px 9px;border-radius:10px;background:rgba(160,190,255,.1);font-size:13px}',
  '.tr3-opts li b{flex:none;min-width:26px;text-align:center;font-weight:400;font-size:15px}',
  '.tr3-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
  '.tr3-chips span{padding:4px 9px;border-radius:999px;background:rgba(89,210,224,.16);border:1px solid rgba(89,210,224,.4);font-size:12.5px;animation:tr3pop .4s ease-out backwards}',
  '@media (max-width:759px){.tr3-opts{gap:3px;margin-top:6px}.tr3-opts li{padding:4px 8px;font-size:12px}.tr3-opts li b{font-size:13px;min-width:22px}}',
  '@keyframes tr3fade{from{opacity:0}to{opacity:1}}',
  '@keyframes tr3in{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}',
  '@keyframes tr3pop{from{opacity:0;transform:scale(.7)}to{opacity:1;transform:scale(1)}}',
  '@keyframes tr3glow{0%,100%{box-shadow:0 0 22px rgba(89,210,224,.4),inset 0 0 18px rgba(89,210,224,.12)}50%{box-shadow:0 0 42px rgba(89,210,224,.7),inset 0 0 28px rgba(89,210,224,.2)}}',
  '@keyframes tr3pulse{0%,100%{box-shadow:0 0 0 0 rgba(89,210,224,.6)}50%{box-shadow:0 0 0 9px rgba(89,210,224,0)}}',
  '@keyframes tr3rot{from{transform:translateX(-90px)}to{transform:translateX(90px)}}',
  '@keyframes tr3zl{from{transform:translate(-12px,12px)}to{transform:translate(-62px,62px)}}',
  '@keyframes tr3zr{from{transform:translate(12px,-12px)}to{transform:translate(62px,-62px)}}',
  '@keyframes tr3tap{0%{transform:scale(.7);opacity:1}70%{transform:scale(1.05);opacity:.9}100%{transform:scale(1.9);opacity:0}}',
  '@keyframes tr3tap2{0%{transform:scale(.7);opacity:1}25%{transform:scale(1.5);opacity:.2}35%{transform:scale(.7);opacity:1}60%{transform:scale(1.5);opacity:.2}100%{transform:scale(1.9);opacity:0}}',
  '@media (prefers-reduced-motion:reduce){.tr3-dim,.tr3-spot,.tr3-ring,.tr3-fing,.tr3-card,.tr3-chips span{animation:none!important;transition:none!important}.tr3-demo{display:none}}',
].join('');

interface Rect { x: number; y: number; w: number; h: number }
const hits = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Rectangles that touch are joined into one, so the holes in the blur never overlap. */
function merge(list: Rect[]): Rect[] {
  const out = [...list];
  let again = true;
  while (again) {
    again = false;
    for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length && !again; j++) {
      if (hits(out[i]!, out[j]!)) {
        const a = out[i]!, b = out[j]!;
        const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        out.splice(j, 1);
        out[i] = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
        again = true;
      }
    }
  }
  return out;
}
function rounded(r: Rect, rad: number): string {
  const k = Math.min(rad, r.w / 2, r.h / 2), x2 = r.x + r.w, y2 = r.y + r.h;
  return ' M' + (r.x + k) + ' ' + r.y + ' H' + (x2 - k) + ' A' + k + ' ' + k + ' 0 0 1 ' + x2 + ' ' + (r.y + k) + ' V' + (y2 - k) + ' A' + k + ' ' + k + ' 0 0 1 ' + (x2 - k) + ' ' + y2 + ' H' + (r.x + k) + ' A' + k + ' ' + k + ' 0 0 1 ' + r.x + ' ' + (y2 - k) + ' V' + (r.y + k) + ' A' + k + ' ' + k + ' 0 0 1 ' + (r.x + k) + ' ' + r.y + ' Z';
}
function rectOf(el: Element, pad: number): Rect | null {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return null;
  const x = Math.max(0, r.left - pad), y = Math.max(0, r.top - pad);
  return { x, y, w: Math.min(window.innerWidth, r.right + pad) - x, h: Math.min(window.innerHeight, r.bottom + pad) - y };
}

interface Parts { root: HTMLDivElement; dim: HTMLDivElement; spot: HTMLDivElement; demo: HTMLDivElement; rings: HTMLDivElement; card: HTMLDivElement }
let ui: Parts | null = null;
let stop: (() => void) | null = null;
let step = 0;
let moveTimer = 0;
let layoutTimer = 0;
let lastSpot: Rect | null = null;

function watch(id: StepId, done: () => void): () => void {
  const cleanup: Array<() => void> = [];
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions): void => {
    window.addEventListener(type, fn as EventListener, opts);
    cleanup.push(() => window.removeEventListener(type, fn as EventListener, opts));
  };
  const cap = { capture: true, passive: true } as const;
  const s = STEPS.find((x) => x.id === id)!;
  const onRing = (t: EventTarget | null): boolean => { const b = t instanceof Element ? t.closest('button, [role="button"]') : null; return !!b && s.rings().includes(b); };
  if (id === 'rotate') {
    const start = new Map<number, { x: number; y: number }>();
    on('pointerdown', (e) => { if (onRing(e.target)) done(); else if (inViewer(e.target)) start.set(e.pointerId, { x: e.clientX, y: e.clientY }); }, cap);
    on('pointermove', (e) => { const p = start.get(e.pointerId); if (p && start.size === 1 && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 60) done(); }, cap);
    on('pointerup', (e) => { start.delete(e.pointerId); }, cap);
    on('pointercancel', (e) => { start.delete(e.pointerId); }, cap);
    on('keydown', (e) => { if (!typing() && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) done(); }, cap);
  } else if (id === 'zoom') {
    const down = new Set<number>();
    on('wheel', (e) => { if (inViewer(e.target)) done(); }, cap);
    on('pointerdown', (e) => { if (onRing(e.target)) done(); else if (inViewer(e.target)) down.add(e.pointerId); }, cap);
    const pos = new Map<number, { x: number; y: number }>(); let d0 = 0; /*m14z*/
    on('pointermove', (e) => { if (down.has(e.pointerId)) pos.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (down.size < 2) { d0 = 0; return; } const pts = [...pos.entries()].filter(([id]) => down.has(id)).map(([, v]) => v); if (pts.length < 2) return; const d = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y); if (!d0) d0 = d; else if (Math.abs(d - d0) > 40) done(); }, cap);
    on('pointerup', (e) => { down.delete(e.pointerId); }, cap);
    on('pointercancel', (e) => { down.delete(e.pointerId); }, cap);
    on('keydown', (e) => { if (!typing() && /^(\+|-|=|a|e|A|E)$/.test(e.key)) done(); }, cap);
  } else if (id === 'select') {
    const baseline = latinNow();
    const timer = window.setInterval(() => { const now = latinNow(); if (now && now !== baseline) done(); }, 400);
    cleanup.push(() => window.clearInterval(timer));
  } else if (id === 'detail') {
    const badge = badgeNow();
    const pressed = (): string => labelsBtn()[0]?.getAttribute('aria-pressed') ?? '';
    const base = pressed();
    const timer = window.setInterval(() => { if (badgeNow() !== badge || pressed() !== base) done(); }, 400);
    cleanup.push(() => window.clearInterval(timer));
    on('keydown', (e) => { if (!typing() && (e.key === 'l' || e.key === 'L')) done(); }, cap);
  }
  return () => { for (const c of cleanup) c(); };
}

function burst(x: number, y: number): void {
  if (!ui || calm()) return;
  for (let i = 0; i < 14; i++) {
    const d = document.createElement('i');
    d.style.cssText = 'position:fixed;z-index:289;pointer-events:none;width:8px;height:8px;border-radius:50%;left:' + x + 'px;top:' + y + 'px;background:' + (i % 2 ? '#59d2e0' : '#f5b301');
    ui.root.appendChild(d);
    const a = (i / 14) * Math.PI * 2, r = 50 + Math.random() * 50;
    const anim = d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * r + 'px,' + Math.sin(a) * r + 'px) scale(.2)', opacity: 0 }], { duration: 700, easing: 'ease-out' });
    anim.onfinish = () => d.remove();
  }
}

/** Where the card sits: on a phone at the bottom, small; on a computer at the side, never over the place where the person has to act. */
function dock(): void {
  if (!ui) return;
  const s = STEPS[step]!;
  const W = window.innerWidth;
  const c = ui.card;
  if (W < 760 || (coarse() && W <= 1100)) {
    c.style.cssText += ';left:12px;right:12px;width:auto;top:auto;bottom:calc(env(safe-area-inset-bottom, 0px) + 84px);max-height:44vh;padding:10px 12px';
    return;
  }
  // the layer panel on the left is blurred and not used, so the card goes there; in the last step the layer panel is the place to act, so the card goes to the right
  const sb = document.querySelector('.sidebar');
  const sbRight = sb ? sb.getBoundingClientRect().right : 0;
  const left = s.id !== 'layers' && (sbRight >= 280 || !sb);
  const width = Math.min(380, Math.max(300, left && sbRight >= 280 ? sbRight - 24 : 380));
  c.style.cssText += ';top:calc(env(safe-area-inset-top, 0px) + 64px);bottom:auto;max-height:calc(100vh - 100px);padding:12px 14px;width:' + width + 'px;' + (left ? 'left:' + (sb ? 12 : 72) + 'px;right:auto' : 'right:12px;left:auto');
}

/** Places the hole in the blur, the glowing frame, the demo finger and the rings around the matching buttons. */
function layout(): void {
  if (!ui) return;
  const s = STEPS[step]!;
  const rects = s.focus().map((e) => rectOf(e, e.classList.contains('viewer') ? -6 : 6)).filter((r): r is Rect => !!r);
  const holes = merge(rects);
  const W = window.innerWidth, H = window.innerHeight;
  let path = 'M0 0H' + W + 'V' + H + 'H0Z';
  for (const h of holes) path += rounded(h, 18);
  const clip = 'path(evenodd, "' + path + '")';
  ui.dim.style.clipPath = clip;
  ui.dim.style.setProperty('-webkit-clip-path', clip);
  const main = holes.slice().sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? null;
  if (main) {
    ui.spot.style.cssText += ';left:' + main.x + 'px;top:' + main.y + 'px;width:' + main.w + 'px;height:' + main.h + 'px;display:block';
    const cx = main.x + main.w / 2, cy = main.y + main.h / 2;
    ui.demo.style.left = cx + 'px'; ui.demo.style.top = cy + 'px';
    lastSpot = main;
  } else ui.spot.style.display = 'none';
  ui.rings.textContent = '';
  for (const el of s.rings()) {
    const r = rectOf(el, 4);
    if (!r) continue;
    const d = document.createElement('div');
    d.className = 'tr3-ring';
    d.style.cssText = 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px';
    ui.rings.appendChild(d);
  }
  dock();
}

function close(finished: boolean): void {
  stop?.(); stop = null;
  window.clearTimeout(moveTimer);
  window.clearInterval(layoutTimer); const w2 = window as unknown as { __tr3ro?: ResizeObserver; __tr3mo?: MutationObserver }; w2.__tr3ro?.disconnect(); w2.__tr3mo?.disconnect(); /*m14c*/
  window.removeEventListener('resize', layout);
  window.removeEventListener('keydown', onEsc, true);
  ui?.root.remove(); ui = null;
  document.getElementById('tr3-css')?.remove();
  restore();
  try { const cam = savedCam as { p: number[]; t: number[] } | null; if (cam) (eng() as unknown as { setCameraState?: (s: unknown) => void } | null)?.setCameraState?.(cam); } catch { /* ignore */ }
  try { localStorage.removeItem('osteo.tour3d.step'); } catch { /* ignore */ } /*m14r*/
  try { localStorage.setItem(KEY, '1'); } catch { /* storage not available */ }
  count(finished ? 'tour3d_done' : 'tour3d_skip');
}
function onEsc(e: KeyboardEvent): void { if (e.key === 'Escape' && ui) { e.stopPropagation(); close(false); } }

function go(n: number): void {
  stop?.(); stop = null;
  window.clearTimeout(moveTimer);
  if (n >= STEPS.length) { close(true); return; }
  step = n;
  count('tour3d_s' + (n + 1));
  try { localStorage.setItem('osteo.tour3d.step', String(n)); } catch { /* ignore */ }
  const s = STEPS[step]!;
  try { s.enter?.(); } catch { /* the viewer may not be ready */ }
  render(false);
  stop = watch(s.id, () => {
    if (stop) { stop(); stop = null; }
    render(true);
    if (lastSpot) burst(lastSpot.x + lastSpot.w / 2, lastSpot.y + lastSpot.h / 2);
    moveTimer = window.setTimeout(() => go(step + 1), 1100);
  });
}

function render(ok: boolean): void {
  if (!ui) return;
  const s = STEPS[step]!;
  ui.demo.className = 'tr3-demo ' + (ok ? 'none' : s.demo);
  ui.demo.textContent = '';
  if (!ok && s.demo !== 'none') { const n = s.demo === 'zoom' ? 2 : 1; for (let i = 0; i < n; i++) { const f = document.createElement('i'); f.className = 'tr3-fing'; ui.demo.appendChild(f); } }
  const card = ui.card;
  card.textContent = '';
  card.classList.remove('tr3-card'); void card.offsetWidth; card.classList.add('tr3-card');
  const top = document.createElement('div');
  top.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:6px';
  const dots = document.createElement('span');
  dots.setAttribute('aria-hidden', 'true');
  dots.style.cssText = 'display:flex;gap:5px;flex:1';
  STEPS.forEach((_, i) => { const d = document.createElement('i'); d.style.cssText = 'width:' + (i === step ? '18' : '7') + 'px;height:7px;border-radius:4px;background:' + (i <= step ? 'var(--accent, #59d2e0)' : 'rgba(160,190,255,.3)') + ';transition:width .25s'; dots.appendChild(d); });
  const num = document.createElement('span');
  num.style.cssText = 'font-size:12px;opacity:.7';
  num.textContent = (step + 1) + ' / ' + STEPS.length;
  top.append(dots, num);
  const title = document.createElement('div');
  title.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:2px';
  title.textContent = ok ? '\u2713 ' + T('Goed zo!', 'Well done!') : s.title();
  if (step > 0) { const bk = document.createElement('button'); bk.type = 'button'; bk.textContent = '‹'; bk.setAttribute('aria-label', T('Vorige stap', 'Previous step')); bk.style.cssText = 'flex:none;min-width:44px;min-height:36px;border:0;border-radius:10px;background:rgba(160,190,255,.14);color:inherit;font-size:20px;cursor:pointer'; bk.addEventListener('click', () => go(step - 1)); top.prepend(bk); } /*m14b*/
  card.append(top, title);
  if (!ok) {
    const text = document.createElement('div');
    text.style.cssText = 'opacity:.92';
    text.textContent = s.text();
    card.appendChild(text);
    const names = s.chips ? s.chips() : [];
    if (names.length) {
      const chips = document.createElement('div');
      chips.className = 'tr3-chips';
      names.forEach((n, i) => { const c = document.createElement('span'); c.textContent = n; c.style.animationDelay = (i * 60) + 'ms'; chips.appendChild(c); });
      card.appendChild(chips);
    }
    const list = document.createElement('ul');
    list.className = 'tr3-opts';
    for (const o of s.opts) {
      if (coarse() && /^(\u{1F5B1}\uFE0F|\u2328\uFE0F)$/u.test(o.icon)) continue; /*m14t*/
      const li = document.createElement('li');
      const ic = document.createElement('b'); ic.textContent = o.icon;
      const tx = document.createElement('span'); tx.textContent = coarse() ? T(o.nl, o.en).replace(/\s*\((?:Ctrl\+K|knop of L|button or L)\)/, '') : T(o.nl, o.en); /*m14k*/
      li.append(ic, tx); list.appendChild(li);
    }
    card.appendChild(list);
  }
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px';
  if (!ok && s.action) {
    const act = document.createElement('button');
    act.type = 'button'; act.textContent = s.action.label();
    act.style.cssText = 'margin-right:auto;padding:7px 12px;border-radius:12px;border:1px solid var(--accent, #59d2e0);background:rgba(89,210,224,.14);color:inherit;font:inherit';
    const run = s.action.run;
    act.addEventListener('click', () => { try { run(); } catch { /* ignore */ } });
    row.appendChild(act);
  }
  const skip = document.createElement('button');
  skip.type = 'button'; skip.textContent = T('Overslaan', 'Skip');
  skip.style.cssText = 'padding:7px 12px;border-radius:12px;border:1px solid var(--line, rgba(160,190,255,.25));background:transparent;color:inherit;font:inherit';
  skip.addEventListener('click', () => close(false));
  const next = document.createElement('button');
  next.type = 'button'; next.textContent = step === STEPS.length - 1 ? T('Klaar', 'Done') : T('Volgende', 'Next');
  next.style.cssText = 'padding:7px 14px;border-radius:12px;border:0;background:var(--accent, #59d2e0);color:#0b1220;font:600 13.5px system-ui,sans-serif';
  next.addEventListener('click', () => go(step + 1));
  row.append(skip, next);
  card.appendChild(row);
  layout();
}

function begin(): void {
  if (ui) return;
  const style = document.createElement('style');
  style.id = 'tr3-css';
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'tr3-root';
  const dim = document.createElement('div'); dim.className = 'tr3-dim';
  const spot = document.createElement('div'); spot.className = 'tr3-spot';
  const demo = document.createElement('div'); demo.className = 'tr3-demo';
  const rings = document.createElement('div');
  const card = document.createElement('div');
  card.className = 'tr3-card';
  card.setAttribute('role', 'status');
  card.setAttribute('aria-live', 'polite');
  card.style.cssText = 'position:fixed;overflow:auto;box-sizing:border-box;z-index:295;border-radius:16px;background:var(--glass, rgba(20,26,38,.96));color:var(--text, #f3f6fc);border:1px solid var(--line, rgba(160,190,255,.2));box-shadow:0 12px 32px rgba(0,0,0,.45);font:500 13.5px/1.4 system-ui,-apple-system,sans-serif';
  root.append(dim, spot, rings, demo, card);
  document.body.appendChild(root);
  ui = { root, dim, spot, demo, rings, card };
  window.addEventListener('resize', layout);
  window.addEventListener('keydown', onEsc, true);
  layoutTimer = window.setInterval(layout, 1500); try { const w = window as unknown as { __tr3ro?: ResizeObserver; __tr3mo?: MutationObserver }; w.__tr3ro?.disconnect(); w.__tr3mo?.disconnect(); const o = new ResizeObserver(() => layout()); const watchPanels = (): void => { document.querySelectorAll('.viewer,.sidebar,.info-wrap,.info-panel,.sheet,.peek,.tabbar,.ptop,.m2-sheet,.m2-peek,.m2-tabs,.m2-top').forEach((e) => o.observe(e)); }; watchPanels(); o.observe(document.body); const mo = new MutationObserver(watchPanels); mo.observe(document.body, { childList: true, subtree: true }); w.__tr3ro = o; w.__tr3mo = mo; } catch { /* no ResizeObserver */ }
  count('tour3d_start');
  // the shoulder blade is found and shown first (at most 4 seconds), then the first step starts
  let started = false;
  const first = (): void => { if (started || !ui) return; started = true; go(((): number => { try { const n = Number(localStorage.getItem('osteo.tour3d.step')); return Number.isFinite(n) && n > 0 && n < STEPS.length ? n : 0; } catch { return 0; } })()); };
  window.setTimeout(first, 4000);
  void prepare().then(first, first);
}

/** Starts the tour. Without `force` only for a new user, once; with `force` (Settings, About) always. */
export function startTour3d(force = false): void {
  if (ui) return;
  if (!force) {
    try {
      if (localStorage.getItem(KEY) || Number(localStorage.getItem(VISITS) || '1') > 2 || location.hash.length > 20) return;
    } catch { return; }
  }
  const t0 = Date.now();
  const attempt = (): void => {
    const busy = !!document.querySelector('.modal-backdrop, .ex18-back, .fb-back');
    const ready = !!document.querySelector('.viewer canvas') && !!eng();
    if (busy || !ready) { if (Date.now() - t0 < 90000) window.setTimeout(attempt, 1500); else if (!busy && document.querySelector('.viewer canvas')) begin(); return; }
    begin();
  };
  window.setTimeout(attempt, force ? 300 : 5000);
}
