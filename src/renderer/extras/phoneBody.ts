// Phone: (1) a visual body selector in Study instead of the row of body part buttons; (2) the selection card gets a Hide action; (3) the faces of the view cube are the direction buttons of Study; (4) "Structure of the day" lives in Study.
// Nothing of PhoneChrome.tsx is changed: the figure presses the (hidden) buttons of the old row and the old direction buttons, so the state of PhoneChrome (part, view) stays right.
// 1. A small front-view figure with seven tappable parts (head, neck, thorax, abdomen, pelvis, arm, leg); the chosen part is coloured; "Alles" below it. The old row is hidden (phoneBody.css).
// 2. Isolate, Region, Hide and Info are all on the selection card. Hide hides the selected structure (engine.hideStructure / toggleHidden when there is one, otherwise it is added to the hidden set) and clears the selection.
// 3. In Study a tap on a face of the cube presses the matching direction button of the sheet (which sets the view and frames the part); the direction buttons themselves are hidden.
// 4. The pick of the day: ui/LayersPanel.tsx leaves it in window.__vsDay (and does not show it on the phone); Study gets a small card with a button that loads its layer and selects the structure.
/* eslint-disable @typescript-eslint/no-explicit-any */
import './phoneBody.css';

const isPhone = (): boolean => !!document.querySelector('.app.phone');
const nl = (): boolean => (document.documentElement.lang || 'nl').toLowerCase().startsWith('nl');
const eng = (): any => (window as any).__vesalioEngine ?? null;

const PARTS: { id: string; re: RegExp; nl: string; en: string; shapes: string[] }[] = [
  { id: 'head', re: /^(hoofd|head)/i, nl: 'Hoofd', en: 'Head', shapes: ['<ellipse cx="60" cy="24" rx="16" ry="20"/>'] },
  { id: 'neck', re: /^(hals|neck)/i, nl: 'Hals', en: 'Neck', shapes: ['<rect x="52" y="44" width="16" height="13" rx="4"/>'] },
  { id: 'thorax', re: /(borst|thorax|chest)/i, nl: 'Borstkas', en: 'Chest', shapes: ['<rect x="36" y="58" width="48" height="52" rx="10"/>'] },
  { id: 'abdomen', re: /(buik|abdomen)/i, nl: 'Buik', en: 'Abdomen', shapes: ['<rect x="38" y="112" width="44" height="36" rx="8"/>'] },
  { id: 'pelvis', re: /(bekken|pelvis)/i, nl: 'Bekken', en: 'Pelvis', shapes: ['<rect x="36" y="150" width="48" height="30" rx="12"/>'] },
  { id: 'arm', re: /(^arm|\barm\b|upper limb|bovenste)/i, nl: 'Arm', en: 'Arm', shapes: ['<rect x="12" y="60" width="20" height="112" rx="10"/>', '<rect x="88" y="60" width="20" height="112" rx="10"/>'] },
  { id: 'leg', re: /(^been|\bleg\b|lower limb|onderste)/i, nl: 'Been', en: 'Leg', shapes: ['<rect x="37" y="184" width="22" height="94" rx="10"/>', '<rect x="61" y="184" width="22" height="94" rx="10"/>'] },
];
const ALL = /^(alles|all)$/i;

function chipFor(study: HTMLElement, re: RegExp): HTMLElement | null {
  const row = study.querySelector('.hscroll');
  return Array.from(row?.querySelectorAll<HTMLElement>('.chip') ?? []).find((c) => re.test(c.textContent?.trim() ?? '')) ?? null;
}

function bodySelector(): void {
  const study = document.querySelector<HTMLElement>('.study');
  if (!study) return;
  const row = study.querySelector<HTMLElement>('.hscroll');
  if (!row) return;
  let box = study.querySelector<HTMLElement>('.vs-body');
  if (!box) {
    box = document.createElement('div');
    box.className = 'vs-body';
    const dutch = nl();
    const svg = '<svg viewBox="0 0 120 280" role="group" aria-label="' + (dutch ? 'Lichaamsdelen' : 'Body parts') + '">' + PARTS.map((p) => '<g data-part="' + p.id + '" role="button" tabindex="0" aria-label="' + (dutch ? p.nl : p.en) + '">' + p.shapes.map((s) => s.replace('/>', ' class="vs-bz"/>') + s.replace('/>', ' class="vs-hit"/>')).join('') + '</g>').join('') + '</svg>';
    box.innerHTML = svg + '<div class="vs-body-label"></div><button type="button" class="vs-body-all">' + (dutch ? 'Alles' : 'All') + '</button>';
    const press = (re: RegExp): void => { chipFor(study, re)?.click(); };
    box.querySelectorAll<SVGGElement>('g[data-part]').forEach((g) => {
      const p = PARTS.find((x) => x.id === g.getAttribute('data-part'))!;
      g.addEventListener('click', () => press(p.re));
      g.addEventListener('keydown', (ev) => { if ((ev as KeyboardEvent).key === 'Enter' || (ev as KeyboardEvent).key === ' ') press(p.re); });
    });
    (box.querySelector('.vs-body-all') as HTMLElement).addEventListener('click', () => press(ALL));
    row.parentElement?.insertBefore(box, row);
    row.style.display = 'none';
    const label = row.previousElementSibling as HTMLElement | null;
    if (label?.classList.contains('study-label')) label.style.display = 'none';
  }
  const chips = Array.from(row.querySelectorAll<HTMLElement>('.chip'));
  let active = '';
  for (const p of PARTS) { const c = chips.find((x) => p.re.test(x.textContent?.trim() ?? '')); if (c?.classList.contains('on')) active = p.id; }
  const allOn = chips.find((x) => ALL.test(x.textContent?.trim() ?? ''))?.classList.contains('on') ?? false;
  box.querySelectorAll<SVGGElement>('g[data-part]').forEach((g) => { if (g.getAttribute('data-part') === active) g.setAttribute('data-active', '1'); else g.removeAttribute('data-active'); });
  const all = box.querySelector('.vs-body-all') as HTMLElement;
  if (allOn || !active) all.setAttribute('data-active', '1'); else all.removeAttribute('data-active');
  const p = PARTS.find((x) => x.id === active);
  (box.querySelector('.vs-body-label') as HTMLElement).textContent = p ? (nl() ? p.nl : p.en) : '';
}

