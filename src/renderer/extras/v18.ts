// Version 1.8.0 for the computer, the website and the phone apps: a list of what is new, an overview of the keyboard shortcuts when the app opens on a computer,
// sharing a viewpoint, your own notes on structures, and pins on the 3D model. Started by profile.ts (startProfile), so it never touches the files that other parts of the build change.
// Notes and pins stay on this device (localStorage) and are never sent anywhere. It reaches the viewer through window.__vesalioEngine, like the Extra menu does.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three';
import { encodeSession } from './shareCodec';
import { CHANGELOG } from './changelog';
import { track } from '../profile';
import './v18.css';

declare const __OSTEO_APP__: string | undefined;

const VERSION = typeof __OSTEO_APP__ === 'string' ? __OSTEO_APP__ : '1.8.0';
const K_SEEN = 'osteo.seen.version';
const K_KEYS_HIDE = 'osteo.keys.hide';
const K_NOTES = 'osteo.notes';
const K_PINS = 'osteo.pins';
const SITE = 'https://pwndatomic.github.io/Vesalio-Old/';

const eng = (): any => (window as any).__vesalioEngine ?? null;
const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (isNl() ? a : b);
const readJson = <V,>(k: string, fallback: V): V => { try { const raw = localStorage.getItem(k); return raw ? (JSON.parse(raw) as V) : fallback; } catch { return fallback; } };
const writeJson = (k: string, v: unknown): boolean => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function toast(msg: string): void {
  document.querySelector('.ex18-toast')?.remove();
  const t = el('div', 'ex18-toast', msg);
  t.setAttribute('role', 'status');
  document.body.appendChild(t);
  window.setTimeout(() => t.remove(), 2800);
}

/** A window with a title and a close button; Esc and a click next to it close it. Returns the close function. */
function modal(title: string, build: (body: HTMLElement, foot: HTMLElement, close: () => void) => void, wide = false, onClose?: () => void): () => void {
  const back = el('div', 'ex18-back');
  const box = el('div', 'ex18-box glass' + (wide ? ' wide' : ''));
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
  const head = el('div', 'ex18-head');
  head.appendChild(el('h2', '', title));
  const x = el('button', 'ex18-x', '\u00d7'); x.type = 'button'; x.setAttribute('aria-label', T('Sluiten', 'Close'));
  head.appendChild(x);
  const body = el('div', 'ex18-body'); const foot = el('div', 'ex18-foot');
  box.append(head, body, foot);
  back.appendChild(box);
  const prevFocus = document.activeElement as HTMLElement | null;
  let closed = false;
  const close = (): void => { if (closed) return; closed = true; window.removeEventListener('keydown', onKey, true); back.remove(); try { prevFocus?.focus(); } catch { /* ignore */ } onClose?.(); };
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  window.addEventListener('keydown', onKey, true);
  x.addEventListener('click', close);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  build(body, foot, close);
  if (!foot.childNodes.length) foot.remove();
  document.body.appendChild(back);
  x.focus();
  return close;
}

// ---------------------------------------------------------------- what is new
function showWhatsNew(onDone?: () => void): void {
  track('whatsnew');
  modal(T('Wat is nieuw', 'What\u2019s new'), (body, foot, close) => {
    for (const r of CHANGELOG) {
      const h = el('h3', '', 'Vesalio ' + r.v); h.appendChild(el('small', '', r.date)); body.appendChild(h);
      const ul = el('ul'); for (const line of isNl() ? r.nl : r.en) ul.appendChild(el('li', '', line)); body.appendChild(ul);
    }
    foot.appendChild(el('span', '', T('Je draait versie ', 'You are running version ') + VERSION));
    const ok = el('button', 'ex18-btn primary', T('Begrepen', 'Got it')); ok.type = 'button'; ok.addEventListener('click', close); foot.appendChild(ok);
  }, false, onDone);
}

