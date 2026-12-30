// iPhone layout: the 3D view fills the screen; a top bar shows where you are (path, model, search), a tab bar at the bottom (Explore, Study, Layers, Learn, More)
// and bottom sheets hold the panels of the desktop app. Tapping a part selects it, shows its name and a card above the tab bar.
// In a quiz or with flashcards the top bar is gone and the sheet is small, so most of the screen is 3D.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Bootstrap, LayerId, Settings, Structure } from '../../shared/types';
import { BODY_PARTS } from '../../shared/bodyParts';
import { t, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { tissueColor } from '../viewer/tissue';
import { Icon } from './States';
import { AtlasHub } from './AtlasHub';
import { CourseTab } from './CourseTab';
import { CtTab } from './CtTab';
import { MrcsTab } from './MrcsTab';
import { NerveMapTab } from './NerveMapTab';
import '../polish.css';
import { EarTab } from './EarTab';
import '../phone.css';
import '../phone2.css';
import '../phone3.css';
import { MobileShell } from '../mobile/MobileShell';
import { mobileOn } from '../mobile/mobileFlag';
import { openStructureFlash } from '../lab/flashRequest';
import { MobileWorkbench, openMobileMove } from '../mobile/MobileWorkbench';

const QUERY = '(pointer: coarse) and (max-width: 1400px), (any-pointer: coarse) and (max-width: 760px)';
const tabletTouch = ():boolean => /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints>1);
const MODEL_KEY = 'osteo.modelSet';

/** True on a phone or small tablet (touch screen, narrow window). */
export function usePhone(): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(QUERY).matches || tabletTouch());
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = (): void => setMatch(mq.matches || tabletTouch());
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return match;
}

type ModelId = 'z-anatomy' | 'bodyparts3d';
const currentModel = (): ModelId => { try { return localStorage.getItem(MODEL_KEY) === 'bodyparts3d' ? 'bodyparts3d' : 'z-anatomy'; } catch { return 'z-anatomy'; } };

const MODELS: { id: ModelId; name: string; nl: string; en: string }[] = [
  { id: 'z-anatomy', name: 'Z-Anatomy', nl: 'Uitgebreid, met Latijnse namen, banden en spieraanhechtingen.', en: 'Detailed, with Latin names, ligaments and muscle attachments.' },
  { id: 'bodyparts3d', name: 'BodyParts3D', nl: 'Los model met veel vaten en kleine delen. Namen zijn Latijn waar mogelijk.', en: 'Separate model with many vessels and small parts. Names are Latin where possible.' },
];

type SheetId = 'layers' | 'more' | 'info' | 'quiz' | 'learn' | 'study' | 'atlas' | 'course' | 'ct' | 'ear' | 'mrcs' | 'nerves';
type StudyView = 'ventral' | 'dorsal' | 'lateral-left' | 'lateral-right' | 'cranial' | 'caudal';

const VIEWS: { id: StudyView; nl: string; en: string; arrow: string }[] = [
  { id: 'ventral', nl: 'Ventraal', en: 'Ventral', arrow: '◉' }, { id: 'dorsal', nl: 'Dorsaal', en: 'Dorsal', arrow: '◎' },
  { id: 'lateral-right', nl: 'Lateraal rechts', en: 'Right lateral', arrow: '◐' }, { id: 'lateral-left', nl: 'Lateraal links', en: 'Left lateral', arrow: '◑' },
  { id: 'cranial', nl: 'Craniaal', en: 'Cranial', arrow: '⤒' }, { id: 'caudal', nl: 'Caudaal', en: 'Caudal', arrow: '⤓' },
];

/** What is at the four edges of the screen for each view (viewer's left, right, top, bottom). */
const EDGES: Record<StudyView, { top: string; bottom: string; left: string; right: string }> = {
  ventral: { top: 'Craniaal', bottom: 'Caudaal', left: 'Dexter', right: 'Sinister' },
  dorsal: { top: 'Craniaal', bottom: 'Caudaal', left: 'Sinister', right: 'Dexter' },
  'lateral-left': { top: 'Craniaal', bottom: 'Caudaal', left: 'Ventraal', right: 'Dorsaal' },
  'lateral-right': { top: 'Craniaal', bottom: 'Caudaal', left: 'Dorsaal', right: 'Ventraal' },
  cranial: { top: '', bottom: '', left: '', right: '' },
  caudal: { top: '', bottom: '', left: '', right: '' },
};

