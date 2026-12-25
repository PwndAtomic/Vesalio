// Command palette (Ctrl+K): commands and structure search in one box.
import { useMemo, useRef, useState } from 'react';
import { t, type Lang } from '../i18n';
import { filterCommands, type Command } from '../search/commands';
import type { SearchHit, SearchIndex } from '../search/searchIndex';
import { EmptyState } from './States';
import { useDialog } from './useDialog';

interface Props { lang: Lang; index: SearchIndex; commands: Command[]; onPickHit: (hit: SearchHit, query: string) => void; onClose: () => void }

export function CommandPalette({ lang, index, commands, onPickHit, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  useDialog(ref, onClose);
  const cmds = useMemo(() => filterCommands(commands, q, 6), [commands, q]);
  const hits = useMemo(() => index.search(q, 8), [index, q]);
  const rows: { key: string; main: string; sub?: string; hint?: string; run: () => void }[] = [
    ...cmds.map((c) => ({ key: 'c:' + c.id, main: c.title, hint: c.hint, run: () => { onClose(); c.run(); } })),
    ...hits.map((h) => ({ key: 's:' + h.doc.id, main: h.doc.latin, sub: h.matched === 'latin' ? h.doc.category : `${h.matchedText} · ${h.doc.category}`, run: () => { onClose(); onPickHit(h, q); } })),
  ];

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div ref={ref} className="palette glass" role="dialog" aria-modal="true" aria-label={t(lang, 'paletteTitle')} onMouseDown={(e) => e.stopPropagation()}>
        <input
          className="palette-input"
          placeholder={t(lang, 'paletteHint')}
          aria-label={t(lang, 'paletteTitle')}
          value={q}
          onChange={(e) => { setQ(e.target.value); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(rows.length - 1, a + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            else if (e.key === 'Enter') { e.preventDefault(); rows[active]?.run(); }
          }}
          spellCheck={false}
        />
        <div className="palette-list" role="listbox">
          {rows.length === 0 && <EmptyState compact icon="search" title={t(lang, 'noResults')} text={t(lang, 'noResultsHint')} />}
          {rows.map((r, i) => (
            <button key={r.key} role="option" aria-selected={i === active} className={'pop-row' + (i === active ? ' active' : '')} onMouseEnter={() => setActive(i)} onClick={r.run}>
              <span className="pop-main">{r.main}</span>
              {r.sub && <span className="pop-sub">{r.sub}</span>}
              {r.hint && <kbd>{r.hint}</kbd>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