// ---------------------------------------------------------------- keyboard overview
const KEYS: [string, string, string][] = [
  ['Ctrl K', 'Opdrachten zoeken', 'Command palette'],
  ['Ctrl F', 'Zoeken', 'Search'],
  ['? / F1', 'Hulp met sneltoetsen', 'Help with shortcuts'],
  ['L', 'Labels aan of uit', 'Labels on or off'],
  ['X', 'R\u00f6ntgenweergave', 'X-ray view'],
  ['F', 'Favoriet (gekozen structuur)', 'Favourite (selected structure)'],
  ['M', 'Markeren als geleerd', 'Mark as learned'],
  ['I', 'Infopaneel', 'Info panel'],
  ['[', 'Linkerpaneel', 'Left panel'],
  ['F11', 'Beeldvullend (presentatiestand)', 'Full screen (presentation)'],
  ['Ctrl Shift L', 'Study+', 'Study+'],
  ['Ctrl Shift E', 'Extra-menu', 'Extra menu'],
  ['Esc', 'Venster of schone weergave sluiten', 'Close a window or the clean view'],
  ['Alt W', 'Wat is nieuw', 'What\u2019s new'],
  ['Alt K', 'Dit overzicht', 'This overview'],
  ['Alt N', 'Mijn notities', 'My notes'],
  ['Alt P', 'Pins plaatsen', 'Place pins'],
  ['Alt V', 'Link naar dit gezichtspunt kopi\u00ebren', 'Copy a link to this viewpoint'],
];

function showKeys(atOpen: boolean): void {
  track('keys_open');
  modal(T('Sneltoetsen en bediening', 'Keyboard shortcuts and controls'), (body, foot, close) => {
    const grid = el('div', 'ex18-keys');
    for (const [k, nlText, enText] of KEYS) { grid.appendChild(el('kbd', '', k)); grid.appendChild(el('span', '', T(nlText, enText))); }
    body.appendChild(grid);
    body.appendChild(el('p', '', T('Muis: slepen draait het model, scrollen zoomt, klikken kiest een structuur.', 'Mouse: dragging turns the model, scrolling zooms, clicking selects a structure.')));
    if (atOpen) {
      const lab = el('label'); const cb = el('input'); cb.type = 'checkbox'; lab.append(cb, document.createTextNode(' ' + T('Niet meer tonen bij het openen', 'Do not show when opening')));
      cb.addEventListener('change', () => { try { if (cb.checked) localStorage.setItem(K_KEYS_HIDE, '1'); else localStorage.removeItem(K_KEYS_HIDE); } catch { /* ignore */ } });
      foot.appendChild(lab);
    } else foot.appendChild(el('span', '', ''));
    const ok = el('button', 'ex18-btn primary', T('Sluiten', 'Close')); ok.type = 'button'; ok.addEventListener('click', close); foot.appendChild(ok);
  });
}

// ---------------------------------------------------------------- share a viewpoint
async function shareViewpoint(): Promise<void> {
  const e = eng();
  if (!e?.exportSession) { toast(T('Delen kan pas als het 3D-venster klaar is.', 'Sharing works once the 3D view is ready.')); return; }
  try {
    const token = await encodeSession(e.exportSession());
    const base = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : SITE;
    const link = base + '#' + token;
    track('share_view');
    const touch = !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch && (navigator as any).share) { try { await (navigator as any).share({ title: 'Vesalio', url: link }); return; } catch { /* cancelled: copy */ } }
    try { await navigator.clipboard.writeText(link); toast(T('Link naar dit gezichtspunt gekopieerd.', 'Link to this viewpoint copied.')); }
    catch { window.prompt(T('Kopieer deze link', 'Copy this link'), link); }
  } catch { toast(T('Delen is nu niet gelukt.', 'Sharing did not work now.')); }
}

