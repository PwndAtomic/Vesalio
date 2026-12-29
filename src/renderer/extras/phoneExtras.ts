// Phone extras. Phone layout only (the Settings categories: narrow screens).
// 1. Centring: when the selection changes or a panel opens, closes or changes height, the subject (the selection, or the whole body) is moved to the middle of the free part of the screen (below the top bar, above the panel or tab bar,
//    in landscape between the tab bar and the side panel) with the camera rig (engine.rigPan). Not within 5 s of a pinch, not while a finger is on the screen, not when it is already within 6% of the middle.
// 2. Views menu: the view cube is hidden; a button at its place opens a small menu of the six views (anterior, posterior, left, right, superior, inferior; engine.lookFrom, the same directions the cube used).
// 3. Settings in categories: on a narrow screen every heading (h4) of the Settings dialog folds the rows below it (data-vs-cat). The first category is open.
// 4. The keyboard: with the visual viewport the height left above the keyboard is passed as --vs-vh and --vs-kb; the class vs-kb hides the tab bar and keeps panels and dialogs above the keyboard (phoneExtras.css).
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three';
import './phoneExtras.css';

const root = document.documentElement;
const isPhone = (): boolean => !!document.querySelector('.app.phone');
const eng = (): any => (window as any).__vesalioEngine ?? null;
const nl = (): boolean => (root.lang || 'nl').toLowerCase().startsWith('nl');
const landscape = (): boolean => { try { return window.matchMedia('(orientation: landscape) and (max-height: 520px)').matches; } catch { return false; } };
const narrow = (): boolean => window.innerWidth <= 900;

let manualAt = 0, lastKey = '', timer = 0;

function freeRect(): { l: number; t: number; r: number; b: number } {
  const bar = document.querySelector('.ptop') as HTMLElement | null, sheet = document.querySelector('.sheet:not(.quiz)') as HTMLElement | null, tab = document.querySelector('.tabbar') as HTMLElement | null;
  const t = bar ? bar.getBoundingClientRect().bottom : 8;
  if (landscape()) return { l: tab ? tab.getBoundingClientRect().right : 60, t, r: sheet ? sheet.getBoundingClientRect().left : window.innerWidth, b: window.innerHeight };
  const low = document.querySelector('.sheet, .peek') as HTMLElement | null;
  const bottom = low ? window.innerHeight - low.getBoundingClientRect().top : tab ? tab.getBoundingClientRect().height : 60;
  return { l: 0, t, r: window.innerWidth, b: window.innerHeight - Math.min(bottom, window.innerHeight * 0.62) };
}

function subjectBounds(e: any): { cx: number; cy: number } | null {
  const id: string | null = e.selectionId ?? null, en = id ? e.entries?.get(id) : null;
  let box = new THREE.Box3();
  if (en?.meshes?.length) {
    const tmp = new THREE.Box3();
    for (const m of en.meshes as THREE.Mesh[]) { const g = m.geometry; if (!g) continue; if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingBox) continue; m.updateWorldMatrix(true, false); tmp.copy(g.boundingBox).applyMatrix4(m.matrixWorld); box.union(tmp); }
  } else box = e.bodyBox?.() ?? box;
  if (box.isEmpty()) return null;
  const r = (e.renderer.domElement as HTMLElement).getBoundingClientRect(), v = new THREE.Vector3();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(e.camera);
    if (v.z > 1) return null;
    const px = r.left + (v.x * 0.5 + 0.5) * r.width, py = r.top + (-v.y * 0.5 + 0.5) * r.height;
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

function centre(): void {
  const e = eng();
  if (!e?.rigPan || !isPhone() || e.studyOn || e.flying || e.rigPts?.size > 0 || Date.now() - manualAt < 5000) return;
  const s = subjectBounds(e), fr = freeRect();
  if (!s) return;
  const dx = (fr.l + fr.r) / 2 - s.cx, dy = (fr.t + fr.b) / 2 - s.cy;
  if (Math.abs(dx) < 0.06 * window.innerWidth && Math.abs(dy) < 0.06 * window.innerHeight) return;
  e.rigEnsure();
  const f = e.rigFocalPx();
  e.rigPan(-dx / f, dy / f, 8);
}

window.addEventListener('pointermove', () => { const e = eng(); if (e?.rigPts?.size >= 2) manualAt = Date.now(); }, true);

