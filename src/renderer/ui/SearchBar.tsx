// Search bar with autocomplete (Latin, Dutch and synonyms) and search history. ARIA combobox pattern.
import { forwardRef, useMemo, useState } from 'react';
import { t, type Key, type Lang } from '../i18n';
import type { SearchHit, SearchIndex } from '../search/searchIndex';
import { EmptyState, Icon } from './States';

interface Props {
  lang: Lang;
  index: SearchIndex;
  history: string[];
  onPick: (hit: SearchHit, query: string) => void;
}

const MATCH_KEY: Record<SearchHit['matched'], Key> = { latin: 'matchLatin', dutch: 'matchDutch', synonym: 'matchSynonym' };

export const SearchBar = forwardRef<HTMLInputElement, Props>(function SearchBar({ lang, index, history, onPick }, ref) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hits = useMemo(() => index.search(q, 9), [index, q]);
  const showHistory = open && q.trim() === '' && history.length > 0;
  const listId = 'search-listbox';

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
          {q.trim() !== '' && hits.map((h, i) => (
            <button key={h.doc.id} id={`sr-${i}`} className={'pop-row' + (i === active ? ' active' : '')} role="option" aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => choose(i)}>
              <span className="pop-main">{h.doc.latin}{h.doc.unverified && <i className="dot" title={t(lang, 'unverifiedTip')} />}</span>
              <span className="pop-sub">
                {h.matched !== 'latin' && <>{h.matchedText} · </>}
                {t(lang, MATCH_KEY[h.matched])}{h.doc.kind === 'landmark' ? ` · ${t(lang, 'kindLandmark')}` : ` · ${h.doc.category}`}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
});
