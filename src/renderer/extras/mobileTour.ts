import { readTourState, visibleElement } from './noticeQueue';
import './mobileTour.css';

const SEEN = 'osteo.tour3d';
const PROGRESS = 'osteo.mobile-tour.step';
const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => nl() ? a : b;
const count = (name: string): void => { void import('../profile').then(m => m.track(name)).catch(() => undefined); };
type Step = { title: [string,string]; instruction: [string,string]; hint: [string,string]; };
const steps: Step[] = [
  { title: ['Draai het lichaam','Rotate the body'], instruction: ['Sleep over het model met één vinger en bekijk het van een andere kant.','Drag over the model with one finger to see it from another side.'], hint: ['Laat de achtergrond vrij om te draaien.','Leave the background free for navigation.'] },
  { title: ['Zoom in en uit','Zoom in and out'], instruction: ['Zet twee vingers op het 3D-model en beweeg ze uit elkaar. Knijp samen om uit te zoomen.','Put two fingers on the model and spread them apart. Pinch together to zoom out.'], hint: ['Je kunt ook met twee vingers verschuiven.','You can also pan with two fingers.'] },
  { title: ['Kies een structuur','Pick a structure'], instruction: ['Tik op een bot, spier of ander zichtbaar onderdeel. De naam verschijnt bij je selectie.','Tap a visible bone, muscle or other part. Its name appears with the selection.'], hint: ['Dubbeltik om het onderdeel van dichtbij te bekijken.','Double-tap to view the part up close.'] },
  { title: ['Bekijk de informatie','Explore the details'], instruction: ['Open de geselecteerde naam of tik op + en Meer bij de selectie om de naam, anatomische gegevens en studiekaarten te bekijken.','Tap the selected name or expand its actions to see its name, anatomy and study cards.'], hint: ['Sluit het paneel met × als je klaar bent.','Close the panel with × when finished.'] },
  { title: ['Bekijk een onderdeel apart','View a part alone'], instruction: ['Open Gereedschap via het schuifjespictogram en kies Isoleer selectie.','Open 3D tools via the sliders icon and choose Isolate selection.'], hint: ['Kies Alles tonen of Hele lichaam om het lichaam terug te zien.','Choose Show all or Whole body to see the body again.'] },
  { title: ['Verplaats een onderdeel','Move a part'], instruction: ['Open Gereedschap → Verplaatsen, kies Los onderdeel en tik op Start slepen in 3D. Sleep een zichtbaar onderdeel met één vinger.','Open Tools → Move, choose Any structure and tap Start dragging in 3D. Drag a visible part with one finger.'], hint: ['Tik op Klaar om te stoppen. Herstel de positie via Verplaatsen.','Tap Done to stop. Restore positions from Move.'] },
  { title: ['Wissel anatomische lagen','Change anatomical layers'], instruction: ['Open Lagen in de navigatiebalk. Zet een laag aan of uit om dieper in het lichaam te kijken.','Open Layers in the navigation bar. Toggle a layer to explore deeper anatomy.'], hint: ['Sluit Lagen om weer vrij te bewegen.','Close Layers to move freely again.'] },
  { title: ['Zoek en studeer','Search and study'], instruction: ['Gebruik het vergrootglas bovenaan om een structuur te zoeken, of open Studeren voor quizzen en flashcards.','Use the search icon above to find a structure, or open Study for quizzes and flashcards.'], hint: ['Je kunt deze rondleiding opnieuw openen via Meer of Instellingen.','Replay this tour from More or Settings.'] },
];

