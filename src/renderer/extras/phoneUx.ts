// Phone UX on top of ui/PhoneChrome.tsx without touching its source (twelve build patches rewrite that file, so its markup stays as it is; this script works on the DOM it makes). Only on the phone layout (.app.phone). See phoneUx.css.
// - Tabs: always FIVE. The Learn tab is always hidden; the Study tab is called "Studeren", looks active while Learn is active and, during a quiz or flashcards, ends them (it presses the hidden Learn tab).
//   The study sheet gets one extra button "Leermateriaal" that opens the Learn sheet (quiz, flashcards, course, CT ...); that sheet is called "Leermateriaal" too.
// - More: the floating Extra button is gone on the phone; the More sheet gets one row "Extra" that opens the same menu (event vesalio:extra).
// - Top bar: only the last crumb, left aligned and never scrolled to the end (so the name is not cut off on the left); fades while you turn the model (class vs-orbiting on <html>); a full-screen button where the browser supports it.
// - Sheets: the header follows the finger while you drag and snaps to 25, 50 or 90 % of the screen; a tap on the header toggles 50 / 90; a drag below 14 % closes the sheet. The last height is remembered per sheet (localStorage osteo.sheet.<name>).
//   The quiz sheet keeps its own size. After a change the viewer is told how much of the screen is free (engine.setViewInsets), as PhoneChrome does.
// - Selection card: "Apart" -> "Isoleer" / "Isolate", "Groep" -> "Regio" / "Region". Closing the card only hides it (it does NOT call deselect, which put the camera back on the whole body); a new selection shows it again.
// - Tours: the guided tour (lab) closes by itself when a panel opens (the two overlapped). The tour of the 3D model (extras/tour3d.ts) shows only gestures on a touch screen (no mouse, keys or buttons-on-the-right) and uses line icons, not emoji.
//   Emoji in the sheet menus are removed.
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
const coarse = (): boolean => { try { return window.matchMedia('(pointer: coarse)').matches; } catch { return false; } };

