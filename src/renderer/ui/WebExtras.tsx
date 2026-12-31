import { SectionOptions, ExplodeOptions, DetailOptions } from './DissectionControls';
// Browser version, PC layout: nothing at the top or bottom. Left: a rail with the panels, search, learn menu, quiz, tools and settings.
// Right: a dock with the view cube, move and rotate pads, zoom, and the display tools. Panels of the learn menu open next to the right dock.
// Keys: arrows move the view, Shift+arrows turn it, + and - zoom, Home shows the whole body; in a quiz 1-9 choose an answer and Enter goes on.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Bootstrap } from '../../shared/types';
import type { LeftTab } from '../../shared/sessionModel';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import type { Lang } from '../i18n';
import { AnatomyLab } from './AnatomyLab';
import { AtlasHub } from './AtlasHub';
import { CourseTab } from './CourseTab';
import { CtTab } from './CtTab';
import { EarTab } from './EarTab';
import { MrcsTab } from './MrcsTab';
import { NerveMapTab } from './NerveMapTab';
import { Compass } from './Compass';
import { LayersDock, setLayersDock, toggleLayersDock, useLayersDock } from './LayersDock';
import '../web.css';
import '../web4.css';
import '../loadbar.css';

type Panel = 'labs' | 'atlas' | 'course' | 'ct' | 'ear' | 'mrcs' | 'nerves' | null;
type Pop = 'cut' | 'opacity' | 'spread' | null;
const MODEL_KEY = 'osteo.modelSet';
const bus = new EventTarget();

interface CameraApi {
  cameraRotation(): number[];
  lookFrom(x: number, y: number, z: number): void;
  panBy(dx: number, dy: number): void;
  tiltBy(deg: number): void;
  yawBy(deg: number): void;
  dollyBy(f: number): void;
}

type MoveApi = { setMoveMode(on: boolean): void; resetMoves(): void };
const ICONS: Record<string, string> = {
  labs: 'M9 3h6M10 3v6l-6 10a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-10V3M7 16h10',
  atlas: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20|M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  course: 'M22 10 12 5 2 10l10 5 10-5z|M6 12v5c3 3 9 3 12 0v-5',
  ct: 'M3 7V5a2 2 0 0 1 2-2h2|M17 3h2a2 2 0 0 1 2 2v2|M21 17v2a2 2 0 0 1-2 2h-2|M7 21H5a2 2 0 0 1-2-2v-2|M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  ear: 'M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3 3 0 0 1-5.5 1.5|M15 8.5a2.5 2.5 0 0 0-5 0',
  mrcs: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z|M14 2v6h6|M16 13H8|M16 17H8|M10 9H8',
  nerves: 'M22 12h-4l-3 9L9 3l-3 9H2',
  print: 'M6 9V2h12v7|M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2|M6 14h12v8H6z',
  model: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z|M3.27 6.96 12 12.01l8.73-5.05|M12 22.08V12',
  layers: 'M12 2 2 7l10 5 10-5-10-5z|M2 17l10 5 10-5|M2 12l10 5 10-5',
  regions: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z|M8 2v16|M16 6v16',
  mylist: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z|M12 16v-4|M12 8h.01',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z|M21 21l-4.35-4.35',
  about: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z|M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3|M12 17h.01',
  quiz: 'M9 11l3 3L22 4|M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  tools: 'M4 21v-7|M4 10V3|M12 21v-9|M12 8V3|M20 21v-5|M20 12V3|M1 14h6|M9 8h6|M17 16h6',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  up: 'M12 19V5|M5 12l7-7 7 7',
  down: 'M12 5v14|M19 12l-7 7-7-7',
  left: 'M19 12H5|M12 19l-7-7 7-7',
  right: 'M5 12h14|M12 5l7 7-7 7',
  tiltUp: 'M18 15l-6-6-6 6',
  tiltDown: 'M6 9l6 6 6-6',
  turnL: 'M3 12a9 9 0 1 0 3-6.7|M3 4v5h5',
  turnR: 'M21 12a9 9 0 1 1-3-6.7|M21 4v5h-5',
  plus: 'M12 5v14|M5 12h14',
  minus: 'M5 12h14',
  home: 'M3 11l9-8 9 8|M5 10v10h14V10',
  back: 'M9 14 4 9l5-5|M20 20v-7a4 4 0 0 0-4-4H4',
  forward: 'M15 14l5-5-5-5|M4 20v-7a4 4 0 0 1 4-4h12',
  xray: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z|M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  labels: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z|M7 7h.01',
  showAll: 'M3 3h7v7H3z|M14 3h7v7h-7z|M14 14h7v7h-7z|M3 14h7v7H3z',
  cut: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M20 4 8.12 15.88|M14.47 14.48 20 20|M8.12 8.12 12 12',
  opacity: 'M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z',
  spread: 'M15 3h6v6|M9 21H3v-6|M21 3l-7 7|M3 21l7-7',
  move: 'M5 9l-3 3 3 3|M9 5l3-3 3 3|M15 19l-3 3-3-3|M19 9l3 3-3 3|M2 12h20|M12 2v20',
  putback: 'M1 4v6h6|M3.51 15a9 9 0 1 0 2.13-9.36L1 10',
  more: 'M5 12h.01|M12 12h.01|M19 12h.01',
};
function Ico({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {(ICONS[name] ?? '').split('|').map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

/** A button that keeps repeating while it is held down (move, turn and zoom pads). run(5) is the first, bigger step, run(1) the steady ones. */
function Hold({ run, icon, label, className }: { run: (m: number) => void; icon: string; label: string; className?: string }) {
  const timer = useRef(0);
  const stop = (): void => { if (timer.current) { window.clearInterval(timer.current); timer.current = 0; } };
  useEffect(() => stop, []);
  return (
    <button className={className} aria-label={label} data-tip={label}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); stop(); run(5); timer.current = window.setInterval(() => run(1), 16); }}
      onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(8); } }}><Ico name={icon} size={18} /></button>
  );
}

