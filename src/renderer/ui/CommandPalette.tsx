// The central search (Ctrl+K on a computer, the search button on a phone): commands, structures, body parts, the atlas and the learning material in one box, in groups with a filter per group.
// Anatomy = structures and landmarks (search/searchIndex.ts, picked with onPickHit as before). Body parts open the body part in Studeren (phone) or filter the model (computer). Atlas and learning material (quiz, flashcards, course, CT, ear, MRCS) press the same buttons the tabs have,
// so they work wherever those tabs exist (phone: the Atlas and Leermateriaal tabs). Commands (Actions) are the existing ones.
// The local filters (the lists of the left panel, the Atlas) are not touched.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BODY_PARTS } from '../../shared/bodyParts';
import { t, type Lang } from '../i18n';
import { filterCommands, type Command } from '../search/commands';
import { normalize, type SearchHit, type SearchIndex, type SearchFilters } from '../search/searchIndex';
import { EmptyState } from './States';
import { useDialog } from './useDialog';
import './catalogSearch.css';

interface Props { lang: Lang; index: SearchIndex; commands: Command[]; history?: string[]; initialQuery?: string; onPickHit: (hit: SearchHit, query: string) => void; onClose: () => void }

type Cat = 'all' | 'anatomy' | 'parts' | 'atlas' | 'learn' | 'actions';
interface Row { key: string; group: Exclude<Cat, 'all'>; main: string; sub?: string; hint?: string; run: () => void }

const mobileRoute = (target: string): boolean => { if (!document.documentElement.classList.contains('m2')) return false; window.dispatchEvent(new CustomEvent('vesalio:mobile-navigate',{detail:target})); return true; };
const phone = (): boolean => !!document.querySelector('.app.phone');
const later = (fn: () => void, ms = 280): void => { window.setTimeout(fn, ms); };
const clickTab = (re: RegExp): void => { Array.from(document.querySelectorAll<HTMLElement>('.tabbar .tab')).find((b) => re.test(b.textContent ?? ''))?.click(); };
const pressIn = (sel: string, re: RegExp): void => { Array.from(document.querySelectorAll<HTMLElement>(sel)).find((b) => re.test(b.textContent?.trim() ?? ''))?.click(); };
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const LEARN: { id: string; nl: string; en: string; re: RegExp }[] = [
  { id: 'quiz', nl: 'Quiz', en: 'Quiz', re: /quiz/i }, { id: 'flash', nl: 'Flashcards', en: 'Flashcards', re: /flash/i }, { id: 'course', nl: 'Cursus (labs)', en: 'Course (labs)', re: /cursus|course/i },
  { id: 'ct', nl: 'CT en MRI', en: 'CT and MRI', re: /^(ct|mri)/i }, { id: 'ear', nl: 'Oor (3D)', en: 'Ear (3D)', re: /oor|ear/i }, { id: 'mrcs', nl: 'MRCS-notities', en: 'MRCS notes', re: /mrcs/i }, { id: 'nerves', nl: 'Zenuwkaarten', en: 'Nerve maps', re: /zenuw|nerve/i },
];