/** The pick of the day, from the Layers panel, as a small card in Study. */
function dayCard(): void {
  const study = document.querySelector<HTMLElement>('.study');
  const day = (window as any).__vsDay as { id: string; layer: string; latin: string; category: string } | null | undefined;
  if (!study || !day) return;
  let card = study.querySelector<HTMLElement>('.vs-day');
  if (card?.getAttribute('data-id') === day.id) return;
  card?.remove();
  card = document.createElement('section');
  card.className = 'vs-day'; card.setAttribute('data-id', day.id);
  const k = document.createElement('div'); k.className = 'vs-day-kicker'; k.textContent = nl() ? 'Structuur van de dag' : 'Structure of the day';
  const n = document.createElement('div'); n.className = 'vs-day-name'; n.setAttribute('lang', 'la'); n.textContent = day.latin;
  const c = document.createElement('div'); c.className = 'vs-day-cat'; c.textContent = day.category;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'vs-day-go'; b.textContent = nl() ? 'Toon' : 'Show';
  b.addEventListener('click', () => {
    const e = eng();
    if (!e) return;
    void Promise.resolve(e.ensureLayer?.(day.layer)).then(() => {
      const en = e.entries?.get(day.id);
      if (en && e.clickEntry) e.clickEntry(en); else e.focusTarget?.({ kind: 'structure', id: day.id });
    });
  });
  card.append(k, n, c, b);
  study.appendChild(card);
}

function hideSelected(): void {
  const e = eng();
  const id: string | null = e?.selectionId ?? null;
  if (!e || !id) return;
  try {
    if (typeof e.hideStructure === 'function') e.hideStructure(id);
    else if (typeof e.toggleHidden === 'function') e.toggleHidden(id);
    else { e.hidden?.add(id); e.recompute?.(); e.shadowDirty = true; e.invalidate?.(); e.emit?.(); }
    e.deselect?.();
  } catch { /* hiding is a convenience */ }
}

function card(): void {
  document.querySelectorAll<HTMLElement>('.peek .peek-actions').forEach((actions) => {
    if (actions.querySelector('.vs-hide')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pact vs-hide';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.1A10.6 10.6 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.5 7.5C3.8 9.3 2 12 2 12s4 6 10 6a9.7 9.7 0 0 0 4-.9"/></svg><span></span>';
    (b.querySelector('span') as HTMLElement).textContent = nl() ? 'Verberg' : 'Hide';
    b.addEventListener('click', (ev) => { ev.stopPropagation(); hideSelected(); });
    const info = Array.from(actions.children).find((c) => /info/i.test(c.textContent ?? ''));
    actions.insertBefore(b, info ?? null);
  });
}

// cube faces -> direction buttons of Study (VIEWS order in PhoneChrome: ventral, dorsal, right lateral, left lateral, cranial, caudal)
const FACE_NAMES: [RegExp, number][] = [[/^(ventraal|anterior)$/i, 0], [/^(dorsaal|posterior)$/i, 1], [/^(dexter)$/i, 2], [/^(sinister)$/i, 3], [/^(craniaal|superior)$/i, 4], [/^(caudaal|inferior)$/i, 5]];
window.addEventListener('click', (ev) => {
  if (!isPhone() || !eng()?.studyOn) return;
  const face = (ev.target as HTMLElement | null)?.closest?.('.pcube-box i') as HTMLElement | null;
  if (!face) return;
  const name = (face.getAttribute('aria-label') || face.textContent || '').trim();
  const idx = FACE_NAMES.find(([re]) => re.test(name))?.[1];
  const dirs = document.querySelectorAll<HTMLElement>('.study .dir');
  if (idx === undefined || !dirs[idx]) return;
  ev.stopPropagation(); ev.preventDefault();
  dirs[idx]!.click();
}, true);

let raf = 0;
new MutationObserver(() => { if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; if (isPhone()) { bodySelector(); dayCard(); card(); } }); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
