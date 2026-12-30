// Accessibility for the 3D window: keyboard control of the model, a high-contrast mode and announcements for screen readers. Started by v18.ts.
// Keyboard: click the 3D window or press Tab until it has the focus, then the arrow keys turn the model, Shift with the arrows moves it, + and - zoom, Home goes back to the whole body.
// It only acts when no text box, button or window has the focus, so it never steals keys from the rest of the app. The moves themselves are made by extras/cameraController.ts (a key press also counts as moving the camera yourself).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { el, toast, T } from './ui18';
import { getCameraController } from './cameraController';
import './a11y.css';

const eng = (): any => (window as any).__vesalioEngine ?? null;
const K_HC = 'osteo.contrast'; // '1' on, '0' off, nothing = follow the system setting

export function contrastOn(): boolean {
  let v: string | null = null;
  try { v = localStorage.getItem(K_HC); } catch { /* ignore */ }
  if (v === '1') return true;
  if (v === '0') return false;
  try { return window.matchMedia('(prefers-contrast: more)').matches; } catch { return false; }
}
export function applyContrast(): void { document.documentElement.classList.toggle('ex18-hc', contrastOn()); }
export function toggleContrast(): void {
  const on = !contrastOn();
  try { localStorage.setItem(K_HC, on ? '1' : '0'); } catch { /* ignore */ }
  applyContrast();
  announce(on ? T('Hoog contrast aan', 'High contrast on') : T('Hoog contrast uit', 'High contrast off'));
  toast(on ? T('Hoog contrast aan (Alt+H om uit te zetten)', 'High contrast on (Alt+H to turn off)') : T('Hoog contrast uit', 'High contrast off'));
}

let live: HTMLElement | null = null;
/** Says something to a screen reader without showing it. */
export function announce(text: string): void {
  if (!live || !live.isConnected) {
    live = el('div', 'ex18-sr');
    live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
    document.body.appendChild(live);
  }
  const l = live;
  l.textContent = '';
  window.setTimeout(() => { l.textContent = text; }, 60);
}

function blocked(): boolean {
  return !!document.querySelector('.ex18-back, .modal-backdrop, .ex18-pop, [role="dialog"]:not(.ex18-box), .ex-ruler-chip, .ex-drawbar');
}

function onKey(ev: KeyboardEvent): void {
  if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const t = ev.target as HTMLElement | null;
  if (!t || !(t === document.body || t.tagName === 'CANVAS')) return; // not while a button, text box or list has the focus
  if (blocked()) return;
  const ctl = getCameraController();
  if (!ctl) return;
  const big = ev.shiftKey;
  const k = ev.key;
  const STEP = 0.09; // about 5 degrees
  let done = true;
  if (k === 'ArrowLeft') big ? ctl.pan(0.03, 0) : ctl.orbit(STEP, 0);
  else if (k === 'ArrowRight') big ? ctl.pan(-0.03, 0) : ctl.orbit(-STEP, 0);
  else if (k === 'ArrowUp') big ? ctl.pan(0, -0.03) : ctl.orbit(0, -STEP);
  else if (k === 'ArrowDown') big ? ctl.pan(0, 0.03) : ctl.orbit(0, STEP);
  else if (k === '+' || k === '=') ctl.zoom(0.9);
  else if (k === '-' || k === '_') ctl.zoom(1.1);
  else if (k === 'Home') done = ctl.home();
  else done = false;
  if (done) { ctl.markManual(); ev.preventDefault(); }
}

function prepCanvas(): void {
  let tries = 0;
  const timer = window.setInterval(() => {
    if (++tries > 240) { window.clearInterval(timer); return; }
    const c = eng()?.renderer?.domElement as HTMLCanvasElement | undefined;
    if (!c) return;
    window.clearInterval(timer);
    c.tabIndex = 0;
    c.setAttribute('role', 'application');
    c.setAttribute('aria-roledescription', T('3D-model', '3D model'));
    c.setAttribute('aria-label', T('3D-model. Pijltjestoetsen draaien het model, Shift met pijltjes verschuift het, plus en min zoomen, Home gaat terug naar het hele lichaam.', '3D model. The arrow keys turn the model, Shift with the arrows moves it, plus and minus zoom, Home goes back to the whole body.'));
  }, 500);
}

let started = false;
export function startA11y(): void {
  if (started) return;
  started = true;
  applyContrast();
  try { window.matchMedia('(prefers-contrast: more)').addEventListener('change', applyContrast); } catch { /* old browser */ }
  window.addEventListener('keydown', onKey);
  prepCanvas();
}
