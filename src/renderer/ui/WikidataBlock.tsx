// The Wikidata blocks in the info panel, from the local files (see ../wikidata.ts): "Spiergegevens" for a muscle, "Zenuwgegevens" for a nerve.
// Empty fields are not shown, every name links to its own Wikidata item, and the panel says plainly that nobody has checked it anatomically.
// Two-way links: a nerve lists the muscles it innervates in this model, a muscle lists its nerve(s); every name selects that structure, and one button lights them all up on the model.
import { useEffect, useRef, useState } from 'react';
import { NERVE_TEXT, WD_BADGE, WD_TEXT, loadNerves, loadWikidata, readEnabled, refLabel, refLang, visibleFields, visibleNerveFields, wikidataUrl, writeEnabled, type NervePack, type WdPack, type WdRef } from '../wikidata';
import '../wikidata.css';

interface Props {
  lang: string;
  structureId: string;
  isMuscle: boolean;
  isNerve: boolean;
  has: (id: string) => boolean;
  nameOf: (id: string) => string;
  onPick?: (id: string) => void;
  onMark?: (ids: string[]) => void;
  onClearMark?: () => void;
}

function RefLink({ r }: { r: WdRef }) {
  const url = wikidataUrl(r.q);
  return url ? <a href={url} target="_blank" rel="noopener noreferrer" lang={refLang(r)}>{refLabel(r)}</a> : <span lang={refLang(r)}>{refLabel(r)}</span>;
}

export function WikidataBlock({ lang, structureId, isMuscle, isNerve, has, nameOf, onPick, onMark, onClearMark }: Props) {
  const nl = lang === 'nl';
  const tx = nl ? WD_TEXT.nl : WD_TEXT.en;
  const nt = nl ? NERVE_TEXT.nl : NERVE_TEXT.en;
  const relevant = isMuscle || isNerve;
  const [on, setOn] = useState<boolean>(() => readEnabled());
  const [pack, setPack] = useState<WdPack | null>(null);
  const [nerves, setNerves] = useState<NervePack | null>(null);
  const marked = useRef(false);
  const [active, setActive] = useState(false);
  const clearRef = useRef(onClearMark);
  clearRef.current = onClearMark;

  // Only when the addition is on, and only once per file: the loaders keep the result in memory.
  useEffect(() => {
    if (!on || !relevant) return undefined;
    let alive = true;
    if (isMuscle) void loadWikidata().then((p) => { if (alive) setPack(p); });
    void loadNerves().then((p) => { if (alive) setNerves(p); });
    return () => { alive = false; };
  }, [on, relevant, isMuscle]);

  // The marking on the 3D model belongs to this panel: it is removed when another structure is chosen or the panel closes.
  useEffect(() => () => { if (marked.current) clearRef.current?.(); }, []);

  const choose = (v: boolean): void => { if (!v && marked.current) { marked.current = false; setActive(false); onClearMark?.(); } setOn(v); writeEnabled(v); };
  const mark = (ids: string[]): void => { if (onMark) { marked.current = true; setActive(true); onMark(ids); } };
  const unmark = (): void => { marked.current = false; setActive(false); onClearMark?.(); };

  if (!relevant) return null;
  if (!on) {
    return (
      <div className="wd-off">
        <span className="muted small">{tx.off}</span>
        <button type="button" className="wd-toggle" onClick={() => choose(true)}>{tx.show}</button>
      </div>
    );
  }

  const badge = nl ? WD_BADGE.nl : WD_BADGE.en;
  const links = (ids: string[]) => (
    <ul className="plain-list">
      {ids.map((id) => <li key={id}>{onPick ? <button type="button" className="wd-pick" onClick={() => onPick(id)}>{nameOf(id)}</button> : nameOf(id)}</li>)}
    </ul>
  );
  const actions = (label: string, ids: string[]) => onMark && onClearMark ? (
    <div className="wd-actions">
      <button type="button" className="wd-toggle" onClick={active ? unmark : () => mark([structureId, ...ids])}>{active ? nt.clear : label}</button>
    </div>
  ) : null;
  const frame = (title: string, itemQ: string | null, body: JSX.Element) => {
    const itemUrl = itemQ ? wikidataUrl(itemQ) : null;
    return (
      <section className="field wd-block" aria-label={title}>
        <div className="wd-head">
          <h4>{title}</h4>
          <button type="button" className="wd-toggle" onClick={() => choose(false)}>{tx.hide}</button>
        </div>
        <div className="field-body">
          {body}
          <p className="wd-badge">{badge}</p>
          {itemUrl && <p className="small"><a href={itemUrl} target="_blank" rel="noopener noreferrer">{tx.link} ({itemQ})</a></p>}
        </div>
      </section>
    );
  };

  if (isMuscle) {
    const entry = pack?.entries[structureId];
    const fields = entry ? visibleFields(entry) : [];
    const nerveIds = (nerves?.muscleNerves[structureId] ?? []).filter(has);
    if (fields.length === 0 && nerveIds.length === 0) return null;
    return frame(tx.title, entry?.wikidata ?? null, (
      <>
        {fields.map(({ field, refs }) => (
          <div key={field} className="wd-row">
            <h5>{tx[field]}</h5>
            <ul className="plain-list">{refs.map((r) => <li key={r.q}><RefLink r={r} /></li>)}</ul>
          </div>
        ))}
        {nerveIds.length > 0 && (
          <div className="wd-row">
            <h5>{nt.nerveIn}</h5>
            {links(nerveIds)}
            {actions(nt.markNerve, nerveIds)}
          </div>
        )}
      </>
    ));
  }

  const entry = nerves?.entries[structureId];
  if (!entry) return null;
  const fields = visibleNerveFields(entry);
  const muscleIds = entry.muscles.filter(has);
  if (fields.length === 0 && muscleIds.length === 0) return null;
  return frame(nt.title, entry.wikidata, (
    <>
      {muscleIds.length > 0 && (
        <div className="wd-row">
          <h5>{nt.musclesIn}</h5>
          {links(muscleIds)}
          {actions(nt.markMuscles, muscleIds)}
        </div>
      )}
      {fields.map(({ field, refs }) => (
        <div key={field} className="wd-row">
          <h5>{nt[field]}</h5>
          <ul className="plain-list">{refs.map((r) => <li key={r.q}><RefLink r={r} /></li>)}</ul>
        </div>
      ))}
    </>
  ));
}