// ---------------------------------------------------------------- notes
interface Note { t: string; at: number }
const readNotes = (): Record<string, Note> => readJson<Record<string, Note>>(K_NOTES, {});
function saveNote(name: string, text: string): void {
  const all = readNotes();
  const had = !!all[name];
  if (text.trim()) { all[name] = { t: text.slice(0, 2000), at: Date.now() }; if (!had) track('note_add'); } else delete all[name];
  const keys = Object.keys(all);
  if (keys.length > 300) keys.sort((a, b) => all[a]!.at - all[b]!.at).slice(0, keys.length - 300).forEach((k) => delete all[k]);
  if (!writeJson(K_NOTES, all)) toast(T('Opslaan van de notitie is mislukt (geheugen vol?).', 'Saving the note failed (storage full?).'));
}

/** The Latin name of the structure that is selected now (from the info panel). */
function selectedName(): string {
  const h = document.querySelector('.info-panel .latin-name');
  return (h?.childNodes[0]?.textContent ?? '').trim();
}

function injectNote(): void {
  const body = document.querySelector('.info-panel .info-body');
  if (!body || body.querySelector('.ex18-note')) return;
  const name = selectedName();
  if (!name) return;
  const sec = el('section', 'field ex18-note');
  sec.appendChild(el('h4', '', T('Mijn notitie', 'My note')));
  const ta = el('textarea'); ta.maxLength = 2000; ta.rows = 3; ta.value = readNotes()[name]?.t ?? '';
  ta.placeholder = T('Schrijf hier je eigen aantekening. Die blijft alleen op dit apparaat.', 'Write your own note here. It stays on this device only.');
  ta.setAttribute('aria-label', T('Mijn notitie bij ', 'My note on ') + name);
  const meta = el('div', 'meta'); const count = el('span', '', ta.value.length + ' / 2000');
  const all = el('button', 'ex18-btn', T('Al mijn notities', 'All my notes')); all.type = 'button'; all.addEventListener('click', () => showNotes());
  meta.append(count, all);
  let timer = 0;
  ta.addEventListener('input', () => { count.textContent = ta.value.length + ' / 2000'; window.clearTimeout(timer); timer = window.setTimeout(() => saveNote(name, ta.value), 500); });
  ta.addEventListener('blur', () => { window.clearTimeout(timer); saveNote(name, ta.value); });
  ta.addEventListener('keydown', (e) => e.stopPropagation()); // letters in the note are not shortcuts
  sec.append(ta, meta);
  body.insertBefore(sec, body.querySelector('.source-line'));
}

function searchFor(term: string): void {
  const input = (document.querySelector('header input[type="search"], header input, .topbar input, input[type="search"]') as HTMLInputElement | null);
  if (!input) { toast(T('Zoekbalk niet gevonden.', 'Search box not found.')); return; }
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  set?.call(input, term);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.focus();
}

