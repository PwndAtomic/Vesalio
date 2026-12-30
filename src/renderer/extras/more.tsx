import { enqueueNotice, touchTourLayout } from './noticeQueue';
// More tools for the Extra menu: saved views (with a slideshow), turntable, clean view without panels, transparent PNG, brightness, floor shadow, problem report, feedback form.
// Also: a one-time hint that shows where the Extra menu is, and a short list of the latest errors for the problem report.
// Everything goes through window.__vesalioEngine (scripts/web-patch8.mjs); the engine file itself is not changed.
import { useEffect, useState } from 'react';
import './more.css';
import { openFeedback } from './feedback';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const __OSTEO_BUILD__: string | undefined;

const eng = (): any => (window as any).__vesalioEngine ?? null;
const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (isNl() ? a : b);
const BUILD = (): string => (typeof __OSTEO_BUILD__ === 'string' ? __OSTEO_BUILD__ : 'dev');

interface View { name: string; session: unknown }
const K_VIEWS = 'osteo.views';
const K_EXPO = 'osteo.exposure';
const K_HINT = 'osteo.hint.extra';
function loadViews(): View[] { try { const v = JSON.parse(localStorage.getItem(K_VIEWS) || '[]'); return Array.isArray(v) ? v.slice(0, 12) : []; } catch { return []; } }
function saveViews(v: View[]): void { try { localStorage.setItem(K_VIEWS, JSON.stringify(v)); } catch { /* storage full */ } }

let playTimer = 0;
let rotRaf = 0;

function setRotate(on: boolean): void {
  const e = eng();
  if (!e?.controls) return;
  e.controls.autoRotate = on;
  e.controls.autoRotateSpeed = 1.6;
  cancelAnimationFrame(rotRaf);
  if (on) { const tick = (): void => { e.invalidate?.(); rotRaf = requestAnimationFrame(tick); }; rotRaf = requestAnimationFrame(tick); }
  else e.invalidate?.();
}

function setClean(on: boolean): void {
  document.documentElement.classList.toggle('ex-clean', on);
  if (on && !document.querySelector('.ex-unclean')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip ex-unclean'; b.textContent = T('Menu tonen', 'Show interface');
    b.addEventListener('click', () => setClean(false));
    document.body.appendChild(b);
  }
  if (!on) document.querySelector('.ex-unclean')?.remove();
}

/** A short note, once, that points at the Extra button. */
function showHintOnce(): void {
  try { if (localStorage.getItem(K_HINT)) return; } catch { return; }
  if (touchTourLayout()) return; // the mobile tour introduces tools; no duplicate first-run tip
  const l = document.querySelector('.ex-launch') as HTMLElement | null;
  if (!l || document.querySelector('.ex-hint')) return;
  const r = l.getBoundingClientRect();
  const box = document.createElement('div');
  box.className = 'ex-hint glass';
  if (document.querySelector('.web-rail')) { box.style.left = r.right + 12 + 'px'; box.style.top = Math.max(8, r.top) + 'px'; }
  else { box.style.right = '12px'; box.style.top = r.bottom + 8 + 'px'; }
  const text = document.createElement('span');
  text.textContent = T('Nieuw: onder Extra vind je meten, tekenen, link delen, weergaven en Study+.', 'New: Extra has measuring, drawing, share link, saved views and Study+.');
  const ok = document.createElement('button');
  ok.type = 'button'; ok.className = 'chip'; ok.textContent = T('Begrepen', 'Got it');
  const close = (): void => { try { localStorage.setItem(K_HINT, '1'); } catch { /* ignore */ } box.remove(); };
  ok.addEventListener('click', close);
  box.append(text, ok);
  document.body.appendChild(box);
  window.setTimeout(close, 15000);
}

/** Applies the saved brightness once the viewer exists, keeps the latest errors for the problem report, and shows the hint. */
export function startMore(): void {
  const errs: string[] = ((window as any).__osteoErrors = (window as any).__osteoErrors || []);
  const keep = (m: string): void => { errs.push(m.slice(0, 300)); if (errs.length > 15) errs.shift(); };
  window.addEventListener('error', (ev) => keep(String(ev.message || ev.error)));
  window.addEventListener('unhandledrejection', (ev) => keep('promise: ' + String((ev as PromiseRejectionEvent).reason)));
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && document.documentElement.classList.contains('ex-clean')) setClean(false); });
  // the same 3D rules as the Course while a quiz or the flashcards run (extras/quizLayout.ts)
  void import('./quizLayout').then((m) => m.startQuizLayout()).catch(() => undefined);
  let tries = 0;
  const t = window.setInterval(() => {
    const e = eng();
    if (++tries > 120) { window.clearInterval(t); return; }
    if (!e?.renderer) return;
    window.clearInterval(t);
    const v = Number(localStorage.getItem(K_EXPO));
    if (v > 0.3 && v < 3) { e.renderer.toneMappingExposure = v; e.invalidate?.(); }
  }, 500);
  enqueueNotice({key:'extra-hint',priority:20,delay:30000,run:showHintOnce,expire:600000});
}

