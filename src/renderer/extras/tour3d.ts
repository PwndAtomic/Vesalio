// A short, skippable, interactive tour of the 3D model for a new user: turn it, zoom, tap a part, take layers away. Four steps, one small card at the top; the model stays usable the whole time.
// Each step waits for the real action (a drag on the model, a scroll or a pinch, a tap that selects a part) and then moves on by itself; "Next" and "Skip" are always there.
// Shown once, for a person on the first or second visit (osteo.profile.visits), after the welcome dialog and the keyboard overview have gone. A shared link (#...) never starts it.
// Settings and About have a button that starts it again (scripts/rate-patch.mjs). Starts, finishes and skips are counted anonymously (tour3d_start, tour3d_done, tour3d_skip), only while the statistics are on.
const KEY = 'osteo.tour3d';
const VISITS = 'osteo.profile.visits';

const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (nl() ? a : b);
const coarse = (): boolean => { try { return window.matchMedia('(pointer: coarse)').matches; } catch { return false; } };
const count = (name: string): void => { void import('../profile').then((m) => m.track(name)).catch(() => undefined); };
const inViewer = (t: EventTarget | null): boolean => t instanceof Element && !!t.closest('.viewer');
const latinNow = (): string => (document.querySelector('.info-panel .latin-name')?.childNodes[0]?.textContent ?? '').trim();

type StepId = 'rotate' | 'zoom' | 'select' | 'layers';
interface Step { id: StepId; title: () => string; text: () => string }

const STEPS: Step[] = [
  { id: 'rotate', title: () => T('Draaien', 'Turn the model'), text: () => coarse() ? T('Sleep met één vinger over het model om het te draaien.', 'Drag one finger across the model to turn it.') : T('Sleep met de muis over het model om het te draaien.', 'Drag the mouse across the model to turn it.') },
  { id: 'zoom', title: () => T('Zoomen', 'Zoom'), text: () => coarse() ? T('Knijp met twee vingers om in of uit te zoomen.', 'Pinch with two fingers to zoom in or out.') : T('Scroll met het muiswiel om in of uit te zoomen.', 'Scroll the mouse wheel to zoom in or out.') },
  { id: 'select', title: () => T('Een onderdeel kiezen', 'Pick a part'), text: () => coarse() ? T('Tik op een onderdeel om de naam en uitleg te zien.', 'Tap a part to see its name and explanation.') : T('Klik op een onderdeel om de naam en uitleg te zien.', 'Click a part to see its name and explanation.') },
  { id: 'layers', title: () => T('Lagen weghalen', 'Peel the layers'), text: () => T('Kijk dieper: open Lagen (links, of onderaan op een telefoon) en zet bijvoorbeeld Spieren uit.', 'Look deeper: open Layers (on the left, or at the bottom on a phone) and switch Muscles off.') },
];

let card: HTMLDivElement | null = null;
let stop: (() => void) | null = null;
let step = 0;
let moveTimer = 0;

function watch(id: StepId, done: () => void): () => void {
  const cleanup: Array<() => void> = [];
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions): void => {
    window.addEventListener(type, fn as EventListener, opts);
    cleanup.push(() => window.removeEventListener(type, fn as EventListener, opts));
  };
  if (id === 'rotate') {
    const start = new Map<number, { x: number; y: number }>();
    on('pointerdown', (e) => { if (inViewer(e.target)) start.set(e.pointerId, { x: e.clientX, y: e.clientY }); }, { capture: true, passive: true });
    on('pointermove', (e) => { const s = start.get(e.pointerId); if (s && start.size === 1 && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 60) done(); }, { capture: true, passive: true });
    on('pointerup', (e) => { start.delete(e.pointerId); }, { capture: true, passive: true });
    on('pointercancel', (e) => { start.delete(e.pointerId); }, { capture: true, passive: true });
  } else if (id === 'zoom') {
    const down = new Set<number>();
    on('wheel', (e) => { if (inViewer(e.target)) done(); }, { capture: true, passive: true });
    on('pointerdown', (e) => { if (inViewer(e.target)) down.add(e.pointerId); }, { capture: true, passive: true });
    on('pointermove', () => { if (down.size >= 2) done(); }, { capture: true, passive: true });
    on('pointerup', (e) => { down.delete(e.pointerId); }, { capture: true, passive: true });
    on('pointercancel', (e) => { down.delete(e.pointerId); }, { capture: true, passive: true });
  } else if (id === 'select') {
    const baseline = latinNow();
    const timer = window.setInterval(() => { const now = latinNow(); if (now && now !== baseline) done(); }, 400);
    cleanup.push(() => window.clearInterval(timer));
  }
  return () => { for (const c of cleanup) c(); };
}