function showNotes(): void {
  modal(T('Mijn notities en pins', 'My notes and pins'), (body, foot, close) => {
    const notes = readNotes();
    const search = el('input', 'ex18-search'); search.type = 'search'; search.placeholder = T('Zoek in mijn notities', 'Search my notes');
    search.addEventListener('keydown', (e) => e.stopPropagation());
    const list = el('div');
    const draw = (): void => {
      list.textContent = '';
      const q = search.value.trim().toLowerCase();
      const names = Object.keys(notes).filter((n) => !q || n.toLowerCase().includes(q) || notes[n]!.t.toLowerCase().includes(q)).sort((a, b) => notes[b]!.at - notes[a]!.at);
      if (!names.length) list.appendChild(el('p', '', Object.keys(notes).length ? T('Niets gevonden.', 'Nothing found.') : T('Nog geen notities. Kies een structuur en schrijf er een in het infopaneel.', 'No notes yet. Select a structure and write one in the info panel.')));
      for (const n of names) {
        const item = el('div', 'ex18-item'); item.appendChild(el('b', '', n)); item.appendChild(el('p', '', notes[n]!.t));
        const row = el('div', 'ex18-row');
        const go = el('button', 'ex18-btn', T('Zoeken', 'Find')); go.type = 'button'; go.addEventListener('click', () => { close(); searchFor(n); });
        const del = el('button', 'ex18-btn danger', T('Verwijderen', 'Delete')); del.type = 'button'; del.addEventListener('click', () => { delete notes[n]; writeJson(K_NOTES, notes); draw(); });
        row.append(go, del); item.appendChild(row); list.appendChild(item);
      }
      const pl = readPins();
      if (pl.length) {
        list.appendChild(el('h3', '', T('Pins', 'Pins') + ' (' + pl.length + ')'));
        for (const p of pl) {
          const item = el('div', 'ex18-item'); item.appendChild(el('p', '', (p.t || T('(zonder tekst)', '(no text)'))));
          const del = el('button', 'ex18-btn danger', T('Verwijderen', 'Delete')); del.type = 'button'; del.addEventListener('click', () => { pins = readPins().filter((x) => x.id !== p.id); writeJson(K_PINS, pins); syncMarkers(); draw(); });
          item.appendChild(del); list.appendChild(item);
        }
      }
    };
    search.addEventListener('input', draw);
    body.append(search, list);
    draw();
    // backup: copy or download everything, or read a backup file
    const exp = el('button', 'ex18-btn', T('Bewaren als bestand', 'Save as file')); exp.type = 'button';
    exp.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ vesalio: 1, notes: readNotes(), pins: readPins() }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vesalio-notities.json'; document.body.appendChild(a); a.click(); a.remove();
    });
    const imp = el('button', 'ex18-btn', T('Uit bestand lezen', 'Read from file')); imp.type = 'button';
    imp.addEventListener('click', () => {
      const inp = el('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => {
        const f = inp.files?.[0]; if (!f) return;
        void f.text().then((txt) => {
          try {
            const data = JSON.parse(txt) as { notes?: Record<string, Note>; pins?: Pin[] };
            const cur = readNotes(); for (const [k, v] of Object.entries(data.notes ?? {})) if (v && typeof v.t === 'string') cur[k.slice(0, 80)] = { t: v.t.slice(0, 2000), at: Number(v.at) || Date.now() };
            writeJson(K_NOTES, cur);
            if (Array.isArray(data.pins)) { const have = new Set(readPins().map((p) => p.id)); pins = [...readPins(), ...data.pins.filter((p) => p && Array.isArray(p.p) && p.p.length === 3 && !have.has(String(p.id))).slice(0, 100)].slice(0, 100); writeJson(K_PINS, pins); syncMarkers(); }
            toast(T('Gelezen.', 'Imported.')); close();
          } catch { toast(T('Dit bestand kan ik niet lezen.', 'I cannot read this file.')); }
        });
      };
      inp.click();
    });
    foot.append(exp, imp);
    const ok = el('button', 'ex18-btn primary', T('Sluiten', 'Close')); ok.type = 'button'; ok.addEventListener('click', close); foot.appendChild(ok);
  }, true);
}

// ---------------------------------------------------------------- pins
interface Pin { id: string; p: [number, number, number]; t: string; c: string; at: number }
const COLORS = ['#ff6b5b', '#ffd23f', '#59d2e0', '#7be08c'];
function readPins(): Pin[] { const v = readJson<Pin[]>(K_PINS, []); return Array.isArray(v) ? v.filter((p) => p && Array.isArray(p.p) && p.p.length === 3).slice(0, 100) : []; }
let pins: Pin[] = [];
let pinLayer: HTMLDivElement | null = null;
const markers = new Map<string, HTMLButtonElement>();
let pinRaf = 0;
let pinMode = false;
let pinBar: HTMLDivElement | null = null;
let pinUp: ((ev: Event) => void) | null = null;
let pinCanvas: HTMLCanvasElement | null = null;
let pinDown: { x: number; y: number; t: number } | null = null;
let pop: HTMLDivElement | null = null;
const ray = new THREE.Raycaster();

function ensureLayer(): HTMLDivElement | null {
  if (pinLayer && pinLayer.isConnected) return pinLayer;
  const stage = document.querySelector('.stage') as HTMLElement | null;
  if (!stage) return null;
  pinLayer = el('div', 'ex18-pins'); stage.appendChild(pinLayer); markers.clear();
  return pinLayer;
}