export function MoreTools({ setMsg, need, close }: { setMsg: (m: string) => void; need: () => any; close: () => void }) {
  const [views, setViews] = useState<View[]>(loadViews);
  const [rotate, setRot] = useState<boolean>(() => !!eng()?.controls?.autoRotate);
  const [clean, setCl] = useState<boolean>(() => document.documentElement.classList.contains('ex-clean'));
  const [bright, setBright] = useState<number>(() => Number(localStorage.getItem(K_EXPO)) || eng()?.renderer?.toneMappingExposure || 1);
  const [floor, setFloor] = useState<boolean>(() => eng()?.floor?.visible !== false);
  const [playing, setPlaying] = useState<boolean>(playTimer !== 0);
  useEffect(() => () => undefined, []);

  const addView = (): void => {
    const e = need(); if (!e) return;
    if (views.length >= 12) { setMsg(T('Maximaal 12 weergaven.', 'At most 12 views.')); return; }
    const name = window.prompt(T('Naam van deze weergave', 'Name of this view'), T('Weergave ', 'View ') + (views.length + 1));
    if (!name) return;
    const next = [...views, { name: name.slice(0, 40), session: e.exportSession() }];
    setViews(next); saveViews(next); setMsg(T('Weergave opgeslagen.', 'View saved.'));
  };
  const applyView = (v: View): void => { const e = need(); if (!e) return; try { void e.applySession({ version: 1, ...(v.session as object) }); } catch { setMsg(T('Deze weergave kon niet worden toegepast.', 'This view could not be applied.')); } };
  const removeView = (i: number): void => { const next = views.filter((_, j) => j !== i); setViews(next); saveViews(next); };
  const togglePlay = (): void => {
    if (playTimer) { window.clearInterval(playTimer); playTimer = 0; setPlaying(false); return; }
    if (views.length < 2) { setMsg(T('Sla minstens twee weergaven op.', 'Save at least two views.')); return; }
    const e = need(); if (!e) return;
    let i = 0;
    const step = (): void => { try { void e.applySession({ version: 1, ...(views[i % views.length]!.session as object) }); } catch { /* skip */ } i++; };
    step(); playTimer = window.setInterval(step, 6500); setPlaying(true); close();
    const stop = (): void => { if (playTimer) { window.clearInterval(playTimer); playTimer = 0; } };
    e.renderer?.domElement?.addEventListener('pointerdown', stop, { once: true });
  };
  const pngTransparent = async (): Promise<void> => {
    const e = need(); if (!e?.captureImage) return;
    const r = await (window as any).osteo.saveScreenshot(e.captureImage(true, 2));
    setMsg(r ? T('PNG opgeslagen (transparant).', 'PNG saved (transparent).') : T('Opslaan mislukt.', 'Saving failed.'));
  };
  const report = async (): Promise<void> => {
    const e = eng();
    const info = {
      build: BUILD(), page: location.href.split('#')[0], userAgent: navigator.userAgent, viewport: window.innerWidth + 'x' + window.innerHeight, pixelRatio: window.devicePixelRatio,
      language: document.documentElement.lang, theme: document.documentElement.getAttribute('data-theme'), html: document.documentElement.className,
      engine: !!e, engineReady: !!e?.ready, errors: (window as any).__osteoErrors ?? [],
    };
    const text = JSON.stringify(info, null, 1);
    try { await navigator.clipboard.writeText(text); setMsg(T('Gegevens gekopieerd: plak ze in je bericht.', 'Details copied: paste them in your message.')); }
    catch { window.prompt(T('Kopieer dit', 'Copy this'), text); }
  };

  return (
    <div className="ex-more">
      <h5>{T('Weergaven', 'Views')}</h5>
      <div className="ex-views">
        {views.map((v, i) => (
          <div key={i} className="ex-view">
            <button className="chip" onClick={() => applyView(v)}>{v.name}</button>
            <button className="chip ex-x" aria-label={T('Verwijder', 'Delete')} onClick={() => removeView(i)}>×</button>
          </div>
        ))}
      </div>
      <div className="ex-two">
        <button className="chip" onClick={addView}>{T('Deze weergave opslaan', 'Save this view')}</button>
        <button className={'chip' + (playing ? ' selected' : '')} onClick={togglePlay}>{playing ? T('Stop', 'Stop') : T('Afspelen', 'Play')}</button>
      </div>
      <h5>{T('Beeld', 'Display')}</h5>
      <button className={'chip' + (rotate ? ' selected' : '')} onClick={() => { if (!need()) return; setRotate(!rotate); setRot(!rotate); }}>{T('Draaitafel', 'Turntable')}</button>
      <button className="chip" onClick={() => { setClean(true); setCl(true); close(); }}>{clean ? T('Menu tonen', 'Show interface') : T('Schone weergave (zonder panelen)', 'Clean view (no panels)')}</button>
      <button className={'chip' + (floor ? ' selected' : '')} onClick={() => { const e = need(); if (!e?.floor) return; e.floor.visible = !floor; e.invalidate?.(); setFloor(!floor); }}>{T('Schaduw op de vloer', 'Floor shadow')}</button>
      <label className="ex-slide"><span>{T('Helderheid', 'Brightness')}: {bright.toFixed(1)}</span>
        <input type="range" min={0.5} max={2} step={0.1} value={bright} onChange={(ev) => { const v = Number(ev.target.value); setBright(v); const e = eng(); if (e?.renderer) { e.renderer.toneMappingExposure = v; e.invalidate?.(); } try { localStorage.setItem(K_EXPO, String(v)); } catch { /* ignore */ } }} /></label>
      <button className="chip" onClick={() => { void pngTransparent(); }}>{T('PNG zonder achtergrond', 'PNG without background')}</button>
      <h5>{T('Hulp', 'Help')}</h5>
      <button className="chip" onClick={() => { openFeedback(); close(); }}>{T('Feedback of klacht sturen', 'Send feedback or a complaint')}</button>
      <button className="chip" onClick={() => { void report(); }}>{T('Probleem melden (gegevens kopiëren)', 'Report a problem (copy details)')}</button>
      <p className="ex-build">{T('Versie van deze pagina', 'Version of this page')}: {BUILD()}</p>
    </div>
  );
}
