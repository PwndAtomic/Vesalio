// "Verbindingen" / "Connections" in the info panel: which muscles and ligaments belong to a bone, which bones, ligaments and muscles belong to a joint,
// which bones and joints a muscle or ligament is connected to. Each group says where it comes from: the 3D model itself, or Wikidata (CC0, not anatomically verified).
// Every name selects that structure; one button lights the whole group up on the 3D model, together with the structure itself.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Structure } from '../../shared/types';
import { LINK_TEXT, linkGroups, loadSkeleton, type LinkGroup, type LinkLocal, type SkeletonPack } from '../skeletonLinks';
import { WD_BADGE, readEnabled } from '../wikidata';
import { markGuard } from './markGuard';
import '../wikidata.css';

interface Props {
  lang: string;
  s: Structure;
  structures: ReadonlyMap<string, Structure>;
  nameOf: (id: string) => string;
  onPick?: (id: string) => void;
  onMark?: (ids: string[]) => void;
  onClearMark?: () => void;
}

const LIMIT = 10;
const MARK_MAX = 80;
const LAYERS = ['skeleton', 'joints', 'ligaments', 'muscles'];

export function LinksBlock({ lang, s, structures, nameOf, onPick, onMark, onClearMark }: Props) {
  const nl = lang === 'nl';
  const tx = nl ? LINK_TEXT.nl : LINK_TEXT.en;
  const relevant = LAYERS.includes(s.layer);
  const wd = useMemo(() => readEnabled(), []);
  const [pack, setPack] = useState<SkeletonPack | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [isMarked, setIsMarked] = useState(false);
  const clearRef = useRef(onClearMark);
  clearRef.current = onClearMark;

  useEffect(() => {
    if (!relevant || !wd) return undefined;
    let alive = true;
    void loadSkeleton().then((p) => { if (alive) setPack(p); });
    return () => { alive = false; };
  }, [relevant, wd]);

  // The marking on the 3D model is removed when another structure is chosen or the panel closes, but not in the first moment after it was made (see markGuard.ts).
  useEffect(() => {
    const clear = (): void => clearRef.current?.();
    markGuard.release(clear);
    return () => markGuard.release(clear);
  }, [s.id]);

  const local: LinkLocal = useMemo(() => {
    const jointsOf = new Map<string, string[]>();
    for (const x of structures.values()) for (const m of x.members ?? []) { const list = jointsOf.get(m); if (list) list.push(x.id); else jointsOf.set(m, [x.id]); }
    return {
      has: (id) => structures.has(id),
      layerOf: (id) => structures.get(id)?.layer,
      membersOf: (id) => structures.get(id)?.members ?? [],
      jointsOf: (id) => jointsOf.get(id) ?? [],
    };
  }, [structures]);

  const groups: LinkGroup[] = useMemo(() => {
    if (!relevant) return [];
    return linkGroups(s.layer, s.id, wd ? pack : null, local).map((g) => ({ ...g, items: [...g.items].sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id))) }));
    // nameOf only reads the structure map, which `local` already depends on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relevant, s.layer, s.id, wd, pack, local]);

  if (groups.length === 0) return null;
  const mark = (ids: string[]): void => { markGuard.set(); setIsMarked(true); onMark?.(ids.slice(0, MARK_MAX)); };
  const unmark = (): void => { markGuard.unset(); setIsMarked(false); onClearMark?.(); };
  const sourceText = (g: LinkGroup): string => (g.source === 'model' ? tx.fromModel : g.source === 'wikidata' ? tx.fromWikidata : tx.fromBoth);
  const anyWikidata = groups.some((g) => g.source !== 'model');

  return (
    <section className="field wd-block" aria-label={tx.title}>
      <div className="wd-head"><h4>{tx.title}</h4></div>
      <div className="field-body">
        {groups.map((g) => {
          const shown = open[g.key] || g.items.length <= LIMIT ? g.items : g.items.slice(0, LIMIT);
          return (
            <div key={g.key} className="wd-row">
              <h5>{tx[g.key]} ({g.items.length}) <span className="muted small">· {sourceText(g)}</span></h5>
              <ul className="plain-list">
                {shown.map((it) => (
                  <li key={it.id}>
                    <button type="button" className="wd-pick" onClick={() => onPick?.(it.id)}>{nameOf(it.id)}</button>
                    {it.role && <span className="muted small"> · {tx[it.role]}</span>}
                  </li>
                ))}
              </ul>
              <div className="wd-actions">
                {g.items.length > LIMIT && !open[g.key] && <button type="button" className="wd-toggle" onClick={() => setOpen({ ...open, [g.key]: true })}>{tx.all} ({g.items.length})</button>}
                <button type="button" className="wd-toggle" onClick={() => mark([s.id, ...g.items.map((i) => i.id)])}>{tx.mark}</button>
              </div>
            </div>
          );
        })}
        {isMarked && <div className="wd-actions"><button type="button" className="wd-toggle" onClick={unmark}>{tx.clear}</button></div>}
        <p className="wd-badge">{anyWikidata ? (nl ? WD_BADGE.nl : WD_BADGE.en) : tx.modelOnly}</p>
      </div>
    </section>
  );
}
