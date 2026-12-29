// Phone tidy-up. Phone layout only.
// - No emoji anywhere in the panels (Leermateriaal, Meer, Studeren, the tab bar ...): they are removed from the text; the menus use words and line icons (the same set everywhere).
// - "Structuur van de dag" / "Structure of the day" in Layers is made small (one line, a tap opens it): the block is found by its heading and only styled, never moved.
import './phoneTidy.css';

const EMOJI = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
const isPhone = (): boolean => !!document.querySelector('.app.phone');
const SOTD = /^(structuur van de dag|structure of the day)/i;

function tick(): void {
  if (!isPhone()) return;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest('.sheet, .crs-sheet, .tabbar, .more-list') && !n.parentElement.closest('script, style, textarea, input') && /\p{Extended_Pictographic}/u.test(n.textContent ?? '') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const hits: Text[] = [];
  while (walker.nextNode()) hits.push(walker.currentNode as Text);
  for (const t of hits) { t.textContent = (t.textContent ?? '').replace(EMOJI, '').replace(/^\s+/, ''); }
  document.querySelectorAll<HTMLElement>('.sheet h3, .sheet h4, .sheet strong, .sheet .study-label, .sheet summary').forEach((h) => {
    if (!SOTD.test(h.textContent?.trim() ?? '')) return;
    const box = (h.closest('details, section, .card, .daily, [class*="day"]') ?? h.parentElement) as HTMLElement | null;
    if (!box || box.classList.contains('sheet') || box.classList.contains('sheet-body') || box.hasAttribute('data-vs-sotd-done')) return;
    box.setAttribute('data-vs-sotd-done', '1');
    box.classList.add('vs-sotd');
    box.addEventListener('click', () => { if (box.hasAttribute('data-vs-open')) box.removeAttribute('data-vs-open'); else box.setAttribute('data-vs-open', '1'); });
  });
}

let raf = 0;
new MutationObserver(() => { if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; tick(); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
