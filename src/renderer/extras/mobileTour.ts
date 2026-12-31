import { readTourState, visibleElement } from './noticeQueue';
import './mobileTour.css';

const SEEN = 'osteo.tour3d';
const PROGRESS = 'osteo.mobile-tour.step.v2';
const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => nl() ? a : b;
const count = (name: string): void => { void import('../profile').then(m => m.track(name)).catch(() => undefined); };
type Step = { title: [string,string]; instruction: [string,string] };
const steps: Step[] = [
  { title: ['Draai het model','Rotate the model'], instruction: ['Sleep met één vinger over het lichaam.','Drag across the body with one finger.'] },
  { title: ['Zoom in','Zoom in'], instruction: ['Zet twee vingers op het model en spreid ze.','Place two fingers on the model and spread them apart.'] },
  { title: ['Kies een structuur','Pick a structure'], instruction: ['Tik op een bot. Tik op de naam voor meer informatie.','Tap a bone. Tap its name for more information.'] },
  { title: ['Toon een andere laag','Change a layer'], instruction: ['Tik op Lagen en gebruik een oogknop.','Tap Layers and use an eye button.'] },
  { title:['Zoek een structuur','Find a structure'],instruction:['Open Zoeken en kies een ander onderdeel, bijvoorbeeld de clavicula.','Open Search and pick another structure, such as the clavicle.'] },
  { title:['Open de informatie','Open information'],instruction:['Tik op de naam van je selectie om de anatomische details te bekijken.','Tap the selected name to open anatomical details.'] },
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
  const status = document.createElement('div'); status.className = 'vs-mt-status'; status.setAttribute('role','status');
  const meter = document.createElement('progress'); meter.max = steps.length; meter.setAttribute('aria-label',T('Voortgang rondleiding','Tour progress'));
  const actions = document.createElement('footer');
  const back = document.createElement('button'); back.type = 'button'; back.textContent = T('Vorige','Back');
  const next = document.createElement('button'); next.type = 'button'; next.className = 'vs-mt-next';
  const compactNext = document.createElement('button'); compactNext.type = 'button'; compactNext.className = 'vs-mt-mini-next'; compactNext.textContent = '→'; compactNext.setAttribute('aria-label',T('Volgende stap','Next step'));
  header.append(progress,minimize,compactNext,close);
  body.append(title,instruction,status);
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
    const autoCompact = room < 148 || height < 420;
    card.dataset.compact = String(autoCompact && !expandCompact);
    minimize.textContent = minimized || card.dataset.compact === 'true' ? '+' : '−';
    minimize.setAttribute('aria-expanded',String(!minimized && card.dataset.compact !== 'true'));
    card.dataset.side = String(sidePanel);
    card.style.setProperty('--mt-max', Math.min(290, Math.max(expandCompact ? 210 : 52, room)) + 'px');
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
    progress.textContent = (index + 1) + '/' + steps.length;
    title.textContent = T(...s.title); instruction.textContent = T(...s.instruction);
    meter.value = index + 1;
    status.textContent = '';
    card.dataset.done = 'false';
    document.documentElement.classList.toggle('vs-tour-layers',index===3);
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
    status.setAttribute('aria-live','polite');
    next.textContent=index===steps.length-1?T('Klaar','Done'):T('Verder','Continue');
    card.dataset.done = 'true';
    status.textContent = T('Gelukt!','Done!');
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
    if ((index===2||index===4) && s.selectionId && s.selectionId !== prev.selectionId) done();
    if (index===3 && s.layers.some(l=>prev.layers.find(p=>p.id===l.id)?.visible!==l.visible)) done();
  },{signal});
  window.addEventListener('click',ev=>{
    if(index===5 && ev.target instanceof Element && ev.target.closest('.m2-selection'))done();
  },{signal,capture:true});
  window.addEventListener('keydown',e=>{ if(e.key==='Escape' && card.contains(document.activeElement)) { e.stopPropagation(); finish(false); } },{capture:true,signal});
  cleanup = () => { document.documentElement.classList.remove('vs-tour-layers','vs-tour-active'); abort.abort(); observer.disconnect(); resize.disconnect(); if(activeFrame)cancelAnimationFrame(activeFrame); card.remove(); };
  document.documentElement.classList.add('vs-tour-active');
  count('tour3d_start');
  setMinimized(); render();
}