function close(finished: boolean): void {
  stop?.(); stop = null;
  window.clearTimeout(moveTimer);
  card?.remove(); card = null;
  try { localStorage.setItem(KEY, '1'); } catch { /* storage not available */ }
  count(finished ? 'tour3d_done' : 'tour3d_skip');
}

function go(n: number): void {
  stop?.(); stop = null;
  window.clearTimeout(moveTimer);
  if (n >= STEPS.length) { close(true); return; }
  step = n;
  render(false);
  const s = STEPS[step]!;
  stop = watch(s.id, () => {
    if (stop) { stop(); stop = null; }
    render(true);
    moveTimer = window.setTimeout(() => go(step + 1), 900);
  });
}

function render(ok: boolean): void {
  if (!card) return;
  const s = STEPS[step]!;
  card.textContent = '';
  const top = document.createElement('div');
  top.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:6px';
  const dots = document.createElement('span');
  dots.setAttribute('aria-hidden', 'true');
  dots.style.cssText = 'display:flex;gap:5px;flex:1';
  STEPS.forEach((_, i) => { const d = document.createElement('i'); d.style.cssText = 'width:' + (i === step ? '18' : '7') + 'px;height:7px;border-radius:4px;background:' + (i <= step ? 'var(--accent, #59d2e0)' : 'rgba(160,190,255,.3)') + ';transition:width .2s'; dots.appendChild(d); });
  const count = document.createElement('span');
  count.style.cssText = 'font-size:12px;opacity:.7';
  count.textContent = (step + 1) + ' / ' + STEPS.length;
  top.append(dots, count);
  const title = document.createElement('div');
  title.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:2px';
  title.textContent = ok ? '\u2713 ' + T('Goed zo!', 'Well done!') : s.title();
  const text = document.createElement('div');
  text.style.cssText = 'opacity:.92';
  text.textContent = ok ? '' : s.text();
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:10px';
  const skip = document.createElement('button');
  skip.type = 'button'; skip.textContent = T('Overslaan', 'Skip');
  skip.style.cssText = 'padding:7px 12px;border-radius:12px;border:1px solid var(--line, rgba(160,190,255,.25));background:transparent;color:inherit;font:inherit';
  skip.addEventListener('click', () => close(false));
  const next = document.createElement('button');
  next.type = 'button'; next.textContent = step === STEPS.length - 1 ? T('Klaar', 'Done') : T('Volgende', 'Next');
  next.style.cssText = 'padding:7px 14px;border-radius:12px;border:0;background:var(--accent, #59d2e0);color:#0b1220;font:600 13.5px system-ui,sans-serif';
  next.addEventListener('click', () => go(step + 1));
  row.append(skip, next);
  card.append(top, title);
  if (!ok) card.appendChild(text);
  card.appendChild(row);
}

function begin(): void {
  if (card) return;
  card = document.createElement('div');
  card.className = 'tr3-card';
  card.setAttribute('role', 'status');
  card.setAttribute('aria-live', 'polite');
  card.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top, 0px) + 64px);left:50%;transform:translateX(-50%);width:min(420px,calc(100vw - 24px));box-sizing:border-box;z-index:290;padding:12px 14px;border-radius:16px;background:var(--glass, rgba(20,26,38,.94));color:var(--text, #f3f6fc);border:1px solid var(--line, rgba(160,190,255,.2));box-shadow:0 12px 32px rgba(0,0,0,.4);font:500 13.5px/1.4 system-ui,-apple-system,sans-serif;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)';
  document.body.appendChild(card);
  count('tour3d_start');
  go(0);
}

/** Starts the tour. Without `force` only for a new user, once; with `force` (Settings, About) always. */
export function startTour3d(force = false): void {
  if (card) return;
  if (!force) {
    try {
      if (localStorage.getItem(KEY) || Number(localStorage.getItem(VISITS) || '1') > 2 || location.hash.length > 20) return;
    } catch { return; }
  }
  const t0 = Date.now();
  const attempt = (): void => {
    const busy = !!document.querySelector('.modal-backdrop, .ex18-back, .fb-back');
    const ready = !!document.querySelector('.viewer canvas');
    if (busy || !ready) { if (Date.now() - t0 < 90000) window.setTimeout(attempt, 1500); return; }
    begin();
  };
  window.setTimeout(attempt, force ? 300 : 4000);
}
