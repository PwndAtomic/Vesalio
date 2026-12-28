// Quiz and flashcards get the same kind of 3D rules as the Course and the nerve maps: while a session runs
// - the loading bar and hints are hidden;
// - on the computer the tabs of the rail and the top bar are hidden (so the model has room), and a button at the top right shows or hides them (the choice is remembered, localStorage osteo.ui.qzShow);
// - during a QUIZ (not the flashcards) the info panel is hidden too, because it shows the names of the structures and would give the answers away;
// - the whole body is fitted and centred once at the start (computer only; the quiz moves the camera itself after that).
// The quiz panel itself (the left sidebar) stays: that is where the questions are. It hooks setQuizMode of the viewer like extras/usage.ts does, so no other file changes.
// Phones keep their own layout (nothing is hidden there except the loading bar and hints).
// This function is called once at the start of the app (from extras/more.tsx), so it also starts the tablet layer (extras/tablet.ts).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { scheduleFit } from '../ui/courseLayout';
import './quizLayout.css';

const eng = (): any => (window as any).__vesalioEngine ?? null;
const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const SHOW_KEY = 'osteo.ui.qzShow';
const readShow = (): boolean => { try { return localStorage.getItem(SHOW_KEY) === '1'; } catch { return false; } };
const writeShow = (v: boolean): void => { try { localStorage.setItem(SHOW_KEY, v ? '1' : '0'); } catch { /* storage not available: kept for this session only */ } };
let installed = false;

function button(): void {
  if (document.querySelector('.qz-dockbtn')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'crs-dockbtn qz-dockbtn';
  b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>';
  const sync = (): void => {
    const on = document.body.classList.contains('qz-show');
    const label = on ? (isNl() ? 'Tabbladen verbergen' : 'Hide the tabs') : (isNl() ? 'Tabbladen tonen' : 'Show the tabs');
    b.setAttribute('aria-label', label); b.title = label; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on);
  };
  b.addEventListener('click', () => { document.body.classList.toggle('qz-show'); writeShow(document.body.classList.contains('qz-show')); sync(); });
  if (readShow()) document.body.classList.add('qz-show'); // the way you left it last time
  sync();
  document.body.appendChild(b);
}

function enter(e: any): void {
  document.body.classList.add('qz-open');
  button();
  // the left panel tells whether this is a quiz or the flashcards (same way as extras/usage.ts)
  window.setTimeout(() => {
    if (!document.body.classList.contains('qz-open')) return;
    const flash = !!document.querySelector('.sidebar [class*="flash" i]');
    document.body.classList.toggle('qz-quiz', !flash);
  }, 600);
  scheduleFit(e, []);
}

function leave(): void {
  document.body.classList.remove('qz-open', 'qz-quiz', 'qz-show');
  document.querySelector('.qz-dockbtn')?.remove();
  window.dispatchEvent(new Event('resize'));
}

export function startQuizLayout(): void {
  if (installed) return;
  installed = true;
  void import('./tablet').then((m) => m.startTablet()).catch(() => undefined);
  let tries = 0;
  const timer = window.setInterval(() => {
    const e = eng();
    if (++tries > 240) { window.clearInterval(timer); return; }
    if (!e || typeof e.setQuizMode !== 'function' || e.__qzLayout) return;
    window.clearInterval(timer);
    e.__qzLayout = true;
    const original = e.setQuizMode.bind(e);
    e.setQuizMode = (on: boolean, ...rest: unknown[]) => {
      const out = original(on, ...rest);
      try { if (on) enter(e); else leave(); } catch { /* the layout is optional */ }
      return out;
    };
  }, 500);
}
