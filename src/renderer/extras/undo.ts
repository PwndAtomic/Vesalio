// Undo and redo for what you change in the viewer: layers on or off, opacity, the tools (x-ray, explode, cross-section ...) and the selection or region you focus on.
// Made without touching the viewer engine: it takes a snapshot of engine.exportSession() when something has changed and has been still for half a second (so dragging a slider is ONE step),
// and goes back by giving that snapshot to engine.applySession(). The camera is not a step by itself (turning the model does not fill the list); an undo that does not change the focus keeps the camera where it is.
// Keys: Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo (not while typing in a field). After a change a small pill at the bottom shows "Ongedaan maken / Undo" for a few seconds, which also works on a touch screen.
// Up to 50 steps in memory (gone when the page closes). Not recorded: the first 4 seconds after the viewer is ready (the saved session being restored), and while a quiz is open.
// Started once from main.tsx when the browser is idle.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { T, el } from './ui18';
import './undo.css';

interface Snap { key: string; session: any }

const LIMIT = 50, POLL_MS = 300, STILL_MS = 500, WARMUP_MS = 4000, SHOW_MS = 5000, QUIET_MS = 1200;
const eng = (): any => (window as any).__vesalioEngine ?? null;
const keyOf = (s: any): string => JSON.stringify([s.layers, s.focus, s.tools]);

let started = false;
let past: Snap[] = [];
let future: Snap[] = [];
let cur: Snap | null = null;
let busy = false;
let pendingKey = '';
let pendingSince = 0;
let quietUntil = 0;
let readyAt = 0;
let pill: HTMLElement | null = null;
let hideTimer = 0;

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
  try { const s = e.exportSession(); cur = { key: keyOf(s), session: snap.session }; } catch { /* keep the old key */ }
  pendingKey = '';
  quietUntil = Date.now() + QUIET_MS;
  busy = false;
}

export async function undo(): Promise<boolean> {
  if (busy || !cur || past.length === 0) return false;
  future.push(cur);
  const snap = past.pop()!;
  await restore(snap);
  showPill(T('Ongedaan gemaakt', 'Undone'), 'redo');
  return true;
}

export async function redo(): Promise<boolean> {
  if (busy || !cur || future.length === 0) return false;
  past.push(cur);
  const snap = future.pop()!;
  await restore(snap);
  showPill(T('Opnieuw gedaan', 'Redone'), 'undo');
  return true;
}

function poll(): void {
  const e = eng();
  if (busy || !e?.exportSession) return;
  if (!readyAt) readyAt = Date.now() + WARMUP_MS;
  let s: any;
  try { s = e.exportSession(); } catch { return; }
  if (!s?.layers) return;
  const k = keyOf(s);
  if (!cur || Date.now() < readyAt || Date.now() < quietUntil || document.body.classList.contains('qz-open')) { cur = { key: k, session: s }; pendingKey = ''; return; }
  if (k === cur.key) { pendingKey = ''; return; }
  if (k !== pendingKey) { pendingKey = k; pendingSince = Date.now(); return; }
  if (Date.now() - pendingSince < STILL_MS) return;
  past.push(cur);
  if (past.length > LIMIT) past.shift();
  future = [];
  cur = { key: k, session: s };
  pendingKey = '';
  showPill(T('Weergave gewijzigd', 'View changed'), 'undo');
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
  window.setInterval(poll, POLL_MS);
  window.addEventListener('keydown', onKey);
}