/** The rail on the left. Panels (layers, regions, my list), search, learn menu, quiz, tools, info, settings, language, about. */
export function WebRail(p: {
  lang: Lang; tab: LeftTab; open: boolean; infoOpen: boolean; toolsOpen?: boolean; quizActive?: boolean;
  onTab: (t: LeftTab) => void; onInfo: () => void; onTools?: () => void; onSearch?: () => void; onQuiz?: () => void;
  onSettings?: () => void; onLanguage?: () => void; onAbout?: () => void;
}) {
  const nl = p.lang === 'nl';
  const dockOpen = useLayersDock();
  useEffect(() => { if (p.quizActive) setLayersDock(false); }, [p.quizActive]);
  const [fly, setFly] = useState(false);
  const [bpReady, setBpReady] = useState(false);
  const flyRef = useRef<HTMLDivElement>(null);
  const model = ((): 'z-anatomy' | 'bodyparts3d' => { try { return localStorage.getItem(MODEL_KEY) === 'bodyparts3d' ? 'bodyparts3d' : 'z-anatomy'; } catch { return 'z-anatomy'; } })();
  useEffect(() => { void fetch('data-bp/layers.json', { method: 'HEAD' }).then((r) => setBpReady(r.ok)).catch(() => setBpReady(false)); }, []);
  useEffect(() => {
    if (!fly) return;
    const onDoc = (e: MouseEvent): void => { if (!flyRef.current?.contains(e.target as Node)) setFly(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [fly]);
  const tabs: [LeftTab, string][] = [['layers', nl ? 'Lagen' : 'Layers'], ['regions', nl ? 'Regio\u2019s' : 'Regions'], ['mylist', nl ? 'Mijn lijst' : 'My list']];
  const learn: [Exclude<Panel, null>, string][] = [
    ['labs', 'Labs'],
    ['atlas', 'Atlas'], ['course', nl ? 'Cursus' : 'Course'], ['ct', nl ? 'CT-doorsneden' : 'CT slices'], ['ear', nl ? 'Oor 3D' : 'Ear 3D'],
    ['mrcs', nl ? 'MRCS-notities' : 'MRCS notes'], ['nerves', nl ? 'Zenuwkaarten' : 'Nerve maps'],
  ];
  const switchModel = (): void => {
    try { localStorage.setItem(MODEL_KEY, model === 'bodyparts3d' ? 'z-anatomy' : 'bodyparts3d'); } catch { /* storage not available */ }
    window.location.reload();
  };
  const B = (id: string, label: string, on: boolean | undefined, run: (() => void) | undefined, disabled?: boolean): ReactNode => (
    <button key={id} className={on ? 'on' : ''} aria-pressed={on} aria-label={label} data-tip={label} disabled={disabled} onClick={run}><Ico name={id} /></button>
  );
  return (
    <nav className="web-rail" aria-label={nl ? 'Panelen' : 'Panels'}>
      {document.querySelector('base[data-vesalio-app]') && B('home', nl ? 'Naar de startpagina' : 'Back to homepage', undefined, () => { window.location.href = new URL(nl ? 'nl/' : './', document.baseURI).href; })}
      {tabs.map(([id, label]) => (
        <button key={id} className={(id === 'layers' ? 'web-layers-fab ' : '') + ((id === 'layers' ? dockOpen : p.open && p.tab === id && !dockOpen) && !p.quizActive ? 'on' : '')} aria-pressed={id === 'layers' ? dockOpen : p.open && p.tab === id && !dockOpen} aria-expanded={id === 'layers' ? dockOpen : undefined} aria-controls={id === 'layers' ? 'web-layers-dock' : undefined} aria-label={label} data-tip={label} disabled={p.quizActive} onClick={() => { if (id === 'layers') { if (!dockOpen) { if (p.open) p.onTab(p.tab); if (p.toolsOpen) p.onTools?.(); } toggleLayersDock(); } else { setLayersDock(false); p.onTab(id); } }}><Ico name={id} /></button>
      ))}
      <span className="web-rail-sep" />
      {B('search', nl ? 'Zoeken (Ctrl+K)' : 'Search (Ctrl+K)', false, p.onSearch)}
      <div className="web-fly-wrap" ref={flyRef}>
        <button className={fly ? 'on' : ''} aria-pressed={fly} aria-haspopup="menu" aria-expanded={fly} aria-label={nl ? 'Leren' : 'Learn'} data-tip={nl ? 'Leren' : 'Learn'} onClick={() => setFly(!fly)}><Ico name="atlas" /></button>
        {fly && (
          <div className="web-fly" role="menu">
            {learn.map(([id, label]) => (
              <button key={id} role="menuitem" onClick={() => { setFly(false); setLayersDock(false); bus.dispatchEvent(new CustomEvent('learn', { detail: id })); }}><Ico name={id} size={18} /><span>{label}</span></button>
            ))}
            {bpReady && (
              <>
                <hr />
                <button role="menuitem" onClick={switchModel}><Ico name="model" size={18} /><span>{model === 'bodyparts3d' ? 'BodyParts3D \u2192 Z-Anatomy' : 'Z-Anatomy \u2192 BodyParts3D'}</span></button>
              </>
            )}
          </div>
        )}
      </div>
      {B('quiz', nl ? 'Quiz' : 'Quiz', p.quizActive, () => { setLayersDock(false); p.onQuiz?.(); })}
      {B('tools', nl ? 'Gereedschap' : 'Tools', p.toolsOpen, () => { setLayersDock(false); p.onTools?.(); }, p.quizActive)}
      {B('info', nl ? 'Informatie' : 'Info', p.infoOpen, p.onInfo, p.quizActive)}
      <span className="web-rail-sep" />
      {B('gear', nl ? 'Instellingen' : 'Settings', false, p.onSettings)}
      {B('about', nl ? 'Over Vesalio' : 'About Vesalio', false, p.onAbout)}
      <button className="text" aria-label={nl ? 'Taal' : 'Language'} data-tip={nl ? 'Taal' : 'Language'} onClick={p.onLanguage}>{nl ? 'EN' : 'NL'}</button>
    </nav>
  );
}

// Faces of the view cube, with anatomical terms. +z is the front of the body, +x the left side of the body, +y up.
const FACES: { id: string; css: string; dir: [number, number, number]; nl: string; en: string; n: [number, number, number] }[] = [
  { id: 'front', css: 'translateZ(26px)', dir: [0, 0.04, 1], nl: 'Ventraal', en: 'Anterior', n: [0, 0, 1] },
  { id: 'back', css: 'rotateY(180deg) translateZ(26px)', dir: [0, 0.04, -1], nl: 'Dorsaal', en: 'Posterior', n: [0, 0, -1] },
  { id: 'left', css: 'rotateY(90deg) translateZ(26px)', dir: [1, 0.04, 0], nl: 'Sinister', en: 'Sinister', n: [1, 0, 0] },
  { id: 'right', css: 'rotateY(-90deg) translateZ(26px)', dir: [-1, 0.04, 0], nl: 'Dexter', en: 'Dexter', n: [-1, 0, 0] },
  { id: 'top', css: 'rotateX(90deg) translateZ(26px)', dir: [0, 1, 0.002], nl: 'Craniaal', en: 'Superior', n: [0, 1, 0] },
  { id: 'bottom', css: 'rotateX(-90deg) translateZ(26px)', dir: [0, -1, 0.002], nl: 'Caudaal', en: 'Inferior', n: [0, -1, 0] },
];

/** The view cube turns with the camera, in the colours of the theme; a click on a face looks from that side. */
function ViewCube({ lang, engine }: { lang: Lang; engine: ViewerEngine }) {
  const cube = useRef<HTMLDivElement>(null);
  const cap = useRef<HTMLSpanElement>(null);
  const faceEls = useRef<(HTMLElement | null)[]>([]);
  const nl = lang === 'nl';
  const api = engine as unknown as CameraApi;
  useEffect(() => {
    let raf = 0, last = '', lastFace = -1;
    const s = [1, -1, 1];
    const tick = (): void => {
      raf = requestAnimationFrame(tick);
      const r = api.cameraRotation();
      if (!cube.current || r.length < 9) return;
      const m = (i: number, j: number): number => r[i * 3 + j] * s[i] * s[j];
      const css = `matrix3d(${m(0, 0)},${m(1, 0)},${m(2, 0)},0,${m(0, 1)},${m(1, 1)},${m(2, 1)},0,${m(0, 2)},${m(1, 2)},${m(2, 2)},0,0,0,0,1)`;
      if (css !== last) { cube.current.style.transform = css; last = css; }
      let best = 0, bestZ = -2;
      FACES.forEach((f, i) => { const z = r[6] * f.n[0] + r[7] * f.n[1] + r[8] * f.n[2]; if (z > bestZ) { bestZ = z; best = i; } });
      if (best !== lastFace) {
        lastFace = best;
        faceEls.current.forEach((el, i) => el?.classList.toggle('on', i === best));
        if (cap.current) cap.current.textContent = nl ? FACES[best].nl : FACES[best].en;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [api, nl]);
  return (
    <div className="web-cube-wrap">
      <div className="web-cube-scene">
        <div className="web-cube" ref={cube}>
          {FACES.map((f, i) => (
            <i key={f.id} ref={(el) => { faceEls.current[i] = el; }} style={{ transform: f.css }} role="button" tabIndex={0} aria-label={nl ? f.nl : f.en}
              onClick={() => api.lookFrom(f.dir[0], f.dir[1], f.dir[2])} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') api.lookFrom(f.dir[0], f.dir[1], f.dir[2]); }}>{nl ? f.nl : f.en}</i>
          ))}
        </div>
      </div>
      <span className="web-cube-cap" ref={cap} />
      <Compass lang={lang} engine={engine} className="web-compass-dock" />
    </div>
  );
}

/** The dock on the right: cube, move pad, turn pad, zoom, display tools. */
function WebRight({ lang, engine, vs }: { lang: Lang; engine: ViewerEngine; vs: ViewerState | null }) {
  const nl = lang === 'nl';
  const api = engine as unknown as CameraApi;
  const t = vs?.tools;
  const [pop, setPop] = useState<Pop>(null);
  const [moveOn, setMoveOn] = useState(false);
  const moveApi = engine as unknown as MoveApi;
  const dockRef = useRef<HTMLDivElement>(null);
  const [loadRight, setLoadRight] = useState(120);
  useEffect(() => {
    const measure = (): void => { const r = dockRef.current?.getBoundingClientRect(); if (r) setLoadRight(Math.round(window.innerWidth - r.left + 10)); };
    measure();
    const t = window.setTimeout(measure, 600);
    window.addEventListener('resize', measure);
    return () => { window.clearTimeout(t); window.removeEventListener('resize', measure); };
  }, [vs?.preload.active]);
  const [cam, setCam] = useState(false);
  useEffect(() => { document.documentElement.classList.toggle('vs-cam-open', cam); return () => { document.documentElement.classList.remove('vs-cam-open'); }; }, [cam]);
  const [adv, setAdv] = useState(false);
  const set = (p: Parameters<ViewerEngine['setTools']>[0]): void => engine.setTools(p);
  const axes: ('x' | 'y' | 'z')[] = ['x', 'y', 'z'];
  const axisName = (a: string): string => (a === 'x' ? (nl ? 'Links-rechts' : 'Left-right') : a === 'y' ? (nl ? 'Boven-onder' : 'Up-down') : (nl ? 'Voor-achter' : 'Front-back'));
  const print = (): void => { void (engine as unknown as { exportSelectionStl(): Promise<string> }).exportSelectionStl().then((m) => window.alert(m)); };
  const D = (id: string, label: string, on: boolean | undefined, run: () => void, off?: boolean): ReactNode => (
    <button key={id} className={on ? 'on' : ''} disabled={off} aria-pressed={on === undefined ? undefined : on} aria-label={label} data-tip={label} onClick={run}><Ico name={id} size={18} /></button>
  );
  return (
    <>
      <div className="web-right" ref={dockRef} aria-label={nl ? 'Besturing' : 'Controls'}>
        <div className="web-card web-cube-card"><ViewCube lang={lang} engine={engine} /><button type="button" className="web-cam-toggle" aria-pressed={cam} aria-label={nl ? 'Camerabesturing' : 'Camera controls'} data-tip={nl ? 'Camerabesturing' : 'Camera controls'} onClick={() => setCam(!cam)}><Ico name="tools" size={16} /></button></div>
        <div className="web-card" role="group" aria-label={nl ? 'Verschuiven' : 'Move'}>
          <div className="web-pad">
            <i />
            <Hold run={(m) => api.panBy(0, 0.012 * m)} icon="up" label={nl ? 'Omhoog' : 'Up'} />
            <i />
            <Hold run={(m) => api.panBy(-0.012 * m, 0)} icon="left" label={nl ? 'Naar links' : 'Left'} />
            <button aria-label={nl ? 'Hele lichaam' : 'Whole body'} data-tip={nl ? 'Hele lichaam' : 'Whole body'} onClick={() => engine.backToBody()}><Ico name="home" size={18} /></button>
            <Hold run={(m) => api.panBy(0.012 * m, 0)} icon="right" label={nl ? 'Naar rechts' : 'Right'} />
            <i />
            <Hold run={(m) => api.panBy(0, -0.012 * m)} icon="down" label={nl ? 'Omlaag' : 'Down'} />
            <i />
          </div>
        </div>
        <div className="web-card" role="group" aria-label={nl ? 'Draaien' : 'Turn'}>
          <div className="web-pad">
            <Hold run={(m) => api.yawBy(-1.2 * m)} icon="turnL" label={nl ? 'Draai naar links' : 'Turn left'} />
            <Hold run={(m) => api.tiltBy(-1.1 * m)} icon="tiltUp" label={nl ? 'Van boven bekijken' : 'View from above'} />
            <Hold run={(m) => api.yawBy(1.2 * m)} icon="turnR" label={nl ? 'Draai naar rechts' : 'Turn right'} />
            <Hold run={(m) => api.dollyBy(1 - 0.012 * m)} icon="plus" label={nl ? 'Inzoomen' : 'Zoom in'} />
            <Hold run={(m) => api.tiltBy(1.1 * m)} icon="tiltDown" label={nl ? 'Van onder bekijken' : 'View from below'} />
            <Hold run={(m) => api.dollyBy(1 + 0.012 * m)} icon="minus" label={nl ? 'Uitzoomen' : 'Zoom out'} />
          </div>
        </div>
        <div className="web-card" role="group" aria-label={nl ? 'Weergave' : 'Display'}>
          <div className="web-pad">
            {D('xray', nl ? 'R\u00f6ntgenweergave (X)' : 'X-ray (X)', !!t?.xray, () => set({ xray: !t?.xray }))}
            {D('labels', nl ? 'Namen aan/uit (L)' : 'Names on/off (L)', !!t?.labels, () => set({ labels: !t?.labels }))}
            {D('showAll', nl ? 'Alles tonen' : 'Show all', undefined, () => engine.showAll())}
            
            
            
            {D('move', nl ? 'Onderdelen verplaatsen: sleep een onderdeel los' : 'Move parts: drag a part loose', moveOn, () => { const on = !moveOn; setMoveOn(on); moveApi.setMoveMode(on); })}
            {D('putback', nl ? 'Verplaatste onderdelen terugzetten' : 'Put moved parts back', undefined, () => moveApi.resetMoves())}
            {D('back', nl ? 'Vorige weergave' : 'Previous view', undefined, () => engine.goBack(), !vs?.canBack)}
            {D('forward', nl ? 'Volgende weergave' : 'Next view', undefined, () => engine.goForward(), !vs?.canForward)}
            {D('more', nl ? 'Meer gereedschap' : 'More tools', adv || pop !== null, () => { if (adv || pop !== null) { setAdv(false); setPop(null); } else setAdv(true); })}
            {(adv || pop !== null) && (
              <>
                {D('cut', nl ? 'Doorsnede' : 'Section', pop === 'cut', () => setPop(pop === 'cut' ? null : 'cut'))}
                {D('opacity', nl ? 'Doorzichtigheid' : 'Opacity', pop === 'opacity', () => setPop(pop === 'opacity' ? null : 'opacity'))}
                {D('spread', nl ? 'Uit elkaar' : 'Spread', pop === 'spread', () => setPop(pop === 'spread' ? null : 'spread'))}
                {D('print', nl ? '3D-print (STL)' : '3D print (STL)', undefined, print)}
              </>
            )}
          </div>
        </div>
      </div>
      {vs?.preload.active && (() => {
        const pct = vs.preload.total > 0 ? Math.round((vs.preload.done / vs.preload.total) * 100) : 0;
        const label = (nl ? 'Alle lagen laden' : 'Loading all layers') + ' ' + vs.preload.done + '/' + vs.preload.total;
        return (
          <div className="web-load" style={{ right: loadRight }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label} title={label}>
            <i style={{ height: pct + "%" }} />
          </div>
        );
      })()}
      {pop && t && (
        <div className="web-pop" role="dialog">
          {pop === 'cut' && (
            <>
              <h4>{nl ? 'Doorsnede' : 'Section'}</h4>
              <SectionOptions lang={lang} tools={t} engine={engine} hasSelection={vs?.focus.kind !== 'body'} />
              <label className="web-row"><span>{nl ? 'Doorsnede aan' : 'Cut on'}</span><input type="checkbox" checked={t.clipEnabled} onChange={(e) => set({ clipEnabled: e.target.checked })} /></label>
              <div className="web-seg" role="group">
                {axes.map((a) => <button key={a} className={t.clipAxis === a ? 'on' : ''} disabled={!t.clipEnabled} aria-pressed={t.clipAxis === a} onClick={() => set({ clipAxis: a })}>{axisName(a)}</button>)}
              </div>
              <label className="web-slider"><span>{nl ? 'Plek' : 'Position'}</span><input type="range" min={-1} max={1} step={0.01} value={t.clipPosition} disabled={!t.clipEnabled} onChange={(e) => set({ clipPosition: Number(e.target.value) })} /></label>
              <label className="web-row"><span>{nl ? 'Andere kant tonen' : 'Flip side'}</span><input type="checkbox" checked={t.clipFlip} disabled={!t.clipEnabled} onChange={(e) => set({ clipFlip: e.target.checked })} /></label>
            </>
          )}
          {pop === 'opacity' && (
            <>
              <h4>{nl ? 'Doorzichtigheid' : 'Opacity'}</h4>
              <label className="web-slider"><span>{nl ? 'Doorzichtig' : 'Transparent'}</span><input type="range" min={0} max={1} step={0.01} value={t.transparency} onChange={(e) => set({ transparency: Number(e.target.value) })} /></label>
              <label className="web-row"><span>{nl ? 'R\u00f6ntgenweergave' : 'X-ray'}</span><input type="checkbox" checked={t.xray} onChange={(e) => set({ xray: e.target.checked })} /></label>
            </>
          )}
          {pop === 'spread' && (
            <>
              <h4>{nl ? 'Uit elkaar' : 'Spread'}</h4>
              <label className="web-slider"><span>{nl ? 'Afstand' : 'Distance'}</span><input type="range" min={0} max={1} step={0.01} value={t.explode} onChange={(e) => set({ explode: Number(e.target.value) })} /></label>
              <ExplodeOptions lang={lang} tools={t} engine={engine} />
              <DetailOptions lang={lang} tools={t} engine={engine} />
              <p className="web-note">{nl ? 'Trekt de onderdelen van elkaar zodat je ze apart ziet.' : 'Pulls the parts apart so you can see them one by one.'}</p>
            </>
          )}
        </div>
      )}
    </>
  );
}

export function WebExtras({ lang, boot, engine, vs }: { lang: Lang; boot: Bootstrap; engine: ViewerEngine; vs: ViewerState | null }) {
  const [panel, setPanel] = useState<Panel>(null);
  const api = engine as unknown as CameraApi;
  const close = (): void => setPanel(null);
  useEffect(() => {
    const on = (e: Event): void => { const id = (e as CustomEvent<Panel>).detail; setPanel((cur) => (cur === id ? null : id)); };
    bus.addEventListener('learn', on);
    return () => bus.removeEventListener('learn', on);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement | null;
      if (el?.closest('#web-layers-dock,button,a,summary,[role="slider"],[role="tab"],[role="dialog"],.lab-atlas,.vs-resize')) return;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('.quiz-run')) {
        if (/^[1-9]$/.test(e.key)) {
          const c = document.querySelectorAll<HTMLButtonElement>('.quiz-run .choices .choice')[Number(e.key) - 1];
          if (c && !c.disabled) { e.preventDefault(); e.stopPropagation(); c.click(); return; }
        }
        if (e.key === 'Enter') {
          const n = document.querySelector<HTMLButtonElement>('.quiz-run .btn-row .primary:not(:disabled)');
          if (n) { e.preventDefault(); e.stopPropagation(); n.click(); return; }
        }
      }
      // (Shift is left to the engine: no turn variable here)
      switch (e.key) {
        // arrows are handled by the engine (smooth turning, ZQSD move, A and E zoom)
        case '+': case '=': api.dollyBy(0.88); break;
        case '-': case '_': api.dollyBy(1.14); break;
        case 'Home': e.preventDefault(); engine.backToBody(); break;
        default: break;
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [api, engine]);
  return (
    <>
      <WebRight lang={lang} engine={engine} vs={vs} />
      <LayersDock lang={lang} boot={boot} engine={engine} vs={vs} />
      {panel === 'labs' && <div className="web-atlas"><AnatomyLab lang={lang} boot={boot} engine={engine} onClose={close} onShow3D={(id) => { close(); engine.focusTarget({ kind: 'structure', id }); }} /></div>}
      {panel === 'atlas' && <div className="web-atlas"><AtlasHub lang={lang} boot={boot} engine={engine} onClose={close} onShow3D={(id) => { close(); engine.focusTarget({ kind: 'structure', id }); }} /></div>}
      {panel === 'course' && <CourseTab lang={lang} boot={boot} engine={engine} onClose={close} />}
      {panel === 'ct' && <CtTab onClose={close} />}
      {panel === 'ear' && <EarTab onClose={close} />}
      {panel === 'mrcs' && <MrcsTab boot={boot} engine={engine} onClose={close} />}
      {panel === 'nerves' && <NerveMapTab boot={boot} engine={engine} onClose={close} />}
    </>
  );
}