const SYSTEMS: { id: LayerId; nl: string; en: string; color: number }[] = [
  { id: 'skeleton', nl: 'Skelet', en: 'Skeleton', color: 0xc8ba9d }, { id: 'joints', nl: 'Gewrichten', en: 'Joints', color: 0x9dbac6 },
  { id: 'ligaments', nl: 'Banden', en: 'Ligaments', color: 0xaba08a }, { id: 'muscles', nl: 'Spieren', en: 'Muscles', color: 0xb05b5c },
  { id: 'vessels', nl: 'Vaten', en: 'Vessels', color: 0xc53644 }, { id: 'nerves', nl: 'Zenuwen', en: 'Nerves', color: 0xc98508 },
  { id: 'organs', nl: 'Organen', en: 'Organs', color: 0xc97a70 },
];
const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');

interface SheetProps { title: string; full: boolean; compact?: boolean; quiz?: boolean; onFull: (v: boolean) => void; onClose: (() => void) | null; children: ReactNode }

function Sheet({ title, full, compact, quiz, onFull, onClose, children }: SheetProps) {
  const start = useRef<number | null>(null);
  return (
    <section className={'sheet' + (full ? ' full' : '') + (compact && !full ? ' compact' : '') + (quiz ? ' quiz' : '')} aria-label={title}>
      <header
        className="sheet-head"
        onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerCancel={() => { start.current = null; }}
        onPointerUp={(e) => {
          if (start.current === null) return;
          const dy = e.clientY - start.current;
          start.current = null;
          if (dy < -40) onFull(true);
          else if (dy > 60) { if (full) onFull(false); else onClose?.(); }
          else if (Math.abs(dy) < 6) onFull(!full);
        }}
      >
        <button type="button" className="sheet-expand" aria-label={full?"Collapse panel / Paneel verkleinen":"Expand panel / Paneel vergroten"} aria-expanded={full} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onFull(!full);}}>{full?'−':'+'}</button>
        <span className="grabber" />
        <h2>{title}</h2>
        {onClose && <button className="sheet-close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose} aria-label="Sluiten"><Icon name="close" size={16} /></button>}
      </header>
      <div className="sheet-body">{children}</div>
    </section>
  );
}

interface Props {
  lang: Lang; boot: Bootstrap; vs: ViewerState; engine: ViewerEngine; mode: 'explore' | 'quiz' | 'flash';
  selectionId: string | null; nameDisplay: Settings['nameDisplay'];
  layers: ReactNode; info: ReactNode; tools: ReactNode; modePanel: ReactNode;
  onSearch: () => void; onQuiz: () => void; onFlash: () => void; onSettings: () => void; onAbout: () => void; onLanguage: () => void; onTour: () => void;
}

