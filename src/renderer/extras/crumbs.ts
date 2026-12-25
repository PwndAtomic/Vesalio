// The location bar at the top left (Skeleton humanum > Systema musculare > Musculus ...) was cut off at the end, so the most precise place - the one you need - was the part you could not read.
// Now the last (most precise) place is always shown in full and the earlier levels sit behind a small arrow button: click it to see the whole path, click again to hide it.
// The path itself is drawn by React (ui/Overlays.tsx); this only adds one button and a data attribute (see crumbs.css).
let open = false;

function sync(): void {
  const nav = document.querySelector<HTMLElement>('.navbar .crumbs');
  const bar = nav?.parentElement;
  if (!nav || !bar) return;
  let btn = bar.querySelector<HTMLButtonElement>('.ex-crumb-more');
  if (nav.children.length < 2) {
    btn?.remove();
    nav.removeAttribute('data-ex-collapsed');
    return;
  }
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ex-crumb-more';
    btn.addEventListener('click', () => { open = !open; sync(); });
    bar.insertBefore(btn, nav);
  }
  const earlier = [...nav.children].slice(0, -1).map((c) => (c.textContent ?? '').replace(/^\s*›/, '').trim()).filter(Boolean).join(' › ');
  const nl = (document.documentElement.lang || '').toLowerCase().startsWith('nl');
  const label = (open ? (nl ? 'Eerdere niveaus verbergen' : 'Hide earlier levels') : (nl ? 'Eerdere niveaus tonen: ' : 'Show earlier levels: ') + earlier);
  if (btn.title !== label) { btn.title = label; btn.setAttribute('aria-label', label); }
  const glyph = open ? '›' : '‹';
  if (btn.textContent !== glyph) btn.textContent = glyph;
  btn.setAttribute('aria-expanded', String(open));
  nav.setAttribute('data-ex-collapsed', open ? '0' : '1');
}

export function startCrumbs(): void {
  let timer = 0;
  new MutationObserver(() => { if (!timer) timer = window.setTimeout(() => { timer = 0; sync(); }, 60); }).observe(document.body, { childList: true, subtree: true });
}
