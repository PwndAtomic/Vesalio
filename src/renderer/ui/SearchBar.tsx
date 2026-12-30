// Search bar with autocomplete (Latin, Dutch and synonyms) and search history. ARIA combobox pattern.
// The first results show a small 3D picture of the structure (made by the shared ThumbService, kept in memory and on disk, asked for only after a short pause).
import { forwardRef, useEffect, useId, useMemo, useState } from 'react';
import { t, type Key, type Lang } from '../i18n';
import type { SearchHit, SearchIndex } from '../search/searchIndex';
import type { FocusTarget } from '../viewer/regionIndex';
import { sharedThumbs } from '../viewer/thumbs';
import { EmptyState, Icon } from './States';

interface Props {
  lang: Lang;
  index: SearchIndex;
  history: string[];
  onBrowse?: (query: string) => void;
  onPick: (hit: SearchHit, query: string) => void;
}

const MATCH_KEY: Record<SearchHit['matched'], Key> = { latin: 'matchLatin', dutch: 'matchDutch', synonym: 'matchSynonym' };
const MAX_THUMBS = 6;
const THUMB_DELAY_MS = 300;

/** Small 3D picture of one structure. While it is being made, or when it cannot be made, an empty box of the same size keeps the rows from jumping. */
function SearchThumb({ id }: { id: string }) {
  const svc = sharedThumbs();
  const layer = svc?.layerOf(id);
  const [url, setUrl] = useState<string | null>(() => (svc && layer ? svc.cached({ kind: 'structure', id } as FocusTarget, layer) : null));
  useEffect(() => {
    if (!svc || !layer || url) return undefined;
    let alive = true;
    const timer = window.setTimeout(() => {
      void svc.get({ kind: 'structure', id } as FocusTarget, layer).then((u) => { if (alive && u) setUrl(u); });
    }, THUMB_DELAY_MS);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [svc, layer, id]); // eslint-disable-line react-hooks/exhaustive-deps
  return url ? <img className="pop-thumb" src={url} alt="" width={40} height={40} /> : <span className="pop-thumb" aria-hidden="true" />;
}

export const SearchBar = forwardRef<HTMLInputElement, Props>(function SearchBar({ lang, index, history, onPick, onBrowse }, ref) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const hits = useMemo(() => index.search(q, 9), [index, q]);
  const showHistory = open && q.trim() === '' && history.length > 0;
  const listId = useId();
  const count = showHistory ? Math.min(6, history.length) : q.trim() ? hits.length : 0;
  useEffect(() => { if (open && active >= 0) document.getElementById(listId + '-' + active)?.scrollIntoView({ block: 'nearest' }); }, [active, open, listId]);
  const withThumbs = open && q.trim() !== '' && sharedThumbs() !== null;

  const choose = (i: number) => {
    if (showHistory) { const term = history[i]; if (term) { setQ(term); setActive(-1); } return; }
    const h = hits[i];
    if (!h) return;
    onPick(h, q);
    setQ(''); setOpen(false); setActive(-1);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); setOpen(true);
      const n = q.trim() ? hits.length : Math.min(6, history.length);
      setActive((a) => !n ? -1 : e.key === 'ArrowDown' ? (a + 1) % n : a <= 0 ? n - 1 : a - 1);
    } else if (e.key === 'Enter' && open) { e.preventDefault(); choose(Math.max(0, active)); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); setActive(-1); }

  };

  return (
    <div className="searchbar" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <Icon name="search" size={16} />
      <input
        ref={ref}
        type="search"
        role="combobox"
        aria-label={t(lang, 'searchLabel')}
        aria-expanded={open && (q.trim() !== '' || showHistory || !!onBrowse)}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 && active < count ? listId + '-' + active : undefined}
        placeholder={t(lang, 'searchPlaceholder')}
        value={q}
        onChange={(e) => { setQ(e.target.value); setActive(-1); setOpen(true); }}
        onFocus={() => { setOpen(true); setActive(-1); }}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoComplete="off"
      />
      {q && <button type="button" className="search-clear" aria-label={lang === 'nl' ? 'Zoekveld wissen' : 'Clear search'} onMouseDown={(e) => e.preventDefault()} onClick={() => { setQ(''); setActive(-1); setOpen(true); }}><Icon name="close" size={16} /></button>}
      {open && (q.trim() !== '' || showHistory || !!onBrowse) && (
        <div className="search-pop glass" id={listId} role="listbox">
          {showHistory && (
            <>
              <div className="pop-head">{t(lang, 'recentSearches')}</div>
              {history.slice(0, 6).map((h, i) => (
                <button key={h} id={listId + '-' + i} className={'pop-row' + (i === active ? ' active' : '')} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)}>{h}</button>
              ))}
            </>
          )}
          {q.trim() !== '' && hits.length === 0 && <EmptyState compact icon="search" title={t(lang, 'noResults')} text={t(lang, 'noResultsHint')} />}
          {q.trim() !== '' && hits.map((h, i) => {
            const main = <span className="pop-main">{h.doc.latin}{h.doc.unverified && <i className="dot" title={t(lang, 'unverifiedTip')} />}</span>;
            const sub = (
              <span className="pop-sub">
                {h.matched !== 'latin' && <>{h.matchedText} · </>}
                {t(lang, MATCH_KEY[h.matched])}{h.doc.kind === 'landmark' ? ` · ${t(lang, 'kindLandmark')}` : ` · ${h.doc.category}`}
              </span>
            );
            const thumb = withThumbs && i < MAX_THUMBS;
            return (
              <button key={h.doc.id} id={listId + '-' + i} className={'pop-row' + (i === active ? ' active' : '') + (thumb ? ' has-thumb' : '')} role="option" aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => choose(i)}>
                {thumb ? <><SearchThumb id={h.doc.structureId} /><span className="pop-text">{main}{sub}</span></> : <>{main}{sub}</>}
              </button>
            );
          })}
          {onBrowse && <button type="button" className="chip search-browse" onMouseDown={e => e.preventDefault()} onClick={() => { setOpen(false); onBrowse(q); }}>{lang === 'nl' ? 'Volledige zoekfunctie' : 'Full anatomy search'}</button>}
        </div>
      )}
    </div>
  );
});
