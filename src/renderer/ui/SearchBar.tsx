// Search bar with autocomplete (Latin, Dutch and synonyms) and search history. ARIA combobox pattern.
// The first results show a small 3D picture of the structure (made by the shared ThumbService, kept in memory and on disk, asked for only after a short pause).
import { forwardRef, useEffect, useMemo, useState } from 'react';
import { t, type Key, type Lang } from '../i18n';
import type { SearchHit, SearchIndex } from '../search/searchIndex';
import type { FocusTarget } from '../viewer/regionIndex';
import { sharedThumbs } from '../viewer/thumbs';
import { EmptyState, Icon } from './States';

interface Props {
  lang: Lang;
  index: SearchIndex;
  history: string[];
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

export const SearchBar = forwardRef<HTMLInputElement, Props>(function SearchBar({ lang, index, history, onPick }, ref) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hits = useMemo(() => index.search(q, 9), [index, q]);
  const showHistory = open && q.trim() === '' && history.length > 0;
  const listId = 'search-listbox';
  const withThumbs = open && q.trim() !== '' && sharedThumbs() !== null;

  const choose = (i: number) => {
    const h = hits[i];
    if (!h) return;
    onPick(h, q);
    setQ(''); setOpen(false); setActive(0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(hits.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { setOpen(false); (e.target as HTMLElement).blur(); }
  };

  return (
    <div className="searchbar" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <Icon name="search" size={16} />
      <input
        ref={ref}
        type="search"
        role="combobox"
        aria-label={t(lang, 'searchLabel')}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && hits[active] ? `sr-${active}` : undefined}
        placeholder={t(lang, 'searchPlaceholder')}
        value={q}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoComplete="off"
      />
      {open && (q.trim() !== '' || showHistory) && (
        <div className="search-pop glass" id={listId} role="listbox">
          {showHistory && (
            <>
              <div className="pop-head">{t(lang, 'recentSearches')}</div>
              {history.slice(0, 6).map((h) => (
                <button key={h} className="pop-row" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => setQ(h)}>{h}</button>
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
              <button key={h.doc.id} id={`sr-${i}`} className={'pop-row' + (i === active ? ' active' : '') + (thumb ? ' has-thumb' : '')} role="option" aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => choose(i)}>
                {thumb ? <><SearchThumb id={h.doc.structureId} /><span className="pop-text">{main}{sub}</span></> : <>{main}{sub}</>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
