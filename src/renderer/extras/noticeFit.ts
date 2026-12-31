// Notices that stay on the screen.
// The small notices (the feedback and share popups, the update, install and hint notes, the toasts) were placed by several style sheets, each with its own rule.
// On the phone some of them ended up half below the bottom of the screen (the browser bars and the safe area were not counted), and on the computer some did not show on the screen at all.
// This module does two things, on every device:
//   1. a style sheet with a high priority that fixes the popups to the screen (position fixed, in the corner on the computer, above the bottom bar on the phone, never taller than the screen);
//   2. every time such a notice appears (and when the window, the browser bars or the keyboard change the visible area) it measures the notice against the VISIBLE part of the screen
//      (window.visualViewport) and, only when a part lies outside it, moves the notice inside by the missing distance. A notice that is already fully in view is not touched.
// Switched off together with the other hooks: localStorage osteo.ui.hooks = 'off' or ?nohooks=1.

const SEL = '.rt-pop, .rt-toast, .osu-note, .osp-note, .inst-card, .ex-hint, .ex18-toast';
const EDGE = 8;

const CSS = `
html body .rt-host { position: fixed; left: 0; right: 0; bottom: 0; height: 0; z-index: 1300; pointer-events: none; }
html body .rt-host > * { pointer-events: auto; }
html body .rt-pop { position: fixed !important; top: auto !important; left: auto !important; right: 16px; bottom: calc(env(safe-area-inset-bottom, 0px) + 16px); transform: none; max-width: calc(100vw - 24px); max-height: calc(100dvh - 32px); overflow: auto; box-sizing: border-box; }
@media (max-width: 760px) { html body .rt-pop { left: 12px !important; right: 12px; width: auto; bottom: calc(env(safe-area-inset-bottom, 0px) + 76px); } }
html body .rt-toast { position: fixed !important; }
`;

function px(v: string): number | null {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function fit(el: HTMLElement): void {
  if (!el.isConnected) return;
  const rect0 = el.getBoundingClientRect();
  if (rect0.width === 0 && rect0.height === 0) return;
  const vv = window.visualViewport;
  const vw = vv?.width ?? window.innerWidth, vh = vv?.height ?? window.innerHeight;
  const left0 = vv?.offsetLeft ?? 0, top0 = vv?.offsetTop ?? 0;
  const cs = getComputedStyle(el);
  if (cs.position !== 'fixed') el.style.setProperty('position', 'fixed', 'important');
  el.style.setProperty('max-height', Math.max(120, vh - 2 * EDGE) + 'px', 'important');
  if (cs.overflowY === 'visible') el.style.setProperty('overflow-y', 'auto', 'important');
  const r = el.getBoundingClientRect();
  const limB = top0 + vh - EDGE, limT = top0 + EDGE, limR = left0 + vw - EDGE, limL = left0 + EDGE;

  let dy = 0;
  if (r.bottom > limB) dy = r.bottom - limB; // positive: move up
  else if (r.top < limT) dy = r.top - limT; // negative: move down
  if (dy !== 0) {
    const cb = px(cs.bottom), ct = px(cs.top);
    if (cs.bottom !== 'auto' && cb !== null) { el.style.setProperty('bottom', cb + dy + 'px', 'important'); el.style.setProperty('top', 'auto', 'important'); }
    else if (ct !== null) el.style.setProperty('top', ct - dy + 'px', 'important');
  }

  let dx = 0;
  if (r.right > limR) dx = limR - r.right; // negative: move left
  else if (r.left < limL) dx = limL - r.left; // positive: move right
  if (dx !== 0) {
    const cl = px(cs.left), cr = px(cs.right);
    if (cs.left !== 'auto' && cl !== null) el.style.setProperty('left', cl + dx + 'px', 'important');
    else if (cr !== null) el.style.setProperty('right', cr - dx + 'px', 'important');
  }
}

export function startNoticeFit(): void {
  const w = window as unknown as { __vsNoticeFit?: boolean };
  if (w.__vsNoticeFit) return;
  w.__vsNoticeFit = true;

  const style = document.createElement('style');
  style.id = 'vs-notice-fit';
  style.textContent = CSS;
  document.head.appendChild(style);

  const watched = new WeakSet<Element>();
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver((entries) => { for (const en of entries) fit(en.target as HTMLElement); }) : null;
  const watch = (el: HTMLElement): void => {
    if (watched.has(el)) return;
    watched.add(el);
    ro?.observe(el);
    window.requestAnimationFrame(() => fit(el));
    window.setTimeout(() => fit(el), 400); // after the entry animation
  };
  const scan = (root: ParentNode): void => {
    if (root instanceof HTMLElement && root.matches(SEL)) watch(root);
    root.querySelectorAll?.<HTMLElement>(SEL).forEach(watch);
  };

  new MutationObserver((list) => {
    for (const m of list) for (const n of Array.from(m.addedNodes)) if (n instanceof HTMLElement) scan(n);
  }).observe(document.body, { childList: true, subtree: true });
  scan(document.body);

  const all = (): void => { document.querySelectorAll<HTMLElement>(SEL).forEach(fit); };
  window.addEventListener('resize', all);
  window.addEventListener('orientationchange', () => window.setTimeout(all, 300));
  window.visualViewport?.addEventListener('resize', all);
  window.visualViewport?.addEventListener('scroll', all);
}
