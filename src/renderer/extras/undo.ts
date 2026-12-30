// Undo and redo for what you change in the viewer: layers on or off, opacity, the tools (x-ray, explode, cross-section ...), what is hidden or isolated and the selection or region you focus on.
// Made without touching the viewer engine, and driven by what you DO instead of a clock: the engine methods that change the view (setLayer..., setTools, toggle..., show..., hide..., openApart, setFocus ...) are wrapped,
// and so are the end of a click, a key and a change of a control. Each of those only says "something may have changed"; when it has been quiet for 0.4 s the view (engine.exportSession()) is compared with the last one
// and, when it differs, one step is recorded with a name for it ("Spieren uit", "Röntgen", "Alles tonen"). Dragging a slider is ONE step. Going back gives the snapshot to engine.applySession().
// The camera is not a step by itself (turning the model does not fill the list); an undo that does not change the focus keeps the camera where it is.
// A slow safety check (every 2 s) still catches a change that no action announced and writes that to the log ("missed"), so a method that is not wrapped yet can be added to the list. localStorage osteo.ui.undoPoll = '0' switches the safety check off.
// Keys: Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo (not while typing in a field). After a change a small pill at the bottom names it and offers "Ongedaan maken / Undo", which also works on a touch screen.
// Up to 50 steps in memory (gone when the page closes). Not recorded: the first 4 seconds after the viewer is ready (the saved session being restored), and while a quiz is open.
// Started once from main.tsx when the browser is idle.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { T, el } from './ui18';
import './undo.css';

/** via = the name of the action that led INTO this state. */
interface Snap { key: string; session: any; via: string }

const LIMIT = 50, STILL_MS = 400, WARMUP_MS = 4000, SHOW_MS = 5000, QUIET_MS = 1200, SAFETY_MS = 2000;
const WRAP = /^(setLayer|setTools|toggle|show|hide|openApart|isolate|applyPreset|setPreset|setClip|setExplode|setXray)/;
const SKIP = /(Quiz|Course|Insets|Hover|Handler|Mark|Label|Landmark)/;
const WRAP_EXTRA = ['setFocus', 'focusTarget', 'backToBody'];
const eng = (): any => (window as any).__vesalioEngine ?? null;
const keyOf = (s: any): string => JSON.stringify([s.layers, s.focus, s.tools]);
const log = (msg: string): void => { try { (window as any).osteo?.log?.('info', 'undo: ' + msg); } catch { /* the log is only a help */ } };
const safetyOff = (): boolean => { try { return localStorage.getItem('osteo.ui.undoPoll') === '0'; } catch { return false; } };

const LAYER: Record<string, [string, string]> = {
  skeleton: ['Skelet', 'Skeleton'], joints: ['Gewrichten', 'Joints'], ligaments: ['Banden', 'Ligaments'], muscles: ['Spieren', 'Muscles'],
  nerves: ['Zenuwen', 'Nerves'], vessels: ['Vaten', 'Vessels'], organs: ['Organen', 'Organs'],
};
const TOOL: [RegExp, string, string][] = [
  [/^xray$/, 'Röntgen', 'X-ray'], [/^transparency$/, 'Doorzichtigheid', 'Transparency'], [/^explode$/, 'Uit elkaar', 'Spread'], [/^clip/, 'Doorsnede', 'Section'],
  [/^labels?$/, 'Namen', 'Names'], [/^bodyPart$/, 'Lichaamsdeel', 'Body part'], [/^muscleDepth$/, 'Spierdiepte', 'Muscle depth'], [/^difficulty/, 'Niveau', 'Level'], [/^landmarks$/, 'Oriëntatiepunten', 'Landmarks'],
];

/** A short name for what an engine method did. */
function labelFor(name: string, args: any[]): string {
  if (name === 'setLayerVisible') {
    const l = LAYER[String(args[0])]; const n = l ? T(l[0], l[1]) : String(args[0]);
    return n + ' ' + (args[1] ? T('aan', 'on') : T('uit', 'off'));
  }
  if (name.startsWith('setLayer')) { const l = LAYER[String(args[0])]; return T('Doorzichtigheid', 'Opacity') + (l ? ' ' + T(l[0], l[1]).toLowerCase() : ''); }
  if (name === 'setTools' && args[0] && typeof args[0] === 'object') {
    for (const k of Object.keys(args[0])) { const hit = TOOL.find(([re]) => re.test(k)); if (hit) return T(hit[1], hit[2]); }
    return T('Weergave', 'View');
  }
  if (name === 'showAll') return T('Alles tonen', 'Show all');
  if (name === 'hideStructure' || name === 'toggleHidden') return T('Verborgen', 'Hidden');
  if (name === 'openApart' || name.startsWith('isolate')) return T('Geïsoleerd', 'Isolated');
  if (name === 'backToBody') return T('Hele lichaam', 'Whole body');
  if (name === 'setFocus' || name === 'focusTarget') return T('Focus', 'Focus');
  return T('Weergave gewijzigd', 'View changed');
}

let started = false;
let past: Snap[] = [];
let future: Snap[] = [];
let cur: Snap | null = null;
let busy = false;
let quietUntil = 0;
let readyAt = 0;
let timer = 0;
let lastLabel = '';
let pill: HTMLElement | null = null;
let hideTimer = 0;
const hooked = new WeakSet<object>();

function hidePill(): void { pill?.classList.remove('on'); }