function syncMarkers(): void {
  const layer = ensureLayer();
  if (!layer) return;
  const ids = new Set(pins.map((p) => p.id));
  for (const [id, m] of markers) if (!ids.has(id)) { m.remove(); markers.delete(id); }
  for (const p of pins) {
    let m = markers.get(p.id);
    if (!m) {
      m = el('button', 'ex18-pin'); m.type = 'button'; m.setAttribute('aria-label', 'Pin');
      const id = p.id; m.addEventListener('click', (ev) => { ev.stopPropagation(); const cur = pins.find((x) => x.id === id); if (cur) openPop(cur, false); });
      layer.appendChild(m); markers.set(p.id, m);
    }
    m.style.background = p.c; m.dataset.t = p.t || '';
    m.setAttribute('aria-label', 'Pin: ' + (p.t || ''));
  }
}

function project(): void {
  const e = eng();
  const layer = pinLayer;
  if (e?.camera && e.modelRoot && e.renderer && layer && layer.isConnected && pins.length) {
    e.modelRoot.updateWorldMatrix(true, false);
    const lr = layer.getBoundingClientRect(), cr = (e.renderer.domElement as HTMLCanvasElement).getBoundingClientRect();
    const v = new THREE.Vector3();
    for (const p of pins) {
      const m = markers.get(p.id); if (!m) continue;
      v.set(p.p[0], p.p[1], p.p[2]).applyMatrix4(e.modelRoot.matrixWorld).project(e.camera);
      if (v.z > 1 || v.z < -1) { m.style.display = 'none'; continue; }
      m.style.display = '';
      m.style.transform = `translate(${(v.x * 0.5 + 0.5) * cr.width + cr.left - lr.left}px, ${(-v.y * 0.5 + 0.5) * cr.height + cr.top - lr.top}px)`;
    }
  }
  pinRaf = requestAnimationFrame(project);
}

function closePop(): void { pop?.remove(); pop = null; }

