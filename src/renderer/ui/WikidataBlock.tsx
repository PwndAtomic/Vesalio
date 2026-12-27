// The Wikidata addition in the info panel: origin, insertion and innervation of the selected muscle, from the local file (see ../wikidata.ts).
// Empty fields are not shown, every name links to its own Wikidata item, and the panel says plainly that nobody has checked it anatomically.
import { useEffect, useState } from 'react';
import { WD_BADGE, WD_TEXT, loadWikidata, readEnabled, refLabel, refLang, visibleFields, wikidataUrl, writeEnabled, type WdPack } from '../wikidata';
import '../wikidata.css';

interface Props { lang: string; structureId: string; isMuscle: boolean }

export function WikidataBlock({ lang, structureId, isMuscle }: Props) {
  const nl = lang === 'nl';
  const tx = nl ? WD_TEXT.nl : WD_TEXT.en;
  const [on, setOn] = useState<boolean>(() => readEnabled());
  const [pack, setPack] = useState<WdPack | null>(null);

  // Only when the addition is on, and only once: loadWikidata() keeps the result in memory.
  useEffect(() => {
    if (!on) return undefined;
    let alive = true;
    void loadWikidata().then((p) => { if (alive) setPack(p); });
    return () => { alive = false; };
  }, [on]);

  const choose = (v: boolean): void => { setOn(v); writeEnabled(v); };

  if (!on) {
    return isMuscle ? (
      <div className="wd-off">
        <span className="muted small">{tx.off}</span>
        <button type="button" className="wd-toggle" onClick={() => choose(true)}>{tx.show}</button>
      </div>
    ) : null;
  }

  const entry = pack?.entries[structureId];
  if (!entry) return null;
  const fields = visibleFields(entry);
  if (fields.length === 0) return null;
  const itemUrl = wikidataUrl(entry.wikidata);

  return (
    <section className="field wd-block" aria-label={tx.title}>
      <div className="wd-head">
        <h4>{tx.title}</h4>
        <button type="button" className="wd-toggle" onClick={() => choose(false)}>{tx.hide}</button>
      </div>
      <div className="field-body">
        {fields.map(({ field, refs }) => (
          <div key={field} className="wd-row">
            <h5>{tx[field]}</h5>
            <ul className="plain-list">
              {refs.map((r) => {
                const url = wikidataUrl(r.q);
                return <li key={r.q}>{url ? <a href={url} target="_blank" rel="noopener noreferrer" lang={refLang(r)}>{refLabel(r)}</a> : <span lang={refLang(r)}>{refLabel(r)}</span>}</li>;
              })}
            </ul>
          </div>
        ))}
        <p className="wd-badge">{nl ? WD_BADGE.nl : WD_BADGE.en}</p>
        {itemUrl && <p className="small"><a href={itemUrl} target="_blank" rel="noopener noreferrer">{tx.link} ({entry.wikidata})</a></p>}
      </div>
    </section>
  );
}
