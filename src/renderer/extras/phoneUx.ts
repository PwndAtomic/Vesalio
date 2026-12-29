// Phone UX on top of ui/PhoneChrome.tsx without touching its source (twelve build patches rewrite that file, so its markup stays as it is; this script works on the DOM it makes). Only on the phone layout (.app.phone). See phoneUx.css.
// - Tabs: the Learn tab is hidden while it is not active and the Study tab is called "Studeren"; the study sheet gets one extra button that opens Quiz and Flashcards (it presses the hidden Learn tab).
// - Top bar: fades while you turn the model (class vs-orbiting on <html>); a button for full screen (one tap) where the browser supports it.
// - Sheets: the header follows the finger while you drag and snaps to 25, 50 or 90 % of the screen; a tap on the header toggles 50 / 90; a drag below 14 % closes the sheet. The last height is remembered per sheet (localStorage osteo.sheet.<name>).
//   The quiz sheet keeps its own size. After a change the viewer is told how much of the screen is free (engine.setViewInsets), as PhoneChrome does.
// - Selection card: "Apart" -> "Isoleer" / "Isolate", "Groep" -> "Regio" / "Region". Closing the card only hides it (it does NOT call deselect, which put the camera back on the whole body); a new selection shows it again.
// - Double tap on the model centres the selected structure; press and hold shows the card again (context actions); a short vibration when a structure is selected (where the browser supports it).
// - Windows that open by themselves in the first seconds (what is new, the shortcut overview) are closed again when you have not touched anything yet.
/* eslint-disable @typescript-eslint/no-explicit-any */
import './phoneUx.css';

const SNAPS = [25, 50, 90], CLOSE_BELOW = 14, DEFAULT_H = 50, LONG_MS = 550, DOUBLE_MS = 320, AUTO_CLOSE_MS = 25000;
const LABELS: Record<string, string> = { Apart: 'Isoleer', Alone: 'Isolate', Groep: 'Regio', Group: 'Region' };
const eng = (): any => (window as any).__vesalioEngine ?? null;
const isPhone = (): boolean => !!document.querySelector('.app.phone');
const nl = (): boolean => (document.documentElement.lang || 'nl').toLowerCase().startsWith('nl');
const keyOf = (s: HTMLElement): string => 'osteo.sheet.' + (s.getAttribute('aria-label') || 'sheet');

function readH(s: HTMLElement): number { try { const v = Number(localStorage.getItem(keyOf(s))); return SNAPS.includes(v) ? v : DEFAULT_H; } catch { return DEFAULT_H; } }
function saveH(s: HTMLElement, h: number): void { try { localStorage.setItem(keyOf(s), String(h)); } catch { /* storage not available */ } }
function setH(s: HTMLElement, h: number, animate: boolean): void {
  s.style.setProperty('transition', animate ? 'height 220ms cubic-bezier(.2,.8,.2,1)' : 'none', 'important');
  s.style.setProperty('max-height', 'none', 'important');
  s.style.setProperty('height', h + 'vh', 'important');
}
function nudgeInsets(): void {
  const e = eng(), s = document.querySelector('.sheet') as HTMLElement | null, bar = document.querySelector('.ptop') as HTMLElement | null;
  if (!e?.setViewInsets || !s) return;
  e.setViewInsets(bar ? bar.getBoundingClientRect().bottom : 8, Math.min(window.innerHeight - s.getBoundingClientRect().top, window.innerHeight * 0.62));
}
const nearest = (h: number): number => SNAPS.reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a), SNAPS[0]!);

