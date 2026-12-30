// The new phone layer: the 3D view fills the screen, a slim top bar, a bottom navigation (Explore, Layers, Study, More), draggable bottom sheets,
// a selection card with quick actions, a quick menu on long press and a double tap that focuses on the selected structure.
// It takes the same props as PhoneChrome (ui/PhoneChrome.tsx), so it can replace it; it is only shown when the switch ?m2=1 is on (see mobileFlag.ts).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Bootstrap, Settings, Structure } from '../../shared/types';
import { BODY_PARTS } from '../../shared/bodyParts';
import { t, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { tissueColor } from '../viewer/tissue';
import { Icon } from '../ui/States';
import { BottomSheet } from './BottomSheet';
import { attachGestures } from './gestures';
import { buzz, hapticsOn, setHaptics } from './haptics';
import { setMobile } from './mobileFlag';
import './mobile.css';
import { openStructureFlash } from '../lab/flashRequest';
import { MobileWorkbench, openMobileMove } from './MobileWorkbench';

export interface ShellProps {
  lang: Lang; boot: Bootstrap; vs: ViewerState; engine: ViewerEngine; mode: 'explore' | 'quiz' | 'flash';
  selectionId: string | null; nameDisplay: Settings['nameDisplay'];
  layers: ReactNode; info: ReactNode; tools: ReactNode; modePanel: ReactNode;
  onSearch: () => void; onQuiz: () => void; onFlash: () => void; onSettings: () => void; onAbout: () => void; onLanguage: () => void; onTour: () => void;
}

type SheetId = 'layers' | 'study' | 'more' | 'info' | 'quiz';
type StudyView = 'ventral' | 'dorsal' | 'lateral-left' | 'lateral-right' | 'cranial' | 'caudal';
const VIEWS: { id: StudyView; nl: string; en: string }[] = [
  { id: 'ventral', nl: 'Ventraal', en: 'Ventral' }, { id: 'dorsal', nl: 'Dorsaal', en: 'Dorsal' },
  { id: 'lateral-right', nl: 'Lateraal rechts', en: 'Right lateral' }, { id: 'lateral-left', nl: 'Lateraal links', en: 'Left lateral' },
  { id: 'cranial', nl: 'Craniaal', en: 'Cranial' }, { id: 'caudal', nl: 'Caudaal', en: 'Caudal' },
];
const MODEL_KEY = 'osteo.modelSet';
const currentModel = (): 'z-anatomy' | 'bodyparts3d' => { try { return localStorage.getItem(MODEL_KEY) === 'bodyparts3d' ? 'bodyparts3d' : 'z-anatomy'; } catch { return 'z-anatomy'; } };
const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');

export function MobileShell(p: ShellProps) {
  const { lang, engine, mode, selectionId } = p;
  const nl = lang === 'nl';
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [snap, setSnap] = useState(1);
  const [sheetH, setSheetH] = useState(0);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [part, setPart] = useState<string | null>(null);
  const [view, setView] = useState<StudyView>('ventral');
  const [, bump] = useState(0);
  const started = useRef(false);
  const selRef = useRef<string | null>(selectionId);
  selRef.current = selectionId;
  const crumbsRef = useRef<HTMLDivElement>(null);
  const byId = useMemo(() => new Map<string, Structure>(p.boot.layers.flatMap((l) => l.structures.map((s): [string, Structure] => [s.id, s]))), [p.boot]);
  const sel = selectionId ? byId.get(selectionId) : undefined;
  const eng = engine as unknown as { focusDetail?: (id: string) => void; hideStructure?: (id: string) => void; phoneStart?: () => void };
  const title = (s: Structure): string => (p.nameDisplay === 'dutch' && s.dutch !== s.latin ? s.dutch : s.latin);
  const dot = (s: Structure): string => hex(tissueColor(s.layer, s) ?? 0xc97a70);
  const regionName = (s: Structure): string => { const r = p.boot.regions.find((x) => x.id === s.region); return r ? (nl && r.dutch !== r.latin ? r.dutch : r.latin) : s.category; };

  useEffect(() => { document.documentElement.classList.add('m2'); return () => document.documentElement.classList.remove('m2'); }, []);
  useEffect(() => { if (mode !== 'explore') { setSheet('quiz'); setSnap(0); } else setSheet((s) => (s === 'quiz' ? null : s)); }, [mode]);
  useEffect(() => {
    setMenu(null);
    setSheet((s) => (s === 'layers' || s === 'more' ? null : !selectionId && s === 'info' ? null : s));
  }, [selectionId]);
  useEffect(() => {
    if (sheet === 'study') { engine.setStudyMode(true); engine.studyView(view); } else engine.setStudyMode(false);
    // the buttons call studyView themselves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, engine]);
  useEffect(() => { const el = crumbsRef.current; if (el) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }); }, [p.vs.crumbs]);

  // keep the model in the free part of the screen
  useEffect(() => {
    const id = window.setTimeout(() => {
      const bar = document.querySelector('.m2-top') as HTMLElement | null;
      const tabs = document.querySelector('.m2-tabs') as HTMLElement | null;
      const low = document.querySelector('.m2-sheet, .m2-peek') as HTMLElement | null;
      const bottom = low ? window.innerHeight - low.getBoundingClientRect().top : tabs ? tabs.getBoundingClientRect().height : 60;
      engine.setViewInsets(bar ? bar.getBoundingClientRect().bottom : 8, Math.min(bottom, window.innerHeight * 0.62));
    }, 350);
    return () => window.clearTimeout(id);
  }, [sheet, sheetH, sel, mode, engine, p.vs.isolated]);

  // the whole body from the front, once the skeleton has loaded
  useEffect(() => {
    if (started.current || sel) return;
    const sk = p.vs.layers.find((l) => l.id === 'skeleton');
    if (!sk || sk.load !== 'loaded') return;
    const id = window.setTimeout(() => { if (!started.current) { started.current = true; eng.phoneStart?.(); } }, 750);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.vs.layers, sel, engine]);

  // double tap and long press on the 3D view
  useEffect(() => {
    let off: (() => void) | null = null;
    const find = window.setInterval(() => {
      const el = (document.querySelector('.viewer canvas') || document.querySelector('.viewer')) as HTMLElement | null;
      if (!el) return;
      window.clearInterval(find);
      off = attachGestures(el, {
        onDouble: () => { const id = selRef.current; if (id) eng.focusDetail?.(id); },
        onLong: (x, y) => { if (selRef.current) { buzz('select'); setMenu({ x, y }); } },
      });
    }, 400);
    return () => { window.clearInterval(find); off?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  const open = (id: SheetId): void => { buzz('tap'); setSnap(1); setSheet((s) => (s === id ? null : id)); };
  const leaveStudy = (): void => { engine.setTools({ bodyPart: null }); setPart(null); setSheet(null); };
  const pickPart = (id: string | null): void => { setPart(id); engine.setTools({ bodyPart: id }); window.setTimeout(() => engine.studyView(view), 60); };
  const pickView = (v: StudyView): void => { setView(v); engine.studyView(v); };
  const switchModel = (): void => { try { localStorage.setItem(MODEL_KEY, currentModel() === 'bodyparts3d' ? 'z-anatomy' : 'bodyparts3d'); } catch { /* storage not available */ } window.location.reload(); };
  const hide = (s: Structure): void => { eng.hideStructure?.(s.id); engine.deselect(); };

  const tabs: { id: string; label: string; icon: string; active: boolean; run: () => void }[] = [
    { id: 'explore', label: nl ? 'Verken' : 'Explore', icon: 'box', active: sheet === null && mode === 'explore', run: () => { buzz('tap'); setSheet(null); if (p.vs.isolated) engine.showAll(); if (p.vs.focus.kind !== 'body') engine.backToBody(); } },
    { id: 'layers', label: nl ? 'Lagen' : 'Layers', icon: 'layers', active: sheet === 'layers', run: () => open('layers') },
    { id: 'study', label: nl ? 'Studeren' : 'Study', icon: 'presentation', active: sheet === 'study' || mode !== 'explore', run: () => { if (mode !== 'explore') (mode === 'quiz' ? p.onQuiz() : p.onFlash()); else if (sheet === 'study') leaveStudy(); else open('study'); } },
    { id: 'more', label: nl ? 'Meer' : 'More', icon: 'gear', active: sheet === 'more', run: () => open('more') },
  ];

  return (
    <>
      {mode === 'explore' && (
        <header className="m2-top">
          <button className="m2-btn" disabled={!p.vs.canBack} onClick={() => engine.goBack()} aria-label={t(lang, 'back')}>‹</button>
          <nav className="m2-crumbs" ref={crumbsRef} aria-label="breadcrumbs">
            {p.vs.crumbs.map((c, i) => (
              <button key={c.label + i} className={'m2-crumb' + (i === p.vs.crumbs.length - 1 ? ' current' : '')} onClick={() => engine.focusTarget(c.target)}>{i > 0 ? '› ' : ''}{c.label}</button>
            ))}
          </nav>
          <MobileWorkbench lang={lang} boot={p.boot} vs={p.vs} engine={engine} selectionId={selectionId} tools={p.tools} onOpen={()=>{setSheet(null);setMenu(null);}} onQuiz={p.onQuiz} onFlash={p.onFlash} onLearn={()=>{setSnap(1);setSheet('study');}} />
          <button className="m2-btn" onClick={p.onSearch} aria-label={nl ? 'Zoeken' : 'Search'}><Icon name="search" size={20} /></button>
        </header>
      )}

      {sel && sheet === null && mode === 'explore' && (
        <div className="m2-peek" role="group" aria-label={title(sel)}>
          <div className="m2-peek-main" onClick={() => { setSheet('info'); setSnap(1); }}>
            <i className="m2-dot" style={{ background: dot(sel) }} />
            <div className="m2-peek-text"><strong lang="la">{title(sel)}</strong><span>{sel.dutch !== sel.latin && p.nameDisplay === 'both' ? sel.dutch + ' · ' : ''}{regionName(sel)}</span></div>
            <button className="m2-x" onClick={(e) => { e.stopPropagation(); engine.deselect(); }} aria-label="Sluiten">×</button>
          </div>
          <div className="m2-actions">
            <button onClick={openMobileMove}>{nl ? 'Verplaats' : 'Move'}</button>
            <button onClick={() => engine.openApart(sel.id)}>{nl ? 'Isoleer' : 'Isolate'}</button>
            <button onClick={() => engine.focusTarget({ kind: 'region', id: sel.region })}>{nl ? 'Regio' : 'Region'}</button>
            <button onClick={() => openStructureFlash(sel.id)}>{nl?'Kaarten':'Cards'}</button>
            <button onClick={() => hide(sel)}>{nl ? 'Verberg' : 'Hide'}</button>
            {p.vs.isolated ? <button onClick={() => engine.showAll()}>{nl ? 'Alles' : 'All'}</button> : <button onClick={() => { setSheet('info'); setSnap(1); }}>Info</button>}
          </div>
        </div>
      )}

      {menu && sel && (
        <>
          <div className="m2-scrim" onPointerDown={() => setMenu(null)} />
          <div className="m2-menu" style={{ left: Math.min(Math.max(8, menu.x - 80), window.innerWidth - 168), top: Math.min(Math.max(70, menu.y - 150), window.innerHeight - 260) }} role="menu">
            <strong lang="la">{title(sel)}</strong>
            <button role="menuitem" onClick={() => { setMenu(null); openMobileMove(); }}>{nl ? "Verplaats" : "Move"}</button>
            <button role="menuitem" onClick={() => { setMenu(null); engine.openApart(sel.id); }}>{nl ? 'Isoleer' : 'Isolate'}</button>
            <button role="menuitem" onClick={() => { setMenu(null); hide(sel); }}>{nl ? 'Verberg' : 'Hide'}</button>
            <button role="menuitem" onClick={() => { setMenu(null); eng.focusDetail?.(sel.id); }}>{nl ? 'Focus' : 'Focus'}</button>
            <button role="menuitem" onClick={() => { setMenu(null); setSheet('info'); setSnap(1); }}>Info</button>
          </div>
        </>
      )}

      {sheet === 'info' && sel && <BottomSheet title={title(sel)} snap={snap} onSnap={setSnap} onHeight={setSheetH} onClose={() => setSheet(null)}>{p.info}</BottomSheet>}
      {sheet === 'layers' && <BottomSheet title={nl ? 'Lagen en lijst' : 'Layers and list'} snap={snap} onSnap={setSnap} onHeight={setSheetH} onClose={() => setSheet(null)}>{p.layers}</BottomSheet>}
      {sheet === 'quiz' && mode !== 'explore' && <BottomSheet title={mode === 'quiz' ? 'Quiz' : 'Flashcards'} snap={snap} onSnap={setSnap} onHeight={setSheetH} onClose={() => (mode === 'quiz' ? p.onQuiz() : p.onFlash())}>{p.modePanel}</BottomSheet>}
      {sheet === 'study' && (
        <BottomSheet title={nl ? 'Studeren' : 'Study'} snap={snap} onSnap={setSnap} onHeight={setSheetH} onClose={leaveStudy}>
          <div className="m2-pad">
            <div className="m2-label">{nl ? 'Lichaamsdeel' : 'Body part'}</div>
            <div className="m2-chips">
              <button className={part === null ? 'on' : ''} onClick={() => pickPart(null)}>{nl ? 'Alles' : 'All'}</button>
              {BODY_PARTS.map((b) => <button key={b.id} className={part === b.id ? 'on' : ''} onClick={() => pickPart(b.id)}>{nl ? b.dutch : b.english}</button>)}
            </div>
            <div className="m2-label">{nl ? 'Richting' : 'Direction'}</div>
            <div className="m2-grid">{VIEWS.map((v) => <button key={v.id} className={view === v.id ? 'on' : ''} onClick={() => pickView(v.id)}>{nl ? v.nl : v.en}</button>)}</div>
            <div className="m2-label">{nl ? 'Testen' : 'Test yourself'}</div>
            <div className="m2-grid">
              <button onClick={() => { leaveStudy(); p.onQuiz(); }}>{nl ? 'Quiz starten' : 'Start a quiz'}</button>
              <button onClick={() => { leaveStudy(); p.onFlash(); }}>Flashcards</button>
            </div>
          </div>
        </BottomSheet>
      )}
      {sheet === 'more' && (
        <BottomSheet title={nl ? 'Meer' : 'More'} snap={snap} onSnap={setSnap} onHeight={setSheetH} onClose={() => setSheet(null)}>
          <div className="m2-list">
            {document.querySelector('base[data-vesalio-app]') && <button onClick={()=>{window.location.href=new URL(nl?'nl/':'./',document.baseURI).href;}}>{nl?'Startpagina':'Homepage'}</button>}
            <button onClick={() => { setSheet(null); p.onSettings(); }}>{nl ? 'Instellingen' : 'Settings'}</button>
            <button onClick={() => { setSheet(null); p.onTour(); }}>{nl ? 'Rondleiding' : 'Tour'}</button>
            <button onClick={switchModel}>{nl ? 'Model wisselen' : 'Switch model'}<em>{currentModel() === 'bodyparts3d' ? 'BodyParts3D' : 'Z-Anatomy'}</em></button>
            <button onClick={p.onLanguage}>{nl ? 'Taal: Nederlands → English' : 'Language: English → Nederlands'}</button>
            <button onClick={() => { setHaptics(!hapticsOn()); bump((n) => n + 1); buzz('tap'); }}>{nl ? 'Trillen bij aanraking' : 'Haptic feedback'}<em>{hapticsOn() ? (nl ? 'aan' : 'on') : (nl ? 'uit' : 'off')}</em></button>
            <button onClick={() => { setSheet(null); p.onAbout(); }}>{nl ? 'Over en bronnen' : 'About and sources'}</button>
            <button onClick={() => setMobile(false)}>{nl ? 'Oude telefoonweergave gebruiken' : 'Use the old phone layout'}</button>
          </div>
          {p.tools}
        </BottomSheet>
      )}

      <nav className="m2-tabs" aria-label={nl ? 'Hoofdmenu' : 'Main menu'}>
        {tabs.map((tb) => (
          <button key={tb.id} className={tb.active ? 'active' : ''} aria-current={tb.active ? 'page' : undefined} onClick={tb.run}>
            <Icon name={tb.icon} size={24} /><span>{tb.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
