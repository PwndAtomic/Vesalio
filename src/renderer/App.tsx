// App shell: title bar with search, tabbed left panel, 3D stage with overlays, info panel, dialogs, persistence and theming.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Bootstrap, LayerId, Settings, SmokeResult, Structure } from '../shared/types';
import type { Progress, ProgressOp } from '../shared/progressModel';
import { defaultSession, type LeftTab, type Session } from '../shared/sessionModel';
import type { QuizData } from '../shared/quizModel';
import { t, type Lang } from './i18n';
import { buildSearchDocs, SearchIndex, type SearchHit } from './search/searchIndex';
import type { Command } from './search/commands';
import { applyTheme } from './theme/theme';
import { speechAvailable } from './speech';
import { useViewer, type ViewerReport } from './viewer/useViewer';
import { ThumbService } from './viewer/thumbs';
import { LeftPanel } from './ui/LeftPanel';
import { ToolsPanel } from './ui/ToolsPanel';
import { LoadingBar, NavBar, Notices, StatsPanel } from './ui/Overlays';
import { PhoneChrome, usePhone } from './ui/PhoneChrome';
import { InfoPanel } from './ui/InfoPanel';
import { TopBar } from './ui/TopBar';
import { SearchBar } from './ui/SearchBar';
import { CommandPalette } from './ui/CommandPalette';
import { Onboarding, SettingsDialog, ShortcutsDialog } from './ui/Dialogs';
import { ResizeHandle } from './ui/ResizeHandle';
import { EmptyState, Icon, Skeleton } from './ui/States';
import { TourOverlay } from './lab/TourOverlay';
import './web2.css';
import { WebExtras, WebRail } from './ui/WebExtras';
import { WebStudio } from './ui/WebStudio';
import { PhoneCube } from './ui/PhoneCube';
import { play, setSoundsEnabled } from './sound';
import { useCursorGlow } from './ui/useCursorGlow';
import { FloatingToolbar } from './ui/FloatingToolbar';
import { DEFAULT_STEP, TEXT_STEPS, readTextStep, stepDown, stepUp, writeTextStep, zoomFor } from './textSize';
import { readDevice, startMemoryGuard, suggestQuality } from './perf';

// Rarely used screens are loaded on demand so the first paint stays fast.
const QuizPanel = lazy(() => import('./quiz/QuizPanel').then((m) => ({ default: m.QuizPanel })));
const Flashcards = lazy(() => import('./lab/Flashcards').then((m) => ({ default: m.Flashcards })));
import About from './ui/AboutGuard';
const AnatomyReference = lazy(() => import('./ui/AnatomyReference'));

type Dialog = null | 'settings' | 'palette' | 'shortcuts' | 'about' | 'reference';

/** The part of the viewer that the nerve/muscle marking uses (the same calls as "Toon in 3D" in the MRCS notes). */
interface MarkApi {
  ensureLayer(id: LayerId): Promise<void>;
  courseShow?: (only: string[], highlight: string[], focus: string[], angle: number | null) => void;
  courseClear?: () => void;
}