function openPop(pin: Pin, isNew: boolean): void {
  closePop();
  const m = markers.get(pin.id);
  const r = m?.getBoundingClientRect();
  const box = el('div', 'ex18-pop glass'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Pin');
  box.style.left = Math.max(8, Math.min(window.innerWidth - 300, (r?.left ?? 100) + 20)) + 'px';
  box.style.top = Math.max(8, Math.min(window.innerHeight - 170, (r?.top ?? 100) - 10)) + 'px';
  const input = el('input'); input.type = 'text'; input.maxLength = 120; input.value = pin.t; input.placeholder = T('Tekst bij deze pin', 'Text for this pin');
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') save(); if (e.key === 'Escape') cancel(); });
  const dots = el('div', 'ex18-row');
  let color = pin.c;
  for (const c of COLORS) { const d = el('button', 'ex18-dot' + (c === color ? ' on' : '')); d.type = 'button'; d.style.background = c; d.setAttribute('aria-label', c); d.addEventListener('click', () => { color = c; dots.querySelectorAll('.ex18-dot').forEach((x) => x.classList.remove('on')); d.classList.add('on'); }); dots.appendChild(d); }
  const row = el('div', 'ex18-row');
  const ok = el('button', 'ex18-btn primary', T('Bewaren', 'Save')); ok.type = 'button';
  const del = el('button', 'ex18-btn danger', T('Verwijderen', 'Delete')); del.type = 'button';
  const save = (): void => {
    pin.t = input.value.trim().slice(0, 120); pin.c = color;
    if (!pins.some((x) => x.id === pin.id)) { pins.push(pin); track('pin_add'); }
    writeJson(K_PINS, pins); syncMarkers(); closePop();
  };
  const cancel = (): void => { if (isNew && !pins.some((x) => x.id === pin.id)) { markers.get(pin.id)?.remove(); markers.delete(pin.id); } closePop(); };
  ok.addEventListener('click', save);
  del.addEventListener('click', () => { pins = pins.filter((x) => x.id !== pin.id); writeJson(K_PINS, pins); syncMarkers(); closePop(); });
  row.append(ok, del);
  box.append(input, dots, row);
  document.body.appendChild(box);
  pop = box;
  input.focus();
}

function pickPoint(ev: PointerEvent): THREE.Vector3 | null {
  const e = eng();
  if (!e || !pinCanvas) return null;
  const r = pinCanvas.getBoundingClientRect();
  const meshes: THREE.Object3D[] = [];
  e.modelRoot.traverseVisible((o: any) => { if (o.isMesh) meshes.push(o); });
  ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), e.camera);
  const hit = ray.intersectObjects(meshes, false)[0];
  return hit ? hit.point.clone() : null;
}
function insideCanvas(ev: PointerEvent): boolean {
  if (!pinCanvas) return false;
  const t = ev.target as HTMLElement | null;
  if (t?.closest?.('button, input, select, textarea, a, label, .ex-menu, .ex18-pop, .ex18-bar, .ex18-back, [role="dialog"], .web-rail, .web-right, .web-dock, .web-controls, .web-studio, .web-pop, .info-wrap, .sidebar, .navbar, .tools-wrap, .modal')) return false;
  const r = pinCanvas.getBoundingClientRect();
  return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
}
const onPinDown = (ev: PointerEvent): void => { pinDown = insideCanvas(ev) ? { x: ev.clientX, y: ev.clientY, t: performance.now() } : null; };
const onPinUp = (ev: PointerEvent): void => {
  const d = pinDown; pinDown = null;
  if (!d || !insideCanvas(ev) || Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 6 || performance.now() - d.t > 600) return;
  const e = eng();
  const pt = pickPoint(ev);
  if (!pt || !e) { toast(T('Geen onderdeel geraakt: klik op het model.', 'Nothing hit: click on the model.')); return; }
  const local = e.modelRoot.worldToLocal(pt.clone());
  const pin: Pin = { id: Math.random().toString(36).slice(2, 10), p: [local.x, local.y, local.z], t: '', c: COLORS[0]!, at: Date.now() };
  // show the marker right away, then ask for the text
  pins.push(pin); syncMarkers(); pins = pins.filter((x) => x.id !== pin.id);
  window.setTimeout(() => openPop(pin, true), 30);
};

function stopPins(): void {
  if (!pinMode) return;
  pinMode = false;
  window.removeEventListener('pointerdown', onPinDown, true);
  window.removeEventListener('pointerup', onPinUp, true);
  if (pinCanvas && pinUp) pinCanvas.addEventListener('pointerup', pinUp);
  document.querySelector('.stage')?.classList.remove('ex18-stage-pin');
  pinBar?.remove(); pinBar = null; closePop();
}

function startPins(): void {
  if (pinMode) { stopPins(); return; }
  const e = eng();
  if (!e?.modelRoot || !e.renderer) { toast(T('Pins kunnen pas als het 3D-venster klaar is.', 'Pins work once the 3D view is ready.')); return; }
  pinMode = true;
  pinCanvas = e.renderer.domElement as HTMLCanvasElement;
  pinUp = e.onPointerUp ?? null;
  if (pinUp) pinCanvas.removeEventListener('pointerup', pinUp); // a click places a pin, it does not select
  window.addEventListener('pointerdown', onPinDown, true);
  window.addEventListener('pointerup', onPinUp, true);
  document.querySelector('.stage')?.classList.add('ex18-stage-pin');
  const bar = el('div', 'ex18-bar glass');
  bar.appendChild(el('span', '', T('Klik op het model om een pin te plaatsen', 'Click on the model to place a pin')));
  const done = el('button', 'ex18-btn primary', T('Klaar', 'Done')); done.type = 'button'; done.addEventListener('click', stopPins);
  bar.appendChild(done); document.body.appendChild(bar); pinBar = bar;
}