function PhoneChromeLegacy(p: Props) {
  const { lang, engine, mode, selectionId } = p;
  const nl = lang === 'nl';
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [full, setFull] = useState(false);
  const [view, setView] = useState<StudyView>('ventral');
  const [part, setPart] = useState<string | null>(null);
  const [modelOpen, setModelOpen] = useState(false);
  const [switching, setSwitching] = useState<ModelId | null>(null);
  const model = currentModel();
  const crumbsRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const byId = useMemo(() => new Map<string, Structure>(p.boot.layers.flatMap((l) => l.structures.map((s): [string, Structure] => [s.id, s]))), [p.boot]);
  const total = useMemo(() => p.boot.layers.reduce((n, l) => n + l.structures.length, 0), [p.boot]);
  const sel = selectionId ? byId.get(selectionId) : undefined;
  const regionName = (s: Structure): string => {
    const r = p.boot.regions.find((x) => x.id === s.region);
    return r ? (nl && r.dutch !== r.latin ? r.dutch : r.latin) : s.category;
  };
  const dotOf = (s: Structure): string => { const c = tissueColor(s.layer, s) ?? SYSTEMS.find((x) => x.id === s.layer)?.color ?? 0xc97a70; return hex(c); };

  useEffect(() => { if (mode !== 'explore') { setSheet('quiz'); setFull(false); } else setSheet((s) => (s === 'quiz' ? null : s)); }, [mode]);
  useEffect(() => {
    setSheet((s) => (s === 'layers' || s === 'more' || s === 'learn' ? null : s));
    if (!selectionId) setSheet((s) => (s === 'info' ? null : s));
  }, [selectionId]);
  useEffect(() => {
    if (sheet === 'study') { engine.setStudyMode(true); engine.studyView(view); } else engine.setStudyMode(false);
    // the view is applied when the study sheet opens; the buttons call studyView themselves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, engine]);
  useEffect(() => { const el = crumbsRef.current; if (el) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }); }, [p.vs.crumbs]);

  // keep the model in the free part of the screen: between the top bar (not there in a quiz) and whatever sits at the bottom (sheet, card or tab bar)
  useEffect(() => {
    const id = window.setTimeout(() => {
      const low = document.querySelector('.sheet, .peek, .crs-sheet') as HTMLElement | null;
      const tab = document.querySelector('.tabbar') as HTMLElement | null;
      const bar = document.querySelector('.ptop') as HTMLElement | null;
      const bottom = low ? window.innerHeight - low.getBoundingClientRect().top : tab ? tab.getBoundingClientRect().height : 60;
      engine.setViewInsets(bar ? bar.getBoundingClientRect().bottom : 8, Math.min(bottom, window.innerHeight * 0.62));
    }, 420);
    return () => window.clearTimeout(id);
  }, [sheet, full, sel, mode, engine, p.vs.isolated]);

  // first start: the whole body from the front, filling the free part of the screen (once, when the skeleton has loaded and nothing is selected)
  useEffect(() => {
    if (started.current || sel) return;
    const sk = p.vs.layers.find((l) => l.id === 'skeleton');
    if (!sk || sk.load !== 'loaded') return;
    const id = window.setTimeout(() => {
      if (started.current) return;
      started.current = true;
      (engine as unknown as { phoneStart?: () => void }).phoneStart?.();
    }, 750);
    return () => window.clearTimeout(id);
  }, [p.vs.layers, sel, engine]);

  const open = (id: SheetId): void => { setFull(false); setSheet((s) => (s === id ? null : id)); };
  const title = (s: Structure): string => (p.nameDisplay === 'dutch' && s.dutch !== s.latin ? s.dutch : s.latin);
  const pickPart = (id: string | null): void => { setPart(id); engine.setTools({ bodyPart: id }); window.setTimeout(() => engine.studyView(view), 60); };
  const pickView = (v: StudyView): void => { setView(v); engine.studyView(v); };
  const leaveStudy = (): void => { engine.setTools({ bodyPart: null }); setPart(null); setSheet(null); };
  const switchModel = (next: ModelId): void => {
    if (next === model) { setModelOpen(false); return; }
    setModelOpen(false);
    setSwitching(next);
    window.setTimeout(() => { try { localStorage.setItem(MODEL_KEY, next); } catch { /* storage not available */ } window.location.reload(); }, 320);
  };

  const tabs: { id: string; label: string; icon: string; active: boolean; run: () => void }[] = [
    { id: 'explore', label: nl ? 'Verken' : 'Explore', icon: 'box', active: sheet === null && mode === 'explore', run: () => { setSheet(null); if (p.vs.isolated) engine.showAll(); if (p.vs.focus.kind !== 'body') engine.backToBody(); } },
    { id: 'study', label: nl ? 'Studie' : 'Study', icon: 'presentation', active: sheet === 'study', run: () => { if (sheet === 'study') leaveStudy(); else open('study'); } },
    { id: 'atlas', label: 'Atlas', icon: 'book', active: sheet === 'atlas', run: () => open('atlas') },
    { id: 'layers', label: nl ? 'Lagen' : 'Layers', icon: 'layers', active: sheet === 'layers', run: () => open('layers') },
    { id: 'learn', label: nl ? 'Leren' : 'Learn', icon: 'check', active: mode !== 'explore' || sheet === 'learn' || sheet === 'course' || sheet === 'ct' || sheet === 'ear' || sheet === 'mrcs' || sheet === 'nerves', run: () => { if (mode !== 'explore') (mode === 'quiz' ? p.onQuiz() : p.onFlash()); else open('learn'); } },
    { id: 'more', label: nl ? 'Meer' : 'More', icon: 'gear', active: sheet === 'more', run: () => open('more') },
  ];
  const edges = EDGES[view];
  const systems = SYSTEMS.filter((s) => p.vs.layers.some((l) => l.id === s.id));
  const visible = (id: LayerId): boolean => p.vs.layers.find((l) => l.id === id)?.visible ?? false;
  const modelShort = model === 'bodyparts3d' ? 'BP3D' : 'Z-Ana';

  return (
    <>
      {mode === 'explore' && (
        <header className="ptop">
          <button className="ptop-btn" disabled={!p.vs.canBack} onClick={() => engine.goBack()} aria-label={t(lang, 'back')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg>
          </button>
          <nav className="ptop-crumbs" ref={crumbsRef} aria-label="breadcrumbs">
            {p.vs.crumbs.map((c, i) => (
              <span className="ptop-crumb-wrap" key={c.label + i}>
                {i > 0 && <span className="ptop-sep">›</span>}
                <button className={'ptop-crumb' + (i === p.vs.crumbs.length - 1 ? ' current' : '')} onClick={() => engine.focusTarget(c.target)}>{c.label}</button>
              </span>
            ))}
          </nav>
          <button className="ptop-model" onClick={() => setModelOpen(true)} aria-label={nl ? 'Model kiezen' : 'Choose model'}>
            <i className={'ptop-dot ' + model} />
            <span>{modelShort}</span>
          </button>
          <MobileWorkbench lang={lang} boot={p.boot} vs={p.vs} engine={engine} selectionId={selectionId} tools={p.tools} onOpen={()=>{setSheet(null);setFull(false);}} onQuiz={p.onQuiz} onFlash={p.onFlash} onLearn={()=>{setFull(false);setSheet('learn');}} />
          <button className="ptop-btn" onClick={p.onSearch} aria-label={nl ? 'Zoeken' : 'Search'}><Icon name="search" size={19} /></button>
        </header>
      )}

      {modelOpen && (
        <>
          <div className="msheet-backdrop" onClick={() => setModelOpen(false)} />
          <section className="msheet" role="dialog" aria-label={nl ? 'Model kiezen' : 'Choose model'}>
            <span className="grabber" />
            <h2>{nl ? 'Anatomisch model' : 'Anatomical model'}</h2>
            <div className="mcards">
              {MODELS.map((m) => (
                <button key={m.id} className={'mcard' + (m.id === model ? ' on' : '')} onClick={() => switchModel(m.id)}>
                  <i className={'ptop-dot big ' + m.id} />
                  <span className="mcard-text">
                    <strong>{m.name}</strong>
                    <span>{nl ? m.nl : m.en}</span>
                    {m.id === model && <em>{total} {nl ? 'structuren geladen' : 'structures loaded'}</em>}
                  </span>
                  <span className="mcard-check">{m.id === model ? '✓' : ''}</span>
                </button>
              ))}
            </div>
            <p className="muted small">{nl ? 'Je voortgang hoort bij het model waarin je hem maakte.' : 'Your progress belongs to the model it was made in.'}</p>
          </section>
        </>
      )}
      {switching && (
        <div className="model-fade" role="status" aria-live="polite">
          <div className="model-fade-card"><span className="spinner" /><strong>{MODELS.find((m) => m.id === switching)?.name}</strong><span className="muted small">{nl ? 'Model wordt geladen…' : 'Loading model…'}</span></div>
        </div>
      )}

      {sheet === 'study' && (
        <div className="orient" aria-hidden="true">
          {edges.top && <span className="o-top">{edges.top} ↑</span>}
          {edges.bottom && <span className="o-bottom">↓ {edges.bottom}</span>}
          {edges.left && <span className="o-left">← {edges.left}</span>}
          {edges.right && <span className="o-right">{edges.right} →</span>}
        </div>
      )}

      {sel && sheet === null && mode === 'explore' && (
        <div className="peek" role="button" tabIndex={0} onClick={() => { setSheet('info'); setFull(false); }} onKeyDown={(e) => { if (e.key === 'Enter') setSheet('info'); }}>
          <div className="peek-main">
            <i className="peek-dot" style={{ background: dotOf(sel) }} />
            <div className="peek-text">
              <strong lang="la">{title(sel)}</strong>
              <span>{sel.dutch !== sel.latin && p.nameDisplay === 'both' ? sel.dutch + ' · ' : ''}{regionName(sel)}</span>
            </div>
            <button className="sheet-close" onClick={(e) => { e.stopPropagation(); engine.deselect(); if (p.vs.isolated) engine.showAll(); engine.backToBody(); }} aria-label="Sluiten"><Icon name="close" size={16} /></button>
          </div>
          <div className="peek-actions" onClick={(e) => e.stopPropagation()}>
            <button className="pact" onClick={openMobileMove}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/></svg><span>{nl ? 'Verplaats' : 'Move'}</span></button>
            <button className="pact" onClick={() => engine.openApart(sel.id)}><Icon name="box" size={18} /><span>{nl ? 'Apart' : 'Alone'}</span></button>
            <button className="pact" onClick={() => engine.focusTarget({ kind: 'region', id: sel.region })}><Icon name="layers" size={18} /><span>{nl ? 'Groep' : 'Group'}</span></button>
            {p.vs.isolated && <button className="pact" onClick={() => engine.showAll()}><Icon name="sidebar" size={18} /><span>{nl ? 'Alles' : 'All'}</span></button>}
            <button className="pact" onClick={() => openStructureFlash(sel.id)}><Icon name="check" size={18} /><span>{nl?'Kaarten':'Cards'}</span></button>
            <button className="pact" onClick={() => { setSheet('info'); setFull(false); }}><Icon name="info" size={18} /><span>Info</span></button>
          </div>
        </div>
      )}

      {sheet === 'info' && sel && <Sheet title={title(sel)} full={full} onFull={setFull} onClose={() => setSheet(null)}>{p.info}</Sheet>}
      {sheet === 'layers' && <Sheet title={nl ? 'Lagen en lijst' : 'Layers and list'} full={full} onFull={setFull} onClose={() => setSheet(null)}>{p.layers}</Sheet>}
      {sheet === 'quiz' && mode !== 'explore' && <Sheet title={mode === 'quiz' ? 'Quiz' : 'Flashcards'} full={full} compact quiz onFull={setFull} onClose={null}>{p.modePanel}</Sheet>}
      {sheet === 'learn' && (
        <Sheet title={nl ? 'Leren' : 'Learn'} full={full} compact onFull={setFull} onClose={() => setSheet(null)}>
          <div className="more-list learn-grid">
            <button onClick={() => { setSheet(null); p.onQuiz(); }}>{nl ? 'Quiz starten' : 'Start a quiz'}</button>
            <button onClick={() => { setSheet(null); p.onFlash(); }}>Flashcards</button>
            <button onClick={() => setSheet('course')}>{nl ? 'Cursus (labs)' : 'Course (labs)'}</button>
            <button onClick={() => setSheet('ct')}>{nl ? 'CT-doorsneden' : 'CT slices'}</button>
            <button onClick={() => setSheet('ear')}>{nl ? 'Oor (3D)' : 'Ear (3D)'}</button>
            <button onClick={() => setSheet('mrcs')}>{nl ? 'MRCS-notities' : 'MRCS notes'}</button>
            <button onClick={() => setSheet('nerves')}>{nl ? 'Zenuwkaarten' : 'Nerve maps'}</button>
            <button onClick={() => { setSheet(null); window.dispatchEvent(new Event('vesalio:reference')); }}>{nl?'Anatomische begrippenbank':'Anatomy reference library'}</button>
          </div>
        </Sheet>
      )}
      {sheet === 'study' && (
        <Sheet title={nl ? 'Studie' : 'Study'} full={full} compact onFull={setFull} onClose={leaveStudy}>
          <div className="study">
            <div className="study-label">{nl ? 'Lichaamsdeel' : 'Body part'}</div>
            <div className="hscroll">
              <button className={'chip' + (part === null ? ' on' : '')} onClick={() => pickPart(null)}>{nl ? 'Alles' : 'All'}</button>
              {BODY_PARTS.map((b) => <button key={b.id} className={'chip' + (part === b.id ? ' on' : '')} onClick={() => pickPart(b.id)}>{nl ? b.dutch : b.english}</button>)}
            </div>

            <div className="study-label">{nl ? 'Systemen' : 'Systems'}</div>
            <div className="hscroll">
              {systems.map((s) => (
                <button key={s.id} className={'chip sys' + (visible(s.id) ? ' on' : '')} onClick={() => engine.setLayerVisible(s.id, !visible(s.id))}>
                  <i style={{ background: hex(s.color) }} />{nl ? s.nl : s.en}
                </button>
              ))}
            </div>

            <div className="study-label">{nl ? 'Richting' : 'Direction'}</div>
            <div className="dir-grid">
              {VIEWS.map((v) => (
                <button key={v.id} className={'dir' + (view === v.id ? ' on' : '')} onClick={() => pickView(v.id)}>
                  <b>{v.arrow}</b><span>{nl ? v.nl : v.en}</span>
                </button>
              ))}
            </div>

            {sel ? (
              <div className="study-card">
                <div className="study-card-head"><i className="peek-dot" style={{ background: dotOf(sel) }} /><strong lang="la">{title(sel)}</strong></div>
                {sel.dutch !== sel.latin && <span>{sel.dutch}</span>}
                <span className="muted small">{regionName(sel)}</span>
                <p className="small">{sel.description[lang].slice(0, 220)}{sel.description[lang].length > 220 ? '…' : ''}</p>
                <div className="peek-actions">
                  <button className="pact" onClick={() => engine.studyView(view)}><Icon name="box" size={18} /><span>{nl ? 'Overzicht' : 'Overview'}</span></button>
                  <button className="pact" onClick={() => { setSheet('info'); setFull(false); }}><Icon name="info" size={18} /><span>Info</span></button>
                </div>
              </div>
            ) : (
              <p className="muted small study-hint">{nl ? 'Tik op een deel om de naam te zien. Knijp om te zoomen, sleep met een vinger om te verschuiven. Draaien staat uit.' : 'Tap a part to see its name. Pinch to zoom, drag with one finger to move. Rotating is off.'}</p>
            )}
            <button className="study-test" onClick={() => { leaveStudy(); p.onQuiz(); }}><Icon name="check" size={18} />{nl ? 'Test mezelf met een quiz' : 'Test myself with a quiz'}</button>
          </div>
        </Sheet>
      )}
      {sheet === 'more' && (
        <Sheet title={nl ? 'Meer' : 'More'} full={full} onFull={setFull} onClose={() => setSheet(null)}>
          <div className="more-list">
            {document.querySelector('base[data-vesalio-app]') && <button onClick={()=>{window.location.href=new URL(nl?'nl/':'./',document.baseURI).href;}}>{nl?'Startpagina':'Homepage'}</button>}
            <button onClick={() => { setSheet(null); setModelOpen(true); }}>{nl ? 'Model wisselen' : 'Switch model'}<em>{model === 'bodyparts3d' ? 'BodyParts3D' : 'Z-Anatomy'}</em></button>
            <button onClick={() => { setSheet(null); p.onSettings(); }}>{nl ? 'Instellingen' : 'Settings'}</button>
            <button onClick={() => { void (engine as unknown as { exportSelectionStl(): Promise<string> }).exportSelectionStl().then((m) => window.alert(m)); }}>{nl ? '3D-print: selectie als STL' : '3D print: selection as STL'}</button>
            <button onClick={() => { setSheet(null); p.onTour(); }}>{nl ? 'Rondleiding' : 'Tour'}</button>
            <button onClick={p.onLanguage}>{nl ? 'Taal: Nederlands → English' : 'Language: English → Nederlands'}</button>
            <button onClick={() => { setSheet(null); p.onAbout(); }}>{nl ? 'Over en bronnen' : 'About and sources'}</button>
          </div>
          <details className="mobile-tool-options">
            <summary>{nl ? '3D-instellingen' : '3D settings'}</summary>
            {p.tools}
          </details>
        </Sheet>
      )}

      {sheet === 'atlas' && <AtlasHub lang={lang} boot={p.boot} engine={engine} onClose={() => setSheet(null)} onShow3D={(id) => { setSheet(null); engine.focusTarget({ kind: 'structure', id }); }} />}
      {sheet === 'course' && <CourseTab lang={lang} boot={p.boot} engine={engine} onClose={() => setSheet(null)} />}
      {sheet === 'ct' && <CtTab onClose={() => setSheet(null)} />}
      {sheet === 'ear' && <EarTab onClose={() => setSheet(null)} />}
      {sheet === 'mrcs' && <MrcsTab boot={p.boot} engine={engine} onClose={() => setSheet(null)} />}
      {sheet === 'nerves' && <NerveMapTab boot={p.boot} engine={engine} onClose={() => setSheet(null)} />}
      <nav className="tabbar" aria-label={nl ? 'Hoofdmenu' : 'Main menu'}>
        {tabs.map((tb) => (
          <button key={tb.id} className={'tab' + (tb.active ? ' active' : '')} aria-current={tb.active ? 'page' : undefined} onClick={tb.run}>
            <Icon name={tb.icon} size={24} />
            <span>{tb.label}</span>
          </button>
        ))}
      </nav>
      <span className="sr-only">{t(lang, 'loading')}</span>
    </>
  );
}

/** The new phone layer (mobile/, default, opt out with ?m2=0) or the existing one. */
export function PhoneChrome(p: Props) {
  return mobileOn() ? <MobileShell {...p} /> : <PhoneChromeLegacy {...p} />;
}