export function CommandPalette({ lang, index, commands, history = [], initialQuery = '', onPickHit, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState(initialQuery);
  const [filters, setFilters] = useState<SearchFilters>({});
  const [limit, setLimit] = useState(60);
  const [cat, setCat] = useState<Cat>('all');
  const [active, setActive] = useState(-1);
  const listId = useId();
  const nl = lang === 'nl';
  useDialog(ref, onClose);
  const cmds = useMemo(() => filterCommands(commands, q, 6), [commands, q]);
  const filtered = cat === 'anatomy' || Object.values(filters).some(v => v !== undefined && v !== 'all');
  const hits = useMemo(() => q.trim() ? index.search(q, filtered ? limit + 1 : 12, filters) : filtered ? index.browse(filters, limit + 1) : [], [index, q, filters, limit, filtered]);
  const changeFilters = (patch: SearchFilters) => { setFilters(f => ({ ...f, ...patch })); setCat('anatomy'); setLimit(60); setActive(-1); };
  const queryChange = (value: string) => { setQ(value); setLimit(60); setActive(-1); };

  const rows = useMemo<Row[]>(() => {
    const nq = normalize(q);
    const browse = cat !== 'all';
    const match = (label: string): boolean => (nq ? normalize(label).includes(nq) : browse);
    const out: Row[] = [];
    const want = (g: Cat): boolean => cat === 'all' || cat === g;
    if (want('anatomy')) for (const h of hits.slice(0, filtered ? limit : 12)) out.push({ key: 's:' + h.doc.id, group: 'anatomy', main: h.doc.latin, sub: h.matched === 'latin' ? h.doc.category : `${h.matchedText} · ${h.doc.category}`, run: () => { onClose(); onPickHit(h, q); } });
    if (want('parts')) {
      for (const b of BODY_PARTS as unknown as { id: string; dutch: string; english: string }[]) {
        const label = nl ? b.dutch : b.english;
        if (!match(label) && !match(b.english) && !match(b.dutch)) continue;
        out.push({ key: 'p:' + b.id, group: 'parts', main: label, sub: nl ? 'Lichaamsdeel' : 'Body part', run: () => {
          onClose();
          if (mobileRoute('view')) { (window as unknown as { __vesalioEngine?: { setTools(p: Record<string, unknown>): void } }).__vesalioEngine?.setTools({ bodyPart: b.id }); }
          else if (phone()) { clickTab(/studeren|studie|study/i); later(() => pressIn('.study .hscroll .chip', new RegExp('^' + esc(label) + '$', 'i'))); }
          else (window as unknown as { __vesalioEngine?: { setTools(p: Record<string, unknown>): void } }).__vesalioEngine?.setTools({ bodyPart: b.id });
        } });
      }
    }
    if (want('atlas') && match('Atlas')) {
      out.push({ key: 'a:atlas', group: 'atlas', main: 'Atlas', sub: nl ? 'Atlaspagina’s en afbeeldingen' : 'Atlas pages and pictures', run: () => {
        onClose();
        if (mobileRoute('atlas')) return;
        if (phone()) clickTab(/atlas/i); else document.querySelector<HTMLElement>('[aria-label*="atlas" i]')?.click();
      } });
    }
    if (want('learn') && phone()) {
      for (const l of LEARN) {
        const label = nl ? l.nl : l.en;
        if (!match(label) && !match(l.en) && !match(l.nl) && !match('leermateriaal')) continue;
        out.push({ key: 'l:' + l.en, group: 'learn', main: label, sub: nl ? 'Leermateriaal' : 'Learning material', run: () => {
          onClose();
          if (mobileRoute(l.id)) return;
          clickTab(/leren|learn|leermateriaal/i);
          later(() => pressIn('.sheet .more-list button', l.re));
        } });
      }
    }
    if (want('actions')) for (const c of cmds) out.push({ key: 'c:' + c.id, group: 'actions', main: c.title, hint: c.hint, run: () => { onClose(); c.run(); } });
    return out;
  }, [cmds, hits, q, cat, nl, onClose, onPickHit, filtered, limit]);

  useEffect(() => { if (active >= 0) document.getElementById(listId + '-' + active)?.scrollIntoView({ block: 'nearest' }); }, [active, listId]);
  const cats: [Cat, string][] = [['all', nl ? 'Alles' : 'All'], ['anatomy', nl ? 'Anatomie' : 'Anatomy'], ['parts', nl ? 'Lichaamsdelen' : 'Body parts'], ['atlas', 'Atlas'], ['learn', nl ? 'Leermateriaal' : 'Learning'], ['actions', nl ? 'Acties' : 'Actions']];
  const groupName = (g: Row['group']): string => cats.find(([id]) => id === g)?.[1] ?? '';

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div ref={ref} className="palette glass" role="dialog" aria-modal="true" aria-label={t(lang, 'paletteTitle')} onMouseDown={(e) => e.stopPropagation()}>
        <input
          className="palette-input"
          placeholder={t(lang, 'paletteHint')}
          aria-label={t(lang, 'paletteTitle')}
          role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list" aria-activedescendant={rows[active] ? listId + '-' + active : undefined}
          value={q}
          onChange={(e) => queryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => rows.length ? (a + 1) % rows.length : -1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => rows.length ? (a <= 0 ? rows.length - 1 : a - 1) : -1); }
            else if (e.key === 'Enter') { e.preventDefault(); rows[Math.max(0, active)]?.run(); }
          }}
          spellCheck={false}
        />
        <div className="palette-cats" onKeyDown={(e) => {
          const i = cats.findIndex(([id]) => id === cat);
          const next = e.key === "Home" ? 0 : e.key === "End" ? cats.length - 1 : e.key === "ArrowRight" ? (i + 1) % cats.length : e.key === "ArrowLeft" ? (i + cats.length - 1) % cats.length : -1;
          if (next < 0) return; e.preventDefault(); setCat(cats[next]![0]); setLimit(60); setActive(-1); (e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next])?.focus();
        }} role="tablist" aria-label={nl ? 'Categorieën' : 'Categories'} style={{ display: 'flex', gap: 4, overflowX: 'auto', padding: '4px 8px' }}>
          {cats.map(([id, label]) => <button key={id} role="tab" tabIndex={cat === id ? 0 : -1} aria-selected={cat === id} className={'chip' + (cat === id ? ' on' : '')} style={{ flex: 'none' }} onClick={() => { setCat(id); setLimit(60); setActive(-1); }}>{label}</button>)}
        </div>
        {cat === 'all' && !q.trim() && history.length > 0 && <div className="catalog-history">
          <span>{nl ? 'Recent' : 'Recent'}</span>
          {history.slice(0, 5).map(term => <button type="button" className="chip" key={term} onClick={() => queryChange(term)}>{term}</button>)}
        </div>}
        {(cat === 'anatomy' || cat === 'all') && <div className="catalog-filters">
          <label><span>{nl ? 'Systeem' : 'System'}</span><select value={filters.layer ?? ''} onChange={e => changeFilters({ layer: e.target.value || undefined })}><option value="">{nl ? 'Alle systemen' : 'All systems'}</option>{index.layers.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
          <label><span>{nl ? 'Zijde' : 'Side'}</span><select value={filters.side ?? 'all'} onChange={e => changeFilters({ side: e.target.value as SearchFilters['side'] })}><option value="all">{nl ? 'Alle zijden' : 'All sides'}</option><option value="sinister">{nl ? 'Links' : 'Left'}</option><option value="dexter">{nl ? 'Rechts' : 'Right'}</option><option value="midline">{nl ? 'Middellijn' : 'Midline'}</option></select></label>
          <label><span>{nl ? 'Type' : 'Type'}</span><select value={filters.kind ?? 'all'} onChange={e => changeFilters({ kind: e.target.value as SearchFilters['kind'] })}><option value="all">{nl ? 'Alles' : 'All'}</option><option value="structure">{nl ? 'Structuren' : 'Structures'}</option><option value="landmark">{nl ? 'Oriëntatiepunten' : 'Landmarks'}</option></select></label>
          <button type="button" className="chip" onClick={() => { setFilters({}); setCat('anatomy'); setActive(-1); setLimit(60); }}>{nl ? 'Wissen' : 'Clear'}</button>
        </div>}
        {cat === 'anatomy' && <p className="catalog-count" role="status">{Math.min(limit, hits.length)}{hits.length > limit ? '+' : ''} {nl ? 'resultaten' : 'results'}</p>}
        <div className="palette-list" id={listId} role="listbox">
          {rows.length === 0 && <EmptyState compact icon="search" title={t(lang, 'noResults')} text={t(lang, 'noResultsHint')} />}
          {rows.map((r, i) => (
            <div key={r.key} style={{ display: 'contents' }}>
              {(i === 0 || rows[i - 1]!.group !== r.group) && cat === 'all' && <div className="pop-head">{groupName(r.group)}</div>}
              <button id={listId + '-' + i} role="option" aria-selected={i === active} className={'pop-row' + (i === active ? ' active' : '')} onMouseEnter={() => setActive(i)} onClick={r.run}>
                <span className="pop-main">{r.main}</span>
                {r.sub && <span className="pop-sub">{r.sub}</span>}
                {r.hint && <kbd>{r.hint}</kbd>}
              </button>
            </div>
          ))}
        </div>
        {cat === 'anatomy' && hits.length > limit && <button className="catalog-more chip" onClick={() => setLimit(n => n + 60)}>{nl ? 'Meer resultaten' : 'More results'}</button>}
        {cat === 'all' && <button className="catalog-more chip" onClick={() => { setCat('anatomy'); setActive(-1); }}>{nl ? 'Volledige anatomielijst' : 'Browse all anatomy'}</button>}
      </div>
    </div>
  );
}
