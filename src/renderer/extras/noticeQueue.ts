// Startup notices share a single, idle-aware queue. Explicit user actions stay immediate.
import type { ViewerState } from '../viewer/state';

type Notice = { key: string; priority: number; delay: number; run: () => void | Promise<void>; ready?: boolean; expire?: number };
type Queued = Notice & { at: number; until: number };
const pending = new Map<string, Queued>();
const activePointers = new Set<number>();
let viewer: ViewerState | null = null;
let lastInput = Date.now();
let lastNotice = 0;
let timer = 0;
let bound = false;
let running = false;
let wasBlocked = false;
export const readTourState = (): ViewerState | null => viewer;
export function publishTourState(state: ViewerState | null): void {
  viewer = state;
  if (state) window.dispatchEvent(new Event('vesalio:viewer-state'));
}
export function touchTourLayout(): boolean {
  return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth <= 1100) || !!document.querySelector('.app.phone');
}
export function visibleElement(selector: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none') return el;
  }
  return null;
}
const BLOCKERS = '.modal-backdrop, .ex18-back, .fb-back, .rt-host, .rt-pop, .inst-card, .osp-note, .osu-note, .ex-hint, .tr3-root, .vs-mobile-tour, .tour-overlay, .ex-menu, .app.presentation, .app.phone .sheet, .m2-sheet, .crs-sheet, .tl-sheet, .quiz-run, .flash-run, .vs-mw, .vs-mw-moving, .ex18-pop, .ex-ruler-chip, .ex-drawbar, [role="dialog"][aria-modal="true"]';
export function noticesBlocked(): boolean {
  const focus = document.activeElement;
  return document.hidden || activePointers.size > 0 || (document.documentElement.classList.contains('vs-orbiting') || document.documentElement.classList.contains('m2-focus')) ||
    !!visibleElement(BLOCKERS) || (focus instanceof HTMLElement && (focus.matches('input:not([type=button]),textarea,select') || focus.isContentEditable));
}
function bind(): void {
  if (bound) return;
  bound = true;
  const input = (): void => { lastInput = Date.now(); };
  window.addEventListener('pointerdown', e => { activePointers.add(e.pointerId); input(); }, true);
  const end = (e: PointerEvent): void => { activePointers.delete(e.pointerId); input(); };
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);
  window.addEventListener('wheel', input, { passive: true, capture: true });
  window.addEventListener('keydown', input, true);
  window.addEventListener('blur', () => { activePointers.clear(); input(); });
  document.addEventListener('visibilitychange', () => { activePointers.clear(); input(); });
}
function schedule(ms = 500): void {
  if (timer || running || !pending.size) return;
  timer = window.setTimeout(() => { timer = 0; void tick(); }, ms);
}
async function tick(): Promise<void> {
  const now = Date.now();
  for (const [k,v] of pending) if (now > v.until) pending.delete(k);
  if (!pending.size) return;
  if (noticesBlocked()) { wasBlocked = true; schedule(); return; }
  if (wasBlocked) { lastNotice = now; wasBlocked = false; }
  if (now - lastInput < 1400 || now - lastNotice < 2600) { schedule(); return; }
  const next = [...pending.values()].filter(n => n.at <= now && (!n.ready || viewer?.ready))
    .sort((a,b) => b.priority - a.priority || a.at - b.at)[0];
  if (!next) { schedule(); return; }
  pending.delete(next.key);
  running = true;
  try { await next.run(); } catch { /* a failed optional notice must not block the rest */ }
  finally { running = false; lastNotice = Date.now(); schedule(); }
}
export function enqueueNotice(notice: Notice): void {
  bind();
  if (pending.has(notice.key)) return;
  const now = Date.now();
  pending.set(notice.key, { ...notice, at: now + notice.delay, until: notice.expire ? now + notice.expire : Infinity });
  schedule();
}
// Automatic updates must never reload an active lesson, dialog or gesture.
export function quietForUpdate(): boolean {
  bind();
  return !!viewer?.ready && !noticesBlocked() && Date.now() - lastInput >= 1400 && !running;
}