function initPins(): void {
  pins = readPins();
  let tries = 0;
  const t = window.setInterval(() => {
    if (++tries > 240) { window.clearInterval(t); return; }
    if (!ensureLayer()) return;
    window.clearInterval(t);
    syncMarkers();
    cancelAnimationFrame(pinRaf);
    pinRaf = requestAnimationFrame(project);
  }, 500);
}

// ---------------------------------------------------------------- menu entries and keys
function injectMenu(): void {
  const menu = document.querySelector('.ex-menu');
  if (!menu || menu.querySelector('.ex18-menu')) return;
  const box = el('div', 'ex18-menu');
  box.appendChild(el('h5', '', T('Mijn Vesalio', 'My Vesalio')));
  const add = (label: string, hint: string, fn: () => void): void => {
    const b = el('button', 'chip'); b.type = 'button'; b.setAttribute('role', 'menuitem');
    b.append(document.createTextNode(label)); b.appendChild(el('small', '', hint));
    b.addEventListener('click', () => { window.dispatchEvent(new Event('vesalio:extra')); window.setTimeout(fn, 60); });
    box.appendChild(b);
  };
  add(T('Wat is nieuw', 'What\u2019s new'), 'Alt+W', () => showWhatsNew());
  add(T('Sneltoetsen', 'Keyboard shortcuts'), 'Alt+K', () => showKeys(false));
  add(T('Notities en pins', 'Notes and pins'), 'Alt+N', () => showNotes());
  add(T('Pin plaatsen', 'Place a pin'), 'Alt+P', () => startPins());
  add(T('Gezichtspunt delen', 'Share this viewpoint'), 'Alt+V', () => { void shareViewpoint(); });
  menu.insertBefore(box, menu.querySelector('.ex-more'));
}

function watchDom(): void {
  let timer = 0;
  const run = (): void => { timer = 0; injectNote(); injectMenu(); if (pinLayer && !pinLayer.isConnected) { pinLayer = null; syncMarkers(); } };
  new MutationObserver(() => { if (!timer) timer = window.setTimeout(run, 150); }).observe(document.body, { childList: true, subtree: true });
  run();
}

function onKey(e: KeyboardEvent): void {
  if (!e.altKey || e.ctrlKey || e.metaKey) return;
  const run = (fn: () => void): void => { e.preventDefault(); e.stopPropagation(); fn(); };
  if (e.code === 'KeyW') run(() => showWhatsNew());
  else if (e.code === 'KeyK') run(() => showKeys(false));
  else if (e.code === 'KeyN') run(() => showNotes());
  else if (e.code === 'KeyP') run(() => startPins());
  else if (e.code === 'KeyV') run(() => { void shareViewpoint(); });
}

/** Waits until the welcome dialog (language, theme, colour) is gone, at the latest after 30 seconds. */
function calm(run: () => void): void {
  const t0 = Date.now();
  const tick = (): void => { if ((!document.querySelector('.modal-backdrop') && document.querySelector('.stage')) || Date.now() - t0 > 30000) run(); else window.setTimeout(tick, 1500); };
  window.setTimeout(tick, 2500);
}

let started = false;
export function startV18(): void {
  if (started) return;
  started = true;
  window.addEventListener('keydown', onKey, true);
  watchDom();
  initPins();
  calm(() => {
    const desktop = !!window.matchMedia && window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 900;
    const afterNews = (): void => { let hidden = false; try { hidden = !!localStorage.getItem(K_KEYS_HIDE); } catch { /* ignore */ } if (desktop && !hidden) showKeys(true); };
    let seen: string | null = null;
    try { seen = localStorage.getItem(K_SEEN); } catch { /* ignore */ }
    const firstEver = (Number(localStorage.getItem('osteo.profile.visits')) || 1) <= 1 && seen === null;
    try { localStorage.setItem(K_SEEN, VERSION); } catch { /* ignore */ }
    if (!firstEver && seen !== VERSION) showWhatsNew(afterNews); else afterNews();
  });
}