let cleanup: (() => void) | null = null;
export function beginMobileTour(force: boolean): void {
  if (cleanup) return;
  let index = 0;
  if (!force) try { const saved = Number(localStorage.getItem(PROGRESS)); if (Number.isInteger(saved) && saved >= 0 && saved < steps.length) index = saved; } catch { /* private browsing */ }
  let completed = false, minimized = false, expandCompact = false;
  let previousState = readTourState();
  let activeFrame = 0;
  const abort = new AbortController();
  const signal = abort.signal;
  const card = document.createElement('section');
  card.className = 'vs-mobile-tour';
  card.setAttribute('role','region');
  card.setAttribute('aria-label', T('Interactieve rondleiding','Interactive tour'));
  const header = document.createElement('header');
  const progress = document.createElement('span');
  progress.className = 'vs-mt-progress';
  const minimize = document.createElement('button');
  minimize.type = 'button';
  const close = document.createElement('button');
  close.type = 'button'; close.className = 'vs-mt-icon'; close.textContent = '×';
  close.setAttribute('aria-label',T('Rondleiding overslaan','Skip tour'));
  const body = document.createElement('div'); body.className = 'vs-mt-body';
  const title = document.createElement('h2');
  const instruction = document.createElement('p');
  const hint = document.createElement('p'); hint.className = 'vs-mt-hint';
  const status = document.createElement('div'); status.className = 'vs-mt-status'; status.setAttribute('role','status');
  const meter = document.createElement('progress'); meter.max = steps.length; meter.setAttribute('aria-label',T('Voortgang rondleiding','Tour progress'));
  const actions = document.createElement('footer');
  const back = document.createElement('button'); back.type = 'button'; back.textContent = T('Vorige','Back');
  const next = document.createElement('button'); next.type = 'button'; next.className = 'vs-mt-next';
  const compactNext = document.createElement('button'); compactNext.type = 'button'; compactNext.className = 'vs-mt-mini-next'; compactNext.textContent = '→'; compactNext.setAttribute('aria-label',T('Volgende stap','Next step'));
  header.append(progress,minimize,compactNext,close);
  body.append(title,instruction,hint,status);
  actions.append(back,next);
  card.append(header,meter,body,actions);
  document.body.append(card);

  const updateLayout = (): void => {
    activeFrame = 0;
    if (!card.isConnected) return;
    const modal = visibleElement('.modal-backdrop,.ex18-back,.fb-back,.rt-host,.rt-pop,.msheet,.m2-sheet-full,.m2-search,.command-palette,.tour-overlay,[role="dialog"][aria-modal="true"]');
    card.hidden = !!modal;
    if (modal) return;
    const vp = window.visualViewport;
    const height = vp?.height ?? innerHeight;
    const offset = vp?.offsetTop ?? 0;
    const top = visibleElement('.app.phone .ptop,.m2-top');
    const nav = visibleElement('.app.phone .tabbar,.m2-tabs');
    const panel = visibleElement('.vs-mw,.app.phone .sheet,.m2-sheet,.app.phone .peek,.m2-peek,.vs-mw-moving');
    const topEdge = Math.max(offset + 8, (top?.getBoundingClientRect().bottom ?? offset + 8) + 6);
    const navEdge = Math.min(offset + height - 8, (nav?.getBoundingClientRect().top ?? offset + height - 8) - 6);
    const rect = panel?.getBoundingClientRect();
    const sidePanel = !!rect && rect.width < innerWidth * .66 && innerWidth > 680 && rect.height > height * .48;
    const panelEdge = rect && !sidePanel && rect.top > topEdge + 30 ? Math.min(navEdge,rect.top - 6) : navEdge;
    const dockTop = !!panel && !sidePanel;
    const room = Math.max(52, panelEdge - topEdge);
    const autoCompact = room < 230 || height < 460 || (dockTop && (!!rect && rect.top < topEdge + 160));
    card.dataset.compact = String(autoCompact && !expandCompact);
    minimize.textContent = minimized || card.dataset.compact === 'true' ? '+' : '−';
    minimize.setAttribute('aria-expanded',String(!minimized && card.dataset.compact !== 'true'));
    card.dataset.side = String(sidePanel);
    card.style.setProperty('--mt-max', Math.min(290, Math.max(expandCompact ? 210 : 52, room - (dockTop ? 0 : 80))) + 'px');
    card.style.top = dockTop ? topEdge + 'px' : 'auto';
    card.style.bottom = dockTop ? 'auto' : Math.max(8, innerHeight - navEdge) + 'px';
  };
  const scheduleLayout = (): void => { if (!activeFrame) activeFrame = requestAnimationFrame(updateLayout); };
  const observer = new MutationObserver(scheduleLayout);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter:['class','hidden','aria-expanded'] });
  const resize = new ResizeObserver(scheduleLayout);
  resize.observe(document.documentElement);
  window.addEventListener('resize',scheduleLayout,{signal});
  window.visualViewport?.addEventListener('resize',scheduleLayout,{signal});
  window.visualViewport?.addEventListener('scroll',scheduleLayout,{signal});

  function finish(done: boolean): void {
    cleanup?.(); cleanup = null;
    try { localStorage.setItem(SEEN,'1'); localStorage.removeItem(PROGRESS); localStorage.removeItem('osteo.tour3d.step'); } catch { /* storage unavailable */ }
    count(done ? 'tour3d_done' : 'tour3d_skip');
  }
  const resetGesture = (): void => { pointers.clear(); pinched = false; pinchStart = 0; pinchDelta = 0; };
  function render(): void {
    const s = steps[index]!;
    completed = false;
    previousState = readTourState();
    resetGesture();
    progress.textContent = (index + 1) + '/' + steps.length + ' · ' + T(...s.title);
    title.textContent = T(...s.title); instruction.textContent = T(...s.instruction); hint.textContent = T(...s.hint);
    meter.value = index + 1;
    status.textContent = '';
    card.dataset.done = 'false';
    back.disabled = index === 0;
    next.textContent = index === steps.length-1 ? T('Klaar','Done') : T('Volgende','Next');
    compactNext.setAttribute('aria-label',next.textContent);
    try { localStorage.setItem(PROGRESS,String(index)); } catch { /* storage unavailable */ }
    count('tour3d_s' + (index+1));
    scheduleLayout();
  }
  function done(): void {
    if (completed) return;
    completed = true;
    card.dataset.done = 'true';
    status.textContent = T('✓ Gelukt! Ga verder wanneer je wilt.','✓ Done! Continue whenever you are ready.');
  }
  function advance(): void { if (index >= steps.length-1) finish(true); else { index++; minimized = false; expandCompact = false; setMinimized(); render(); } }
  function setMinimized(): void {
    card.dataset.minimized = String(minimized);
    minimize.textContent = minimized ? '+' : '−';
    minimize.setAttribute('aria-label',minimized ? T('Toon instructies','Show instructions') : T('Verklein instructies','Minimize instructions'));
    minimize.setAttribute('aria-expanded',String(!minimized));
  }
  back.addEventListener('click',()=> { if (index > 0) { index--; render(); } },{signal});
  next.addEventListener('click',advance,{signal});
  compactNext.addEventListener('click',advance,{signal});
  minimize.addEventListener('click',()=> { if (card.dataset.compact === 'true') {expandCompact=true; minimized=false;} else {minimized=!minimized; expandCompact=false;} setMinimized(); scheduleLayout(); },{signal});
  close.addEventListener('click',()=>finish(false),{signal});
  const pointers = new Map<number,{x:number;y:number;sx:number;sy:number;drift:number}>();
  let pinched = false, pinchStart = 0, pinchDelta = 0;
  const canvas = (target: EventTarget | null): boolean => target instanceof Element && !!target.closest('.viewer canvas');
  const span = (): number => { const [a,b] = [...pointers.values()]; return a && b ? Math.hypot(a.x-b.x,a.y-b.y) : 0; };
  window.addEventListener('pointerdown',e=>{
    if (!canvas(e.target) || e.pointerType === 'mouse') return;
    if (!pointers.size) resetGesture();
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,drift:0});
    if (pointers.size === 2) { pinched = true; pinchStart = span(); }
  },{capture:true,signal});
  window.addEventListener('pointermove',e=>{
    const p = pointers.get(e.pointerId); if (!p) return;
    p.x=e.clientX; p.y=e.clientY; p.drift=Math.max(p.drift,Math.hypot(p.x-p.sx,p.y-p.sy));
    if (pointers.size === 2) pinchDelta = Math.max(pinchDelta,Math.abs(span()-pinchStart));
  },{capture:true,signal});
  window.addEventListener('pointerup',e=>{
    const p = pointers.get(e.pointerId); if (!p) return;
    if (index === 0 && !pinched && p.drift >= 22) done();
    if (index === 1 && pinched && pinchDelta >= 30) done();
    if (index === 2 && !pinched && p.drift < 12) window.setTimeout(()=>{if (!signal.aborted && index===2 && readTourState()?.selectionId) done();},120);
    pointers.delete(e.pointerId); if (!pointers.size) resetGesture();
  },{capture:true,signal});
  window.addEventListener('pointercancel',resetGesture,{signal,capture:true});
  window.addEventListener('blur',resetGesture,{signal});
  window.addEventListener('vesalio:viewer-state',()=>{
    const s = readTourState(), prev = previousState; previousState = s;
    if (!s || !prev) return;
    if (index===2 && s.selectionId && s.selectionId !== prev.selectionId) done();
    if (index===4 && s.isolated && !prev.isolated) done();
    if (index===6 && s.layers.some(l=>prev.layers.find(p=>p.id===l.id)?.visible!==l.visible)) done();
  },{signal});
  window.addEventListener('vesalio:part-moved',()=>{if(index===5)done();},{signal});
  window.addEventListener('click',e=>{
    if (!(e.target instanceof Element) || card.contains(e.target)) return;
    const target = e.target.closest('button,[role="button"],.peek,.m2-peek');
    if (!target) return;
    const text = ((target.getAttribute('aria-label')||'')+' '+(target.textContent||'')).trim().toLowerCase();
    if (index===3 && (text.includes('info') || target.matches('.peek,.m2-peek,.m2-selection'))) {
      window.setTimeout(()=>{if(!signal.aborted && index===3 && visibleElement('.sheet .info-panel,.m2-sheet .info-panel,.info-wrap,.sheet .info-body,.m2-sheet .info-body'))done();},160);
    }
    if (index===7 && /zoek|search|stude|study|leren|learn|flashcard|quiz/.test(text)) done();
  },{capture:true,signal});
  window.addEventListener('keydown',e=>{ if(e.key==='Escape' && card.contains(document.activeElement)) { e.stopPropagation(); finish(false); } },{capture:true,signal});
  cleanup = () => { abort.abort(); observer.disconnect(); resize.disconnect(); if(activeFrame)cancelAnimationFrame(activeFrame); card.remove(); };
  count('tour3d_start');
  setMinimized(); render();
}