export function App() {
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [report, setReport] = useState<ViewerReport | null>(null);
  const [presentation, setPresentation] = useState(false);
  const phone = usePhone();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [panels, setPanels] = useState<Session['panels']>(() => ({ ...defaultSession().panels, infoOpen: false }));
  const [sidebarOpen, setSidebarOpen] = useState(false); // browser version: every bar starts closed
  const [obDone, setObDone] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [mode, setMode] = useState<'explore' | 'quiz' | 'flash'>('explore');
  const [tour, setTour] = useState(false);
  const [textStep, setTextStep] = useState<number>(() => readTextStep());
  const scanRaf = useRef(0);
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const quizRef = useRef<QuizData | null>(null);
  const quizTimer = useRef<number | undefined>(undefined);
  const modeRef = useRef<'explore' | 'quiz' | 'flash'>('explore');
  modeRef.current = mode;
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [systemReduce, setSystemReduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [voicesReady, setVoicesReady] = useState(false);
  const reported = useRef(false);
  const restored = useRef(false);
  const bootRef = useRef<Bootstrap | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  bootRef.current = boot;

  // ---- bootstrap, system preferences, voices
  useEffect(() => {
    window.osteo.bootstrap()
      .then((b) => {
        setBoot(b); setSettings(b.settings); setProgress(b.progress); setPresentation(b.presentationMode);
        quizRef.current = b.quiz; setQuiz(b.quiz);
        if (b.session) setPanels(window.innerWidth > 760 ? b.session.panels : { ...b.session.panels, infoOpen: false });
        const rec = [b.recovered.settings, b.recovered.progress, b.recovered.session, b.recovered.quiz];
        if (rec.includes('defaults')) setToast(t(b.settings.language, 'recoveredDefaults'));
        else if (rec.includes('backup')) setToast(t(b.settings.language, 'recoveredBackup'));
      })
      .catch((e) => { setFatal(String(e)); window.osteo.log('error', 'bootstrap failed: ' + String(e)); });
    const unsub = window.osteo.onPresentationChanged(setPresentation);
    const dm = window.matchMedia('(prefers-color-scheme: dark)'), rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onDm = (e: MediaQueryListEvent) => setSystemDark(e.matches), onRm = (e: MediaQueryListEvent) => setSystemReduce(e.matches);
    dm.addEventListener('change', onDm); rm.addEventListener('change', onRm);
    if (speechAvailable()) {
      const sync = () => setVoicesReady(window.speechSynthesis.getVoices().length > 0);
      sync(); window.speechSynthesis.addEventListener('voiceschanged', sync);
    }
    return () => { unsub(); dm.removeEventListener('change', onDm); rm.removeEventListener('change', onRm); };
  }, []);

  const dark = !settings || settings.theme === 'dark' || (settings.theme === 'system' && systemDark);
  const reduce = !!settings && (settings.reduceMotion === 'on' || (settings.reduceMotion === 'system' && systemReduce));
  const lang: Lang = settings?.language ?? 'nl';

  // ---- theme, accent, animated switching, reduced motion
  const firstTheme = useRef(true);
  useEffect(() => {
    if (!settings || !boot) return;
    const root = document.documentElement;
    if (!firstTheme.current && !reduce) { root.classList.add('theme-anim'); window.setTimeout(() => root.classList.remove('theme-anim'), 500); }
    firstTheme.current = false;
    applyTheme(root, dark ? 'dark' : 'light', settings.accent);
    root.lang = settings.language;
    root.classList.toggle('mica', boot.micaActive && settings.backdrop !== 'none');
    document.title = boot.config.fullName;
  }, [settings, boot, dark, reduce]);
  useEffect(() => { document.documentElement.classList.toggle('reduce-motion', reduce); }, [reduce]);

  // ---- text size of the side panels: applied as a CSS variable and kept on this device
  useEffect(() => {
    document.documentElement.style.setProperty('--ui-zoom', String(zoomFor(textStep)));
    writeTextStep(textStep);
  }, [textStep]);

  // ---- viewer
  const onReport = useCallback((r: ViewerReport) => {
    setReport(r);
    if (reported.current) return;
    reported.current = true;
    window.osteo.log('info', `startup: viewer ready ${Math.round(performance.now())} ms after the page started`);
    window.osteo.log('info', `viewer: webgl=${r.webgl} rendered=${r.rendered} models=[${r.modelsLoaded.join(',')}] fallback=${r.fallbackSkeleton} triangles=${r.triangles} error=${r.error ?? 'none'}`);
    if (bootRef.current?.smokeTest) {
      const ok = r.webgl && r.rendered && r.error === null;
      const result: SmokeResult = { ok, webgl: r.webgl, rendered: r.rendered, modelsLoaded: r.modelsLoaded, fallbackSkeleton: r.fallbackSkeleton, triangles: r.triangles, message: ok ? 'Scene rendered' : (r.error ?? 'Scene did not render any pixels') };
      window.osteo.smokeResult(result);
    }
  }, []);
  const { stageRef, labelRef, engine, state } = useViewer(boot, dark ? 'dark' : 'light', onReport);
  useEffect(() => { engine?.setReducedMotion(reduce); }, [engine, reduce]);
  useEffect(() => { (window as unknown as { __vesalioEngine?: unknown }).__vesalioEngine = engine; }, [engine]); // web-patch8: used by the Extra menu
  // layers that stay switched off for a long time give their graphics memory back (they load again when shown)
  useEffect(() => (engine ? startMemoryGuard(engine) : undefined), [engine]);

  // ---- polish and performance settings
  useCursorGlow(!!settings?.cursorGlow && !reduce);
  useEffect(() => { setSoundsEnabled(!!settings?.sounds); }, [settings?.sounds]);
  useEffect(() => { engine?.setParallax(!!settings?.parallax); }, [engine, settings?.parallax]);
  useEffect(() => {
    if (!engine || !settings) return;
    // The smoke test and low-resource machines use eco: a smaller canvas, 30 fps and no heavy effects.
    const q = bootRef.current?.smokeTest ? 'eco' : settings.quality === 'high' ? 'high' : settings.quality === 'low' ? 'low' : settings.quality === 'eco' ? 'eco' : 'balanced';
    engine.setQuality(q);
  }, [engine, settings?.quality]); // eslint-disable-line react-hooks/exhaustive-deps
  // Low power: on a nearly empty battery the quality is lowered (effects first; the model's shapes are never reduced).
  useEffect(() => {
    if (!engine) return;
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ charging: boolean; level: number }> };
    void nav.getBattery?.().then((b) => { if (!b.charging && b.level < 0.2) { engine.setQuality('eco'); setToast(t(bootRef.current?.settings.language ?? 'nl', 'lowPowerLowered')); } }).catch(() => undefined);
  }, [engine]);

  // restore the saved session once the viewer is ready
  useEffect(() => {
    if (!engine || !report || !report.webgl || restored.current || !bootRef.current?.session) return;
    restored.current = true;
    void engine.applySession(bootRef.current.session);
  }, [engine, report]);

  // save the session every 5 s, when hidden and when closing
  const latest = useRef({ engine, panels });
  latest.current = { engine, panels };
  useEffect(() => {
    const save = () => {
      const { engine: e, panels: p } = latest.current;
      if (!e || modeRef.current !== 'explore' || (!restored.current && bootRef.current?.session)) return;
      window.osteo.saveSession({ version: 1, ...e.exportSession(), panels: p });
    };
    const id = window.setInterval(save, 5000);
    const onHide = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', save);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('beforeunload', save); };
  }, []);

  // ---- quiz persistence: every change is applied to the latest data at once; answers are written after a short pause, results immediately
  const updateQuiz = useCallback((fn: (d: QuizData) => QuizData, immediate: boolean) => {
    const cur = quizRef.current;
    if (!cur) return;
    const next = fn(cur);
    quizRef.current = next;
    setQuiz(next);
    window.clearTimeout(quizTimer.current);
    if (immediate) void window.osteo.saveQuiz(next).catch((e: unknown) => window.osteo.log('error', String(e)));
    else quizTimer.current = window.setTimeout(() => { if (quizRef.current) void window.osteo.saveQuiz(quizRef.current); }, 900);
  }, []);
  useEffect(() => {
    const flush = () => { if (quizRef.current) void window.osteo.saveQuiz(quizRef.current); };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, []);
  const enterQuiz = useCallback(() => { if (!engine) return; setTour(false); engine.setQuizMode(true); setMode('quiz'); setSidebarOpen(true); setDialog(null); }, [engine]);
  const enterFlash = useCallback(() => { if (!engine) return; setTour(false); engine.setQuizMode(true); setMode('flash'); setSidebarOpen(true); setDialog(null); }, [engine]);
  useEffect(() => {
    const flash = () => enterFlash();
    const reference = () => setDialog('reference');
    window.addEventListener('vesalio:structure-flash', flash);
    window.addEventListener('vesalio:reference', reference);
    return () => { window.removeEventListener('vesalio:structure-flash', flash); window.removeEventListener('vesalio:reference', reference); };
  }, [enterFlash]);
  const runScan = useCallback(() => {
    if (!engine || scanRaf.current) return;
    if (reduce) { setToast(t(bootRef.current?.settings.language ?? 'nl', 'reduceMotion')); return; }
    setTour(false); engine.backToBody();
    engine.setTools({ xray: true, clipEnabled: true, clipAxis: 'y', clipFlip: false, clipPosition: 1 });
    setToast(t(bootRef.current?.settings.language ?? 'nl', 'scanRunning'));
    const start = performance.now(), duration = 5200;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration), eased = p * p * (3 - 2 * p);
      engine.setTools({ clipPosition: 1 - 2 * eased });
      if (p < 1) scanRaf.current = requestAnimationFrame(step);
      else { scanRaf.current = 0; engine.setTools({ clipEnabled: false, xray: false, clipPosition: 0 }); }
    };
    scanRaf.current = requestAnimationFrame(step);
  }, [engine, reduce]);
  useEffect(() => () => cancelAnimationFrame(scanRaf.current), []);
  const exitQuiz = useCallback(() => { engine?.setQuizMode(false); setMode('explore'); }, [engine]);

  // ---- progress
  const op = useCallback((o: ProgressOp) => { window.osteo.progressOp(o).then(setProgress).catch((e) => window.osteo.log('error', String(e))); }, []);
  const selectionId = state?.selectionId ?? null;
  useEffect(() => { if (selectionId && mode === 'explore') { play('select'); op({ type: 'addRecent', id: selectionId }); setPanels((p) => (p.infoOpen ? p : { ...p, infoOpen: true })); } }, [selectionId, op, mode]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    window.osteo.setSettings(patch).then(setSettings).catch((e) => window.osteo.log('error', String(e)));
  }, []);

  // First start on a new installation only: the graphics quality is set to what this device reports (cores, memory, graphics card). The choice stays changeable in the settings and is never repeated.
  useEffect(() => {
    if (!engine || !settings || settings.onboardingDone || bootRef.current?.smokeTest) return;
    try {
      if (localStorage.getItem('vesalio.autoQuality') === '1') return;
      localStorage.setItem('vesalio.autoQuality', '1');
    } catch { return; }
    const q = suggestQuality(readDevice());
    if (q === 'high' || settings.quality !== 'high') return;
    update({ quality: q });
    setToast(settings.language === 'nl' ? `Grafische kwaliteit ingesteld op "${q}" voor dit apparaat. Te wijzigen in Instellingen.` : `Graphics quality set to "${q}" for this device. You can change it in Settings.`);
  }, [engine, settings, update]);

  // ---- search and navigation
  const searchIndex = useMemo(() => (boot ? new SearchIndex(buildSearchDocs(boot.layers, boot.landmarks, boot.regions)) : null), [boot]);
  const thumbs = useMemo(() => (engine && boot && report?.webgl ? new ThumbService(engine, boot.modelSignatures) : null), [engine, boot, report]);

  const navigationRequest = useRef(0);
  const goToStructure = useCallback(async (id: string, detail: boolean) => {
    if (!engine || !boot) return;
    const token = ++navigationRequest.current;
    const byId = new Map(boot.layers.flatMap(l=>l.structures).map(s=>[s.id,s]));
    const s=byId.get(id);if(!s)return;
    const ids=new Set<string>();
    const expand=(key:string)=>{if(ids.has(key))return;ids.add(key);for(const member of byId.get(key)?.members??[])expand(member);};expand(id);
    const layers=[...new Set([...ids].flatMap(key=>{const item=byId.get(key);return item?[item.layer]:[];}))];
    await Promise.all(layers.map(l=>engine.ensureLayer(l)));
    if (token !== navigationRequest.current) return;
    if (![...ids].some(key=>engine.hasEntry(key))) { setToast(`${t(lang, 'layerUnavailableTitle')}: ${s.layer}`); return; }
    for(const layer of layers)engine.setLayerVisible(layer,true);
    engine.revealStructures([...ids]);
    if (detail) engine.focusDetail(id); else engine.focusTarget({ kind: 'structure', id });

  }, [engine, boot, lang]);

  // Light up a nerve and the muscles it innervates (or the other way round): the same calls as "Toon in 3D" in the MRCS notes. Without those calls the first structure is selected instead.
  const markStructures = useCallback(async (ids: string[]) => {
    if (!engine || !boot) return;
    const byId = new Map<string, Structure>();
    for (const l of boot.layers) for (const s of l.structures) byId.set(s.id, s);
    const list = [...new Set(ids)].map((id) => byId.get(id)).filter((s): s is Structure => !!s);
    if (list.length === 0) return;
    const api = engine as unknown as MarkApi;
    if (typeof api.courseShow !== 'function') { void goToStructure(list[0].id, false); return; }
    for (const layer of new Set(list.map((s) => s.layer))) {
      engine.setLayerVisible(layer, true);
      await api.ensureLayer(layer);
    }
    const marked = list.map((s) => s.id).filter((id) => engine.hasEntry(id));
    if (marked.length === 0) { setToast(lang === 'nl' ? 'Deze structuren zijn niet beschikbaar in het 3D-model.' : 'These structures are not available in the 3D model.'); return; }
    api.courseShow(marked, marked, marked.slice(0, 1), null);
  }, [engine, boot, goToStructure]);
  const clearMarking = useCallback(() => { (engine as unknown as MarkApi | null)?.courseClear?.(); }, [engine]);

  const pickHit = useCallback((hit: SearchHit, query: string) => {
    if (query.trim()) op({ type: 'addSearch', query });
    void goToStructure(hit.doc.structureId, hit.doc.kind === 'landmark');
  }, [goToStructure, op]);

  const directLinkOpened = useRef(false);
  useEffect(() => {
    if (!engine || !state?.ready || !searchIndex || directLinkOpened.current) return;
    const params = new URLSearchParams(location.search);
    const id = params.get('structure'), q = params.get('q');
    if (!id && !q) {
      directLinkOpened.current = true;
      const start = params.get('start'), system = params.get('system') as LayerId | null;
      if (start === 'quiz' || start === 'flash') {
        setTour(false);
        if (start === 'quiz') enterQuiz(); else enterFlash();
      } else if (system && ['skeleton','muscles','nerves','vessels','organs','joints','ligaments'].includes(system) && state.layers.some(l=>l.id===system && l.load!=='unavailable')) {
        setTour(false);
        engine.showAll();
        engine.setTools({bodyPart:null});
        for (const l of state.layers) engine.setLayerVisible(l.id,l.id===system);
        void engine.ensureLayer(system).then(()=>engine.backToBody()).catch(()=>undefined);
      }
      if (start || system) {
        params.delete('start'); params.delete('system');
        const search=params.toString();
        try { history.replaceState(null,'',location.pathname+(search?'?'+search:'')+location.hash); } catch { /* browser may block history update */ }
      }
      return;
    }
    directLinkOpened.current = true;
    setTour(false);
    const doc = id ? searchIndex.find(id) : undefined;
    const hit = doc ?? (q ? searchIndex.search(q, 1)[0]?.doc : undefined);
    if (hit) void goToStructure(hit.structureId, hit.kind === 'landmark');
    else { setPaletteQuery(q ?? ''); setDialog('palette'); }
  }, [engine, state?.ready, state?.layers, searchIndex, goToStructure, enterQuiz, enterFlash]);

  // ---- toasts
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 5000); return () => window.clearTimeout(id); }, [toast]);

  const shot = useCallback(async (transparent: boolean) => {
    if (!engine) return;
    const path = await window.osteo.saveScreenshot(engine.captureImage(transparent, 2));
    if (path) setToast(`${t(lang, 'saved')}: ${path}`);
  }, [engine, lang]);

  const commands: Command[] = useMemo(() => {
    if (!engine || !state) return [];
    const L = lang;
    return [
      { id: 'body', title: t(L, 'cmdBody'), hint: 'Home', keywords: ['home', 'reset', 'full'], run: () => engine.backToBody() },
      { id: 'labels', title: t(L, 'cmdLabels'), hint: 'L', keywords: ['label'], run: () => engine.setTools({ labels: !state.tools.labels }) },
      { id: 'xray', title: t(L, 'cmdXray'), hint: 'X', keywords: ['xray', 'rontgen', 'transparent'], run: () => engine.setTools({ xray: !state.tools.xray }) },
      { id: 'presentation', title: t(L, 'cmdPresentation'), hint: 'F11', keywords: ['fullscreen'], run: () => void window.osteo.togglePresentation() },
      { id: 'settings', title: t(L, 'cmdSettings'), keywords: ['instellingen', 'options'], run: () => setDialog('settings') },
      { id: 'shortcuts', title: t(L, 'cmdShortcuts'), hint: '?', keywords: ['keys', 'sneltoetsen', 'help'], run: () => setDialog('shortcuts') },
      { id: 'theme', title: t(L, 'cmdTheme'), keywords: ['dark', 'light', 'donker', 'licht'], run: () => update({ theme: dark ? 'light' : 'dark' }) },
      { id: 'language', title: t(L, 'cmdLanguage'), keywords: ['nederlands', 'english', 'taal'], run: () => update({ language: L === 'nl' ? 'en' : 'nl' }) },
      { id: 'shot', title: t(L, 'cmdScreenshot'), keywords: ['png', 'screenshot'], run: () => void shot(false) },
      { id: 'tour', title: t(L, 'labTour'), keywords: ['lab', 'tour', 'rondleiding'], run: () => { if (matchMedia('(pointer:coarse)').matches) void import('./extras/tour3d').then(m=>m.startTour3d(true)); else setTour(true); } },
      { id: 'scan', title: t(L, 'labScan'), keywords: ['lab', 'scan', 'xray'], run: () => runScan() },
      { id: 'reference', title: L === 'nl' ? 'Anatomische begrippenbank' : 'Anatomy reference library', keywords: ['uberon', 'terminology', 'anatomie', 'reference', 'ontology'], run: () => setDialog('reference') },
      { id: 'flash', title: t(L, 'labFlash'), keywords: ['lab', 'flashcards', 'srs'], run: () => enterFlash() },
      { id: 'quiz', title: t(L, 'quizStartBtn'), keywords: ['quiz', 'test', 'oefenen'], run: () => enterQuiz() },
      { id: 'info', title: t(L, 'cmdInfo'), hint: 'I', keywords: ['panel'], run: () => setPanels((p) => ({ ...p, infoOpen: !p.infoOpen })) },
      { id: 'mylist', title: t(L, 'cmdFavorites'), keywords: ['favorites', 'favorieten', 'learned', 'geleerd'], run: () => { setSidebarOpen(true); setPanels((p) => ({ ...p, leftTab: 'mylist' })); } },
      { id: 'p1', title: t(L, 'presetSkeleton'), keywords: ['preset'], run: () => engine.applyPreset('skeleton') },
      { id: 'p2', title: t(L, 'presetMuscles'), keywords: ['preset'], run: () => engine.applyPreset('muscles') },
      { id: 'p3', title: t(L, 'presetNeuro'), keywords: ['preset'], run: () => engine.applyPreset('neurovascular') },
      { id: 'p4', title: t(L, 'presetFull'), keywords: ['preset'], run: () => engine.applyPreset('full') },
    ];
  }, [engine, state, lang, dark, update, shot, enterQuiz, enterFlash, runScan]);

  // ---- keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      // text size of the side panels: Ctrl + (or =), Ctrl -, Ctrl 0
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '0')) {
        e.preventDefault();
        setTextStep((s) => (e.key === '0' ? DEFAULT_STEP : e.key === '-' ? stepDown(s) : stepUp(s)));
        return;
      }
      if (modeRef.current !== 'explore') { if (e.key === 'F1') { e.preventDefault(); setDialog('shortcuts'); } return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setDialog('palette'); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); searchRef.current?.focus(); return; }
      if (e.key === 'F1') { e.preventDefault(); setDialog('shortcuts'); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || dialog) return;
      const k = e.key.toLowerCase();
      if (e.key === '/') { e.preventDefault(); setDialog('palette'); }
      else if (e.key === '?') setDialog('shortcuts');
      else if (k === 'l' && engine && state) engine.setTools({ labels: !state.tools.labels });
      else if (k === 'x' && engine && state) engine.setTools({ xray: !state.tools.xray });
      else if (k === 'f' && selectionId) op({ type: 'toggleFavorite', id: selectionId });
      else if (k === 'm' && selectionId) op({ type: 'setLearned', id: selectionId, learned: !progress?.learned[selectionId] });
      else if (k === 'i') setPanels((p) => ({ ...p, infoOpen: !p.infoOpen }));
      else if (e.key === '[') setSidebarOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, state, selectionId, progress, dialog, op]);

  if (fatal) return <div className="fatal">Startup error: {fatal}</div>;
  if (!boot || !settings || !progress || !searchIndex) return <div className="app"><div className="stage-skeleton" aria-busy="true" /></div>;

  const skeleton = boot.layers.find((l) => l.id === 'skeleton');
  const skeletonMissing = !skeleton || skeleton.status !== 'ready';
  const ui = engine && state;
  const showOnboarding = !settings.onboardingDone && !obDone && !boot.smokeTest;
  const leftTab = panels.leftTab as LeftTab;
  const diag = () => { void navigator.clipboard.writeText(JSON.stringify({ app: boot.config.fullName, version: boot.config.version, windowsBuild: boot.windowsBuild, userAgent: navigator.userAgent, report }, null, 2)).then(() => setToast(t(lang, 'copied'))); };

  return (
    <div className={'app' + (presentation ? ' presentation' : '') + (phone ? ' phone' : '')}>
      <a className="viewer-skip" href="#viewer-stage" onClick={(e) => { e.preventDefault(); (stageRef.current?.querySelector('canvas') ?? stageRef.current)?.focus(); }}>{lang === 'nl' ? 'Naar het 3D-model' : 'Skip to the 3D model'}</a>
      {!presentation && !phone && (
        <TopBar
          lang={lang} shortName={boot.config.shortName} fullName={boot.config.fullName}
          search={<SearchBar ref={searchRef} lang={lang} index={searchIndex} history={progress.searchHistory} onPick={pickHit} onBrowse={(query) => { setPaletteQuery(query); setDialog('palette'); }} />}
          quizActive={mode !== 'explore'} onQuiz={() => (mode === 'quiz' ? exitQuiz() : enterQuiz())}
          onTour={() => { if (matchMedia('(pointer:coarse)').matches) void import('./extras/tour3d').then(m=>m.startTour3d(true)); else setTour(true); }} onScan={runScan} onFlash={enterFlash}
          sidebarOpen={sidebarOpen} infoOpen={panels.infoOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} onToggleInfo={() => setPanels({ ...panels, infoOpen: !panels.infoOpen })}
          onPalette={() => setDialog('palette')} onPresentation={() => void window.osteo.togglePresentation()}
          onSettings={() => setDialog('settings')} onShortcuts={() => setDialog('shortcuts')} onAbout={() => setDialog('about')}
          onLanguage={() => update({ language: lang === 'nl' ? 'en' : 'nl' })}
        />
      )}

      <div className="body">
        {!presentation && !phone && <WebRail toolsOpen={panels.toolsOpen} quizActive={mode !== 'explore'} onTools={() => setPanels({ ...panels, toolsOpen: !panels.toolsOpen })} onSearch={() => setDialog('palette')} onQuiz={() => (mode === 'quiz' ? exitQuiz() : enterQuiz())} onSettings={() => setDialog('settings')} onLanguage={() => update({ language: lang === 'nl' ? 'en' : 'nl' })} onAbout={() => setDialog('about')} lang={lang} tab={leftTab} open={sidebarOpen} infoOpen={panels.infoOpen} onTab={(tb) => { if (sidebarOpen && leftTab === tb) setSidebarOpen(false); else { setSidebarOpen(true); setPanels({ ...panels, leftTab: tb }); } }} onInfo={() => setPanels({ ...panels, infoOpen: !panels.infoOpen })} />}
        {!presentation && !phone && sidebarOpen && (
          <>
            <aside className="sidebar glass" style={{ width: panels.left }}>
              {mode !== 'explore' && engine && quiz ? (
                <Suspense fallback={<Skeleton lines={6} label={t(lang, 'loading')} />}>
                  {mode === 'quiz'
                    ? <QuizPanel lang={lang} boot={boot} engine={engine} quiz={quiz} updateQuiz={updateQuiz} onExit={exitQuiz} onToast={setToast} />
                    : <Flashcards lang={lang} boot={boot} engine={engine} quiz={quiz} updateQuiz={updateQuiz} onExit={exitQuiz} />}
                </Suspense>
              ) : (
                <LeftPanel lang={lang} boot={boot} vs={state} engine={engine} progress={progress} thumbs={thumbs} tab={leftTab}
                  onTab={(tab) => setPanels({ ...panels, leftTab: tab })} onPick={(id) => void goToStructure(id, false)} />
              )}
            </aside>
            <ResizeHandle label={t(lang, 'resizePanel')} width={panels.left} min={240} max={480} side="right" onChange={(w) => setPanels({ ...panels, left: w })} />
          </>
        )}

        <main className="stage">
          <div ref={stageRef} id="viewer-stage" className="viewer" tabIndex={-1} />
          <div ref={labelRef} className="label-host" />
          {!report && <div className="stage-skeleton" aria-busy="true" aria-label={t(lang, 'loading')} />}
          {ui && !presentation && mode === 'explore' && (
            <FloatingToolbar
              lang={lang} labels={state.tools.labels} xray={state.tools.xray} sidebarOpen={sidebarOpen} infoOpen={panels.infoOpen}
              canShrink={textStep > 0} canGrow={textStep < TEXT_STEPS.length - 1}
              onHome={() => engine.backToBody()} onLabels={() => engine.setTools({ labels: !state.tools.labels })} onXray={() => engine.setTools({ xray: !state.tools.xray })} onShot={() => void shot(false)}
              onSmaller={() => setTextStep(stepDown)} onLarger={() => setTextStep(stepUp)}
              onSidebar={() => setSidebarOpen(!sidebarOpen)} onInfo={() => setPanels({ ...panels, infoOpen: !panels.infoOpen })}
            />
          )}
          {ui && !presentation && mode === 'explore' && <NavBar lang={lang} vs={state} engine={engine} />}
          {ui && mode === 'explore' && <Notices lang={lang} vs={state} engine={engine} />}
          {state && mode === 'explore' && <LoadingBar lang={lang} vs={state} />}
          {ui && !presentation && mode === 'explore' && (
            <div className={'tools-wrap' + (panels.toolsOpen ? ' open' : '')}>
              <button className="chip tools-toggle" aria-expanded={panels.toolsOpen} onClick={() => setPanels({ ...panels, toolsOpen: !panels.toolsOpen })}>{t(lang, 'tools')}</button>
              {panels.toolsOpen && <ToolsPanel lang={lang} boot={boot} vs={state} engine={engine} />}
            </div>
          )}
          {report && !report.webgl && (
            <div className="stage-center"><EmptyState tone="danger" icon="chip" title={t(lang, 'gpuTitle')} text={t(lang, 'gpuText')}>
              <div className="btn-row"><button className="chip" onClick={diag}>{t(lang, 'copyDiag')}</button><button className="chip" onClick={() => location.reload()}>{lang === 'nl' ? 'Opnieuw proberen' : 'Try again'}</button></div>
            </EmptyState></div>
          )}
          {report?.webgl && skeletonMissing && (
            <div className="missing-card glass">
              <EmptyState icon="box" title={t(lang, 'missingTitle')} text={`${t(lang, 'missingIntro')} ${t(lang, 'missingSteps')}`}>
                <code>{boot.userModelsDir}\skeleton</code>
                <button className="primary" onClick={() => void window.osteo.openModelsFolder()}>{t(lang, 'openFolder')}</button>
              </EmptyState>
            </div>
          )}
          {ui && !presentation && mode === 'explore' && settings.showFps && <StatsPanel lang={lang} vs={state} />}
          {ui && tour && mode === 'explore' && <TourOverlay lang={lang} boot={boot} engine={engine} reduce={reduce} onClose={() => { setTour(false); engine.backToBody(); }} />}
          {phone && ui && !presentation && (
            <PhoneChrome lang={lang} boot={boot} vs={state} engine={engine} mode={mode} selectionId={selectionId} nameDisplay={settings.nameDisplay}
              layers={<LeftPanel lang={lang} boot={boot} vs={state} engine={engine} progress={progress} thumbs={null} tab={leftTab} onTab={(tab) => setPanels({ ...panels, leftTab: tab })} onPick={(id) => void goToStructure(id, false)} />}
              info={<InfoPanel onPick={(id) => void goToStructure(id, false)} onMark={(ids) => void markStructures(ids)} onClearMark={clearMarking} lang={lang} engine={engine} boot={boot} selectionId={selectionId} nameDisplay={settings.nameDisplay} pronunciation={settings.pronunciation} voicesReady={voicesReady} progress={progress} loading={!ui}
                onToggleFavorite={(id) => op({ type: 'toggleFavorite', id })} onToggleLearned={(id) => op({ type: 'setLearned', id, learned: !progress.learned[id] })} onClose={() => engine.deselect()} />}
              tools={<ToolsPanel lang={lang} boot={boot} vs={state} engine={engine} />}
              modePanel={mode !== 'explore' && quiz ? (
                <Suspense fallback={<Skeleton lines={6} label={t(lang, 'loading')} />}>
                  {mode === 'quiz'
                    ? <QuizPanel lang={lang} boot={boot} engine={engine} quiz={quiz} updateQuiz={updateQuiz} onExit={exitQuiz} onToast={setToast} />
                    : <Flashcards lang={lang} boot={boot} engine={engine} quiz={quiz} updateQuiz={updateQuiz} onExit={exitQuiz} />}
                </Suspense>
              ) : null}
              onSearch={() => setDialog('palette')} onQuiz={() => (mode === 'quiz' ? exitQuiz() : enterQuiz())} onFlash={() => (mode === 'flash' ? exitQuiz() : enterFlash())}
              onSettings={() => setDialog('settings')} onAbout={() => setDialog('about')}
              onLanguage={() => update({ language: lang === 'nl' ? 'en' : 'nl' })} onTour={() => { void import('./extras/tour3d').then(m => m.startTour3d(true)); }}
            />
          )}
          {phone && ui && mode === 'explore' && <PhoneCube lang={lang} engine={engine} />}
          {!phone && ui && !presentation && mode === 'explore' && <WebStudio lang={lang} engine={engine} vs={state} />}
          {!phone && ui && !presentation && <WebExtras lang={lang} boot={boot} engine={engine} vs={state} />}
          {toast && <div className="toast glass" role="status" aria-live="polite">{toast}<button className="icon-btn" onClick={() => setToast(null)} aria-label={t(lang, 'close')}><Icon name="close" size={14} /></button></div>}
        </main>

        {!presentation && !phone && panels.infoOpen && mode === 'explore' && (
          <>
            <ResizeHandle label={t(lang, 'resizePanel')} width={panels.info} min={300} max={720} side="left" onChange={(w) => setPanels({ ...panels, info: w })} />
            <div style={{ width: panels.info }} className="info-wrap">
              <InfoPanel lang={lang} engine={engine} boot={boot} selectionId={selectionId} nameDisplay={settings.nameDisplay} pronunciation={settings.pronunciation} voicesReady={voicesReady}
                progress={progress} loading={!ui} onToggleFavorite={(id) => op({ type: 'toggleFavorite', id })}
                onToggleLearned={(id) => op({ type: 'setLearned', id, learned: !progress.learned[id] })} onClose={() => setPanels({ ...panels, infoOpen: false })}
                onPick={(id) => void goToStructure(id, false)} onMark={(ids) => void markStructures(ids)} onClearMark={clearMarking} />
            </div>
          </>
        )}
      </div>

      {!presentation && !phone && <footer className="footer">{t(lang, 'disclaimer')} · <a href={lang === 'nl' ? './nl/anatomie/' : './learn/'} target="_blank" rel="noopener">{lang === 'nl' ? 'Studiegids' : 'Study guide'}</a></footer>}

      {dialog === 'palette' && ui && <CommandPalette lang={lang} index={searchIndex} commands={commands} history={progress.searchHistory} initialQuery={paletteQuery} onPickHit={pickHit} onClose={() => { setPaletteQuery(''); setDialog(null); }} />}
      {dialog === 'reference' && <Suspense fallback={null}><AnatomyReference lang={lang} boot={boot} onClose={() => setDialog(null)} onPick={(id) => void goToStructure(id, false)} /></Suspense>}
      {dialog === 'settings' && <SettingsDialog lang={lang} settings={settings} dark={dark} update={update} onClose={() => setDialog(null)} onToast={setToast} onProgress={setProgress} />}
      {dialog === 'shortcuts' && <ShortcutsDialog lang={lang} onClose={() => setDialog(null)} />}
      {dialog === 'about' && <Suspense fallback={null}><About lang={lang} boot={boot} onClose={() => setDialog(null)} /></Suspense>}
      {showOnboarding && <Onboarding lang={lang} fullName={boot.config.fullName} settings={settings} dark={dark} update={update} onDone={() => { setObDone(true); update({ onboardingDone: true }); }} />}
    </div>
  );
}