function showPill(msg: string, primary: 'undo' | 'redo'): void {
  if (!pill) {
    pill = el('div', 'vs-undo');
    pill.setAttribute('role', 'status');
    pill.setAttribute('aria-live', 'polite');
    document.body.appendChild(pill);
  }
  pill.textContent = '';
  pill.appendChild(el('span', 'vs-undo-msg', msg));
  const mk = (kind: 'undo' | 'redo', main: boolean): void => {
    const b = el('button', main ? '' : 'ghost', kind === 'undo' ? T('Ongedaan maken', 'Undo') : T('Opnieuw', 'Redo'));
    b.type = 'button';
    b.addEventListener('click', () => { void (kind === 'undo' ? undo() : redo()); });
    pill!.appendChild(b);
  };
  const other = primary === 'undo' ? 'redo' : 'undo';
  mk(primary, true);
  if (other === 'redo' ? future.length > 0 : past.length > 0) mk(other, false);
  pill.classList.add('on');
  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(hidePill, SHOW_MS);
}

async function restore(snap: Snap): Promise<void> {
  const e = eng();
  if (!e?.applySession || !e.exportSession) return;
  busy = true;
  try {
    const now = e.exportSession();
    const session = { version: 1, ...snap.session };
    if (JSON.stringify(now.focus) === JSON.stringify(snap.session.focus)) session.camera = now.camera; // same focus: do not move the camera
    await e.applySession(session);
  } catch { /* the view could not be restored: it stays as it is */ }
  try { const s = e.exportSession(); cur = { key: keyOf(s), session: snap.session, via: snap.via }; } catch { /* keep the old key */ }
  window.clearTimeout(timer); timer = 0;
  lastLabel = '';
  quietUntil = Date.now() + QUIET_MS;
  busy = false;
}

export async function undo(): Promise<boolean> {
  if (busy || !cur || past.length === 0) return false;
  const undone = cur.via;
  future.push(cur);
  const snap = past.pop()!;
  await restore(snap);
  showPill(T('Ongedaan gemaakt', 'Undone') + (undone ? ': ' + undone : ''), 'redo');
  return true;
}

export async function redo(): Promise<boolean> {
  if (busy || !cur || future.length === 0) return false;
  past.push(cur);
  const snap = future.pop()!;
  await restore(snap);
  showPill(T('Opnieuw gedaan', 'Redone') + (snap.via ? ': ' + snap.via : ''), 'undo');
  return true;
}

/** Looks at the view once and records a step when it differs from the last one. */
function check(fromSafety = false): void {
  timer = 0;
  const e = eng();
  if (busy || !e?.exportSession) return;
  let s: any;
  try { s = e.exportSession(); } catch { return; }
  if (!s?.layers) return;
  const k = keyOf(s);
  const now = Date.now();
  if (!readyAt) readyAt = now + WARMUP_MS;
  if (!cur || now < readyAt || now < quietUntil || document.body.classList.contains('qz-open')) { cur = { key: k, session: s, via: '' }; lastLabel = ''; return; }
  if (k === cur.key) { lastLabel = ''; return; }
  if (fromSafety) log('missed an action: the safety check found a change that no wrapped method announced');
  const via = lastLabel || T('Weergave gewijzigd', 'View changed');
  past.push(cur);
  if (past.length > LIMIT) past.shift();
  future = [];
  cur = { key: k, session: s, via };
  lastLabel = '';
  showPill(via, 'undo');
}

/** Something may have changed: look again when it has been quiet for a moment. */
function trigger(label?: string): void {
  if (label) lastLabel = label;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => check(), STILL_MS);
}

/** Wraps the engine methods that change the view, once. */
function hook(e: any): void {
  if (hooked.has(e)) return;
  hooked.add(e);
  const proto = Object.getPrototypeOf(e) ?? {};
  const names = new Set<string>(WRAP_EXTRA);
  for (const n of Object.getOwnPropertyNames(proto)) if (n !== 'constructor' && WRAP.test(n) && !SKIP.test(n)) names.add(n);
  const done: string[] = [];
  for (const n of names) {
    const f = e[n];
    if (typeof f !== 'function') continue;
    e[n] = (...args: any[]) => {
      const r = f.apply(e, args);
      trigger(labelFor(n, args));
      return r;
    };
    done.push(n);
  }
  log('wrapped ' + done.join(', '));
}

function onKey(ev: KeyboardEvent): void {
  if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
  const t = ev.target as HTMLElement | null;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  const key = ev.key.toLowerCase();
  if (key === 'z' && !ev.shiftKey) { ev.preventDefault(); void undo(); }
  else if ((key === 'z' && ev.shiftKey) || key === 'y') { ev.preventDefault(); void redo(); }
}

export function startUndo(): void {
  if (started) return;
  started = true;
  window.addEventListener('keydown', onKey);
  // the end of a click, a key and a change of a control: the viewer may have been changed through something that is not wrapped
  for (const ev of ['pointerup', 'keyup', 'change', 'input']) window.addEventListener(ev, () => trigger(), true);
  let tries = 0;
  const boot = window.setInterval(() => {
    if (++tries > 240) { window.clearInterval(boot); return; }
    const e = eng();
    if (!e?.exportSession || !e.ready) return;
    window.clearInterval(boot);
    hook(e);
    check();
    if (!safetyOff()) window.setInterval(() => { if (!timer) check(true); }, SAFETY_MS);
  }, 500);
  (window as any).__vsUndo = { undo, redo, steps: () => past.length, redoSteps: () => future.length };
}