const PICS: Record<string, string> = {
  pointer: 'M5 3l14 7-6 2-2 6z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z|M21 21l-4.35-4.35',
  tag: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z|M7 7h.01',
  layers: 'M12 2 2 7l10 5 10-5-10-5z|M2 17l10 5 10-5|M2 12l10 5 10-5',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z|M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  home: 'M3 11l9-8 9 8|M5 10v10h14V10',
  rotate: 'M3 12a9 9 0 1 0 3-6.7|M3 4v5h5',
};
const picFor = (s: string): string => (/\u{1F50D}/u.test(s) ? 'search' : /\u{1F3F7}/u.test(s) ? 'tag' : /\u{1F4DA}/u.test(s) ? 'layers' : /\u{1F441}/u.test(s) ? 'eye' : /\u{1F3E0}/u.test(s) ? 'home' : /\u{1F504}/u.test(s) ? 'rotate' : 'pointer');
const svg = (name: string): string => '<svg class="vs-pic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PICS[name] ?? PICS.pointer!).split('|').map((d) => '<path d="' + d + '"/>').join('') + '</svg>';
const EMOJI = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
const MOUSE_OR_KEYS = /muis|mouse|pijltjes|arrow|toets|keys|ctrl|knoppen|buttons|\bL\b|home:/i;
const GESTURE = /vinger|finger|tik|tap|knijp|pinch/i;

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

  // ---- the Study tab ends a quiz or flashcards (the Learn tab is hidden, but it is the one that knows how)
  window.addEventListener('click', (e) => {
    if (!isPhone()) return;
    const tab = (e.target as HTMLElement | null)?.closest?.('.tab[data-vs-study]');
    const learn = document.querySelector<HTMLElement>('.tab[data-vs-learn]');
    if (!tab || !learn || !learn.classList.contains('active')) return;
    e.stopPropagation(); e.preventDefault();
    learn.click();
  }, true);

  // ---- DOM clean-up on every change of the page
  const tick = (): void => {
    if (!isPhone()) return;
    const dutch = nl();
    let studyTab: HTMLElement | null = null, learnTab: HTMLElement | null = null;
    document.querySelectorAll<HTMLElement>('.tabbar .tab').forEach((b) => {
      const label = b.querySelector('span');
      const txt = label?.textContent?.trim() ?? '';
      if (txt === 'Leren' || txt === 'Learn') { b.setAttribute('data-vs-learn', '1'); learnTab = b; }
      if ((txt === 'Studie' || txt === 'Study' || txt === 'Studeren') && label) { b.setAttribute('data-vs-study', '1'); studyTab = b; if (txt === 'Studie') label.textContent = 'Studeren'; }
    });
    const st = studyTab as HTMLElement | null, lt = learnTab as HTMLElement | null;
    if (st && lt) { if (lt.classList.contains('active')) st.setAttribute('data-vs-on', '1'); else st.removeAttribute('data-vs-on'); }

    const study = document.querySelector<HTMLElement>('.study');
    if (study && !study.querySelector('.vs-study-more')) {
      const row = document.createElement('div');
      row.className = 'vs-study-more';
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = dutch ? 'Leermateriaal' : 'Learning material';
      b.addEventListener('click', () => document.querySelector<HTMLElement>('.tab[data-vs-learn]')?.click());
      row.appendChild(b);
      study.appendChild(row);
    }
    document.querySelectorAll<HTMLElement>('.sheet-head h2').forEach((h) => {
      const v = h.textContent?.trim();
      if (v === 'Leren' || v === 'Learn') h.textContent = dutch ? 'Leermateriaal' : 'Learning material';
    });
    document.querySelectorAll<HTMLElement>('.sheet .more-list').forEach((list) => {
      if (!list.querySelector('.vs-more-extra') && list.closest('.sheet')?.getAttribute('aria-label')?.match(/^(Meer|More)$/)) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'vs-more-extra';
        b.textContent = 'Extra';
        b.addEventListener('click', () => { list.closest('.sheet')?.querySelector<HTMLElement>('.sheet-close')?.click(); window.setTimeout(() => window.dispatchEvent(new Event('vesalio:extra')), 80); });
        list.insertBefore(b, list.firstChild);
      }
      list.querySelectorAll('button').forEach((btn) => {
        for (const n of Array.from(btn.childNodes)) if (n.nodeType === 3 && EMOJI.test(n.textContent ?? '')) { EMOJI.lastIndex = 0; n.textContent = (n.textContent ?? '').replace(EMOJI, '').replace(/^\s+/, ''); }
        EMOJI.lastIndex = 0;
      });
    });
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
    const crumbs = document.querySelector<HTMLElement>('.ptop-crumbs');
    if (crumbs && crumbs.scrollLeft !== 0) crumbs.scrollLeft = 0;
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
    // the guided tour and a panel overlapped: the tour stops when a panel opens
    if (document.querySelector('.tour-overlay') && document.querySelector('.sheet:not(.quiz)')) document.querySelector<HTMLElement>('.tour-overlay .chip.danger')?.click();
    // the tour of the 3D model: only gestures on a touch screen, line icons instead of emoji
    document.querySelectorAll<HTMLElement>('.tr3-opts li:not([data-vs-done])').forEach((li) => {
      li.setAttribute('data-vs-done', '1');
      const span = li.querySelector('span'), ic = li.querySelector('b');
      const txt = span?.textContent ?? '';
      if (coarse() && MOUSE_OR_KEYS.test(txt) && !GESTURE.test(txt)) { li.remove(); return; }
      if (coarse() && span) span.textContent = txt.replace(/Klik of tik/i, 'Tik').replace(/Click or tap/i, 'Tap').replace(/Klik of tik/i, 'Tik').replace(/\s*\((?:Ctrl\+K|knop of L|button or L)\)/i, '');
      if (ic) ic.innerHTML = svg(picFor(ic.textContent ?? ''));
    });
    if (!touched && Date.now() - t0 < AUTO_CLOSE_MS) document.querySelectorAll<HTMLElement>('.ex18-back .ex18-x').forEach((x) => x.click());
  };
  let raf = 0;
  new MutationObserver(() => { if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; tick(); }); }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  tick();
}