// ---- views menu
const VIEWS: { nl: string; en: string; d: [number, number, number] }[] = [
  { nl: 'Ventraal', en: 'Anterior', d: [0, 0.04, 1] }, { nl: 'Dorsaal', en: 'Posterior', d: [0, 0.04, -1] },
  { nl: 'Links (sinister)', en: 'Left (sinister)', d: [1, 0.04, 0] }, { nl: 'Rechts (dexter)', en: 'Right (dexter)', d: [-1, 0.04, 0] },
  { nl: 'Craniaal', en: 'Superior', d: [0, 1, 0.002] }, { nl: 'Caudaal', en: 'Inferior', d: [0, -1, 0.002] },
];
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/></svg>';
const closeMenu = (): void => { document.querySelector('.vs-views-menu')?.remove(); };

function viewsButton(): void {
  const cube = document.querySelector('.pcube') as HTMLElement | null;
  let btn = document.querySelector('.vs-views') as HTMLButtonElement | null;
  if (!cube) { closeMenu(); return; }
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'vs-views';
    const label = nl() ? 'Aanzicht' : 'View';
    btn.setAttribute('aria-label', label); btn.title = label;
    btn.innerHTML = ICON;
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (document.querySelector('.vs-views-menu')) { closeMenu(); return; }
      const menu = document.createElement('div');
      menu.className = 'vs-views-menu'; menu.setAttribute('role', 'menu');
      for (const v of VIEWS) {
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'menuitem');
        b.innerHTML = ICON + '<span></span>';
        (b.querySelector('span') as HTMLElement).textContent = nl() ? v.nl : v.en;
        b.addEventListener('click', () => { eng()?.lookFrom?.(v.d[0], v.d[1], v.d[2]); closeMenu(); });
        menu.appendChild(b);
      }
      const r = btn!.getBoundingClientRect();
      menu.style.top = Math.round(r.top) + 'px';
      menu.style.right = Math.round(window.innerWidth - r.left + 6) + 'px';
      document.body.appendChild(menu);
    });
    document.body.appendChild(btn);
  }
  const r = cube.getBoundingClientRect();
  btn.style.left = Math.round(r.left + r.width / 2 - 22) + 'px';
  btn.style.top = Math.round(r.top + r.height / 2 - 22) + 'px';
}
window.addEventListener('pointerdown', (ev) => { if (!(ev.target as HTMLElement | null)?.closest?.('.vs-views, .vs-views-menu')) closeMenu(); }, true);

// ---- Settings in categories
function categories(): void {
  if (!narrow()) return;
  document.querySelectorAll<HTMLElement>('.modal').forEach((modal) => {
    if (modal.hasAttribute('data-vs-cats')) return;
    const heads = Array.from(modal.querySelectorAll<HTMLElement>('h4'));
    if (heads.length < 3 || modal.querySelectorAll('.form-row').length < 5) return;
    modal.setAttribute('data-vs-cats', '1');
    heads.forEach((h, i) => {
      h.setAttribute('data-vs-cat-head', String(i));
      const rows: HTMLElement[] = [];
      for (let n = h.nextElementSibling as HTMLElement | null; n && n.tagName !== 'H4' && !n.classList.contains('modal-foot'); n = n.nextElementSibling as HTMLElement | null) { n.setAttribute('data-vs-cat', String(i)); rows.push(n); }
      if (i > 0 && rows.length) { h.setAttribute('data-vs-closed', '1'); rows.forEach((r) => r.setAttribute('data-vs-hide', '1')); }
      h.addEventListener('click', () => {
        const closed = h.hasAttribute('data-vs-closed');
        if (closed) h.removeAttribute('data-vs-closed'); else h.setAttribute('data-vs-closed', '1');
        modal.querySelectorAll<HTMLElement>('[data-vs-cat="' + i + '"]').forEach((r) => { if (closed) r.removeAttribute('data-vs-hide'); else r.setAttribute('data-vs-hide', '1'); });
      });
    });
  });
}

// ---- the keyboard
function keyboard(): void {
  const vv = window.visualViewport;
  if (!vv) return;
  const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
  const up = kb > 120 && isPhone();
  root.classList.toggle('vs-kb', up);
  root.style.setProperty('--vs-kb', (up ? kb : 0) + 'px');
  root.style.setProperty('--vs-vh', Math.round(vv.height) + 'px');
}
window.visualViewport?.addEventListener('resize', keyboard);
window.visualViewport?.addEventListener('scroll', keyboard);

window.setInterval(() => {
  if (!isPhone()) return;
  viewsButton();
  categories();
  const sheet = document.querySelector('.sheet:not(.quiz)') as HTMLElement | null, r = sheet?.getBoundingClientRect();
  const key = [eng()?.selectionId ?? '', r ? Math.round(r.top) + ':' + Math.round(r.left) : '-', window.innerWidth, window.innerHeight].join('|');
  if (key !== lastKey) { lastKey = key; window.clearTimeout(timer); timer = window.setTimeout(centre, 700); }
}, 400);