export function startPhoneUx(): void {
  const root = document.documentElement;
  const t0 = Date.now();
  let touched = false;
  const touch = (): void => { touched = true; };
  window.addEventListener('pointerdown', touch, true);
  window.addEventListener('keydown', touch, true);

  // ---- sheets: follow the finger, snap, remember
  let drag: { sheet: HTMLElement; y0: number; h0: number; moved: boolean } | null = null;
  window.addEventListener('pointerdown', (e) => {
    if (!isPhone()) return;
    const t = e.target as HTMLElement | null;
    const head = t?.closest?.('.sheet-head');
    if (!head || t?.closest('.sheet-close')) return;
    const sheet = head.closest('.sheet') as HTMLElement | null;
    if (!sheet || sheet.classList.contains('quiz')) return;
    drag = { sheet, y0: e.clientY, h0: (sheet.getBoundingClientRect().height / window.innerHeight) * 100, moved: false };
    e.stopPropagation();
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = drag.y0 - e.clientY;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (drag.moved) setH(drag.sheet, Math.max(8, Math.min(94, drag.h0 + (dy / window.innerHeight) * 100)), false);
  }, true);
  const release = (e: PointerEvent): void => {
    if (!drag) return;
    const { sheet, h0, moved } = drag;
    drag = null;
    e.stopPropagation();
    const now = (sheet.getBoundingClientRect().height / window.innerHeight) * 100;
    if (moved && now < CLOSE_BELOW) {
      const close = sheet.querySelector<HTMLElement>('.sheet-close');
      if (close) { close.click(); return; }
    }
    const target = moved ? nearest(now) : (h0 < 70 ? 90 : 50);
    saveH(sheet, target);
    setH(sheet, target, true);
    window.setTimeout(nudgeInsets, 260);
  };
  window.addEventListener('pointerup', release, true);
  window.addEventListener('pointercancel', release, true);

  // ---- the canvas: top bar fades while turning, double tap centres, press and hold shows the card, haptics
  let down: { x: number; y: number; t: number } | null = null, lastTap = { t: 0, x: 0, y: 0 }, longTimer = 0, orbit = 0;
  const onCanvas = (e: Event): boolean => !!(e.target as HTMLElement | null)?.classList?.contains('viewer-canvas');
  const clearLong = (): void => { window.clearTimeout(longTimer); longTimer = 0; };
  window.addEventListener('pointerdown', (e) => {
    if (!isPhone() || !onCanvas(e) || e.pointerType === 'mouse') return;
    down = { x: e.clientX, y: e.clientY, t: Date.now() };
    clearLong();
    longTimer = window.setTimeout(() => {
      if (!down || !eng()?.selectionId) return;
      navigator.vibrate?.(20);
      document.querySelectorAll('.peek[data-vs-hidden]').forEach((p) => p.removeAttribute('data-vs-hidden'));
    }, LONG_MS);
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) { clearLong(); window.clearTimeout(orbit); root.classList.add('vs-orbiting'); }
  }, true);
  const up = (e: PointerEvent): void => {
    clearLong();
    window.clearTimeout(orbit);
    orbit = window.setTimeout(() => root.classList.remove('vs-orbiting'), 350);
    if (!down) return;
    const d = down; down = null;
    if (!isPhone() || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || Date.now() - d.t > 300) return;
    const now = Date.now();
    if (now - lastTap.t < DOUBLE_MS && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
      lastTap.t = 0;
      window.setTimeout(() => { const id = eng()?.selectionId; if (id) eng().focusTarget({ kind: 'structure', id }); }, 140);
    } else lastTap = { t: now, x: e.clientX, y: e.clientY };
  };
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);

  let lastSel: string | null = null;
  window.setInterval(() => {
    const id = eng()?.selectionId ?? null;
    if (id && id !== lastSel && isPhone()) navigator.vibrate?.(10);
    lastSel = id;
  }, 250);

  // ---- the card: closing it only hides it
  window.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null;
    const btn = t?.closest?.('.peek .sheet-close');
    if (!btn || !isPhone()) return;
    const peek = btn.closest('.peek') as HTMLElement;
    peek.setAttribute('data-vs-hidden', peek.querySelector('.peek-text strong')?.textContent ?? '1');
    e.stopPropagation(); e.preventDefault();
  }, true);

  // ---- DOM clean-up on every change of the page
  const tick = (): void => {
    if (!isPhone()) return;
    const dutch = nl();
    document.querySelectorAll<HTMLElement>('.tabbar .tab').forEach((b) => {
      const label = b.querySelector('span');
      const txt = label?.textContent?.trim() ?? '';
      if (txt === 'Leren' || txt === 'Learn') b.setAttribute('data-vs-learn', '1');
      if (txt === 'Studie' && label) label.textContent = 'Studeren';
    });
    const study = document.querySelector<HTMLElement>('.study');
    if (study && !study.querySelector('.vs-study-more')) {
      const row = document.createElement('div');
      row.className = 'vs-study-more';
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = dutch ? 'Quiz en flashcards' : 'Quiz and flashcards';
      b.addEventListener('click', () => document.querySelector<HTMLElement>('.tab[data-vs-learn]')?.click());
      row.appendChild(b);
      study.appendChild(row);
    }
    document.querySelectorAll('.peek .pact span').forEach((sp) => { const v = LABELS[sp.textContent?.trim() ?? '']; if (v) sp.textContent = v; });
    document.querySelectorAll<HTMLElement>('.peek[data-vs-hidden]').forEach((p) => {
      const name = p.querySelector('.peek-text strong')?.textContent ?? '1';
      if (p.getAttribute('data-vs-hidden') !== name) p.removeAttribute('data-vs-hidden');
    });
    document.querySelectorAll<HTMLElement>('.sheet:not([data-vs-h]):not(.quiz)').forEach((s) => {
      s.setAttribute('data-vs-h', '1');
      setH(s, readH(s), false);
      window.setTimeout(nudgeInsets, 450);
    });
    const top = document.querySelector('.ptop');
    if (top && !top.querySelector('.vs-fs-btn') && document.fullscreenEnabled) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'vs-fs-btn';
      const label = dutch ? 'Volledig scherm' : 'Full screen';
      b.setAttribute('aria-label', label); b.title = label;
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg>';
      b.addEventListener('click', () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); });
      top.insertBefore(b, top.lastElementChild);
    }
    if (!touched && Date.now() - t0 < AUTO_CLOSE_MS) document.querySelectorAll<HTMLElement>('.ex18-back .ex18-x').forEach((x) => x.click());
  };
  let raf = 0;
  new MutationObserver(() => { if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; tick(); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  tick();
}
