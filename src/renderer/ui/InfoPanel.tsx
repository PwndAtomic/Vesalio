// Info panel: what the data knows about the selected structure, with favorites, learned tracker and pronunciation. CALM version: it shows little at first and the rest on request.
// Three tabs: anatomy (names, one meta line, attachments of a muscle, description), relations (Wikidata data, connections between bones, joints, ligaments, muscles and nerves) and clinical (only when there is a note).
// Progressive: the description is cut to three lines ("More" shows all). Innervation, blood supply, articulations, course, Anatomy Standard and the mnemonic are rows of their own, each folded, with a short preview of what is inside.
// Every row remembers if it was open (localStorage osteo.ui.info.open). An earlier single choice (osteo.ui.infoMore) is still used as the default for rows that have no choice yet.
// The box for the Dutch name opens with a button. Behind "Source": the model and text sources. Empty fields ("no data") are not shown at all.
import { useMemo, useState } from 'react';
import type { Bootstrap, Settings, Structure } from '../../shared/types';
import type { Progress } from '../../shared/progressModel';
import { t, type Lang } from '../i18n';
import { speakLatin, speechAvailable, pickLatinVoice } from '../speech';
import { BODY_PARTS } from '../../shared/bodyParts';
import { asHitsFor, buildAsIndex } from '../anatomyStandard';
import { AnatomyIndex } from '../viewer/regionIndex';
import { EmptyState, Icon, Skeleton } from './States';
import { useModelSource } from './modelSource';
import { plainNl } from '../data/plainNl';
import { WikidataBlock } from './WikidataBlock';
import { LinksBlock } from './LinksBlock';
import { MuscleEvidence } from './MuscleEvidence';
import { PathExplorer } from './PathExplorer';
import type { ViewerEngine } from '../viewer/engine';
import '../ui-extras.css';
import { ReferenceBlock } from './AnatomyReference';
import { openStructureFlash } from '../lab/flashRequest';

interface Props {
  lang: Lang;
  boot: Bootstrap;
  selectionId: string | null;
  engine?: ViewerEngine;
  nameDisplay: Settings['nameDisplay'];
  pronunciation: boolean;
  voicesReady: boolean;
  progress: Progress;
  loading: boolean;
  onToggleFavorite: (id: string) => void;
  onToggleLearned: (id: string) => void;
  onClose: () => void;
  /** Select and show another structure (a linked nerve or muscle). */
  onPick?: (id: string) => void;
  /** Light these structures up on the 3D model, and remove that marking again. */
  onMark?: (ids: string[]) => void;
  onClearMark?: () => void;
}

type Tab = 'anatomy' | 'relations' | 'clinical';
const TABS: readonly Tab[] = ['anatomy', 'relations', 'clinical'];
const TAB_TEXT = {
  nl: { anatomy: 'Anatomie', relations: 'Relaties', clinical: 'Kliniek', label: 'Onderdelen van de informatie', more: 'Meer', less: 'Minder', editName: 'Naam aanpassen' },
  en: { anatomy: 'Anatomy', relations: 'Relations', clinical: 'Clinical', label: 'Parts of the information', more: 'More', less: 'Less', editName: 'Edit name' },
};

const OPEN_KEY = 'osteo.ui.info.open';
const LEGACY_KEY = 'osteo.ui.infoMore';
const readOpen = (): Record<string, boolean> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(OPEN_KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, boolean>) : {};
  } catch { return {}; }
};
const writeOpen = (id: string, open: boolean): void => {
  try { localStorage.setItem(OPEN_KEY, JSON.stringify({ ...readOpen(), [id]: open })); } catch { /* storage not available: kept for this session only */ }
};
const initialOpen = (id: string): boolean => {
  const m = readOpen();
  if (id in m) return !!m[id];
  try { return localStorage.getItem(LEGACY_KEY) === '1'; } catch { return false; }
};

const DESC_LONG = 240;
const PREVIEW_MAX = 40;

const sideWord = (lang: Lang, s: Structure): string => (s.side === 'midline' ? '' : ` (${t(lang, s.side)})`);
const preview = (text: string): string => { const x = text.replace(/\s+/g, ' ').trim(); return x.length > PREVIEW_MAX ? x.slice(0, PREVIEW_MAX - 1).trimEnd() + '…' : x; };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <section className="field"><h4>{label}</h4><div className="field-body">{children}</div></section>;
}

/** One folded row of the "more" information: the label, a short preview while it is folded, and its own remembered open state. */
function Disclosure({ id, label, preview: pv, children }: { id: string; label: string; preview?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState<boolean>(() => initialOpen(id));
  return (
    <details className="info-more info-row" open={open} onToggle={(e) => {
      const o = (e.currentTarget as HTMLDetailsElement).open;
      if (o !== open) { setOpen(o); writeOpen(id, o); }
    }}>
      <summary><span>{label}</span>{!open && pv ? <span className="info-preview muted small">{preview(pv)}</span> : null}</summary>
      <div className="field-body">{children}</div>
    </details>
  );
}

/** The description, cut to three lines when it is long. */
function Desc({ text, more, less }: { text: string; more: string; less: string }) {
  const [full, setFull] = useState(false);
  const long = text.length > DESC_LONG;
  return (
    <>
      <p id="info-desc-text" className={long && !full ? 'clamp-3' : undefined}>{text}</p>
      {long && <button type="button" className="chip info-toggle" aria-expanded={full} aria-controls="info-desc-text" onClick={() => setFull(!full)}>{full ? less : more}</button>}
    </>
  );
}

/** A box to type the Dutch name; saved on this PC (the model data has Latin names only). */
function DutchNameEditor({ lang, s }: { lang: Lang; s: Structure }) {
  const [value, setValue] = useState(s.dutch !== s.latin ? s.dutch : '');
  const [saved, setSaved] = useState(false);
  const save = (): void => {
    const name = value.trim();
    s.dutch = name || s.latin;
    setSaved(true);
    window.osteo.saveDutchName(s.id, name).catch((e: unknown) => window.osteo.log('error', 'saving the Dutch name failed: ' + String(e)));
  };
  if (lang !== 'nl') return null; // no Dutch-name box in the English version
  return (
    <form className="dutch-edit" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <label htmlFor="dutch-name-input">{t(lang, 'dutchEditLabel')}</label>
      <div className="dutch-edit-row">
        <input id="dutch-name-input" type="text" value={value} maxLength={80} placeholder={t(lang, 'dutchEditPlaceholder')} onChange={(e) => { setValue(e.target.value); setSaved(false); }} />
        <button type="submit" className="chip">{t(lang, 'dutchEditSave')}</button>
      </div>
      {saved && <span className="muted small" role="status">{t(lang, 'dutchEditSaved')}</span>}
    </form>
  );
}

/** The Dutch name box opens only when asked for. */
function NameEdit({ lang, s, label }: { lang: Lang; s: Structure; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="chip" aria-expanded={open} aria-controls="dutch-name-form" onClick={() => setOpen(!open)}>{label}</button>
      {open && <div id="dutch-name-form"><DutchNameEditor lang={lang} s={s} /></div>}
    </>
  );
}

export function InfoPanel({ lang, boot, engine, selectionId, nameDisplay, pronunciation, voicesReady, progress, loading, onToggleFavorite, onToggleLearned, onClose, onPick, onMark, onClearMark }: Props) {
  const index = useMemo(() => new AnatomyIndex(boot), [boot]);
  const asIndex = useMemo(() => buildAsIndex(boot.anatomyStandard), [boot]);
  // the chosen tab stays when another structure is selected (unless that structure has no such tab)
  const [tab, setTab] = useState<Tab>('anatomy');
  const tt = lang === 'nl' ? TAB_TEXT.nl : TAB_TEXT.en;
  const s = selectionId ? index.structures.get(selectionId) : undefined;
  const layer = s ? boot.layers.find((l) => l.id === s.layer) : undefined;
  const source = useModelSource(layer);
  const region = s ? index.regions.get(s.region) : undefined;
  const visibleTabs = TABS.filter((k) => k !== 'clinical' || !!s?.clinicalNote);
  const activeTab: Tab = visibleTabs.includes(tab) ? tab : 'anatomy';
  // The Latin name is always shown. Below it: the Dutch name (Latin + Dutch), the English name from the Anatomy Standard term lists (Latin + English), or nothing (Latin only).
  const showDutch = !!s && (nameDisplay === 'both' || nameDisplay === 'dutch') && s.dutch !== s.latin;
  const english = s && nameDisplay === 'english' ? (asHitsFor(asIndex, s.latin)[0]?.term.english ?? '') : '';
  // names and presence of the structures that the nerve/muscle blocks link to
  const hasStructure = (id: string): boolean => index.structures.has(id);
  const nameOf = (id: string): string => { const x = index.structures.get(id); return x ? x.latin + sideWord(lang, x) : id; };
  const onTabKey = (e: React.KeyboardEvent): void => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const n = visibleTabs.length;
    const at = visibleTabs.indexOf(activeTab);
    const next = e.key === 'Home' ? visibleTabs[0] : e.key === 'End' ? visibleTabs[n - 1] : visibleTabs[(at + (e.key === 'ArrowRight' ? 1 : n - 1)) % n];
    setTab(next);
    document.getElementById('info-tab-' + next)?.focus();
  };

  const asHits = s && boot.anatomyStandard ? asHitsFor(asIndex, s.latin) : [];
  const meta = s ? [layer ? (lang === 'nl' ? layer.dutch : layer.english) : s.layer, s.category, region ? (lang === 'nl' ? region.dutch : region.english) : s.region, s.side === 'midline' ? '' : t(lang, s.side)].filter(Boolean).join(' · ') : '';

  return (
    <aside className="info-panel glass" aria-label={t(lang, 'infoWord')}>
      <header className="info-head">
        <button className="icon-btn" onClick={onClose} aria-label={t(lang, 'closeInfo')} title={t(lang, 'closeInfo')}><Icon name="close" /></button>
      </header>

      {loading && <Skeleton lines={6} label={t(lang, 'loading')} />}
      {!loading && !s && <EmptyState compact icon="info" title={t(lang, 'noSelection')} />}

      {!loading && s && (
        <div className="info-body" key={s.id}>
          <div className="title-row">
            <div>
              <h2 className="latin-name" lang="la">{s.latin}{sideWord(lang, s)}</h2>
              {showDutch && <h2 className="dutch-name secondary" lang="nl">{s.dutch}{sideWord(lang, s)}</h2>}
              {english && <h2 className="dutch-name secondary" lang="en">{english}{sideWord(lang, s)}</h2>}
            </div>
            <div className="title-actions">
              <button className={'icon-btn' + (progress.favorites.includes(s.id) ? ' on' : '')} aria-pressed={progress.favorites.includes(s.id)} onClick={() => onToggleFavorite(s.id)} aria-label={t(lang, 'favorite')} title={t(lang, 'favorite') + ' (F)'}><Icon name="star" /></button>
              <button className={'icon-btn' + (progress.learned[s.id] ? ' on' : '')} aria-pressed={!!progress.learned[s.id]} onClick={() => onToggleLearned(s.id)} aria-label={progress.learned[s.id] ? t(lang, 'learnedWord') : t(lang, 'notLearned')} title={(progress.learned[s.id] ? t(lang, 'learnedWord') : t(lang, 'notLearned')) + ' (M)'}><Icon name="check" /></button>
              {pronunciation && (
                <button className="icon-btn" disabled={!speechAvailable() || !voicesReady || !pickLatinVoice()} onClick={() => speakLatin(s.latin)} aria-label={t(lang, 'speak')}
                  title={voicesReady && pickLatinVoice() ? `${t(lang, 'speak')} (${t(lang, 'speakApprox')})` : t(lang, 'speakNone')}><Icon name="speaker" /></button>
              )}
            </div>
          </div>

          {(s.dutchSynonyms.length > 0 || s.verification === 'UNVERIFIED') && (
            <div className="chips-row">
              {s.dutchSynonyms.map((x) => <span key={x} className="tag" title={t(lang, 'synonyms')}>{x}</span>)}
              {s.verification === 'UNVERIFIED' && <span className="tag warn" title={t(lang, 'unverifiedTip')}>{t(lang, 'unverified')}</span>}
            </div>
          )}

          <button type="button" className="chip vs-ref-open" onClick={() => openStructureFlash(s.id)}>{lang==='nl'?'Oefen deze structuur':'Practise this structure'} · Flashcards</button>
          <div className="info-tabs" role="tablist" aria-label={tt.label}>
            {visibleTabs.map((k) => (
              <button key={k} type="button" role="tab" id={'info-tab-' + k} aria-selected={activeTab === k} aria-controls="info-tabpanel" tabIndex={activeTab === k ? 0 : -1} className="info-tab" onClick={() => setTab(k)} onKeyDown={onTabKey}>{tt[k]}</button>
            ))}
          </div>

          <div role="tabpanel" id="info-tabpanel" aria-labelledby={'info-tab-' + activeTab}>
            {activeTab === 'anatomy' && (
              <>
                <p className="info-meta">{meta}</p>
                {s.descriptionSource&&<details><summary style={{cursor:'pointer',paddingBlock:10}}>{lang==='nl'?'Herkomst beschrijving':'Description source'}</summary>
                  <p>{s.descriptionSource==='template'?(lang==='nl'?'Automatisch uit modelvelden samengesteld':'Compiled from model fields'):s.descriptionSource}</p>
                  <small>{lang==='nl'?'Model en tekst kunnen verschillende licenties hebben. Zie Over Anatavio.':'Model and text licences may differ. See About Anatavio.'}</small>
                </details>}

                {s.attachments && (
                  <>
                    <Field label={t(lang, 'origin')}>{s.attachments.origin}</Field>
                    <Field label={t(lang, 'insertion')}>{s.attachments.insertion}</Field>
                    {s.attachments.action && <Field label={t(lang, 'action')}>{s.attachments.action}</Field>}
                  </>
                )}

                <div className="info-desc">
                  <Desc text={s.description[lang]} more={tt.more} less={tt.less} />
                  {s.descriptionSource === 'template' && <span className="muted small">{t(lang, 'templateText')}</span>}
                </div>

                {!s.attachments && s.articulations.length > 0 && (
                  <Disclosure id="articulations" label={t(lang, 'articulations')} preview={s.articulations.join(', ')}>
                    <ul className="plain-list">{s.articulations.map((a) => <li key={a}>{a}</li>)}</ul>
                  </Disclosure>
                )}
                {!s.attachments && s.course && <Disclosure id="course" label={t(lang, 'course')} preview={s.course}>{s.course}</Disclosure>}
                {s.innervation && <Disclosure id="innervation" label={t(lang, 'innervation')} preview={s.innervation}>{s.innervation}</Disclosure>}
                {s.bloodSupply && <Disclosure id="bloodSupply" label={t(lang, 'bloodSupply')} preview={s.bloodSupply}>{s.bloodSupply}</Disclosure>}
                {s.layer==='muscles' && <MuscleEvidence key={s.id} latin={s.latin} nl={lang==='nl'}/>}
                {boot.anatomyStandard && asHits.length > 0 && (
                  <Disclosure id="anatomyStandard" label="Anatomy Standard" preview={asHits[0].page.title}>
                    {asHits.map((h) => (
                      <div key={h.page.url} className="as-hit">
                        <strong>{h.page.title}</strong>{h.section.bodyPart ? <span className="tag">{BODY_PARTS.find((p) => p.id === h.section.bodyPart)?.[lang === 'nl' ? 'dutch' : 'english'] ?? h.section.bodyPart}</span> : null}
                        {h.section.caption && <p className="muted small">{h.section.caption}</p>}
                        <p><span lang="la">{h.term.latin}</span> – {h.term.english}</p>
                        {h.section.terms.length > 1 && <div className="chips-row">{h.section.terms.filter((x) => x !== h.term).slice(0, 8).map((x) => <span key={x.latin} className="tag" title={x.english}>{x.latin}</span>)}</div>}
                      </div>
                    ))}
                    <span className="muted small">{boot.anatomyStandard.source.attribution}</span>
                  </Disclosure>
                )}
                {s.mnemonic && (
                  <Disclosure id="mnemonic" label={t(lang, 'mnemonic')} preview={s.mnemonic}>
                    <p>{s.mnemonic}{s.mnemonicLanguage ? <span className="muted small"> [{s.mnemonicLanguage}]</span> : null}</p>
                  </Disclosure>
                )}

                {lang === 'nl' && plainNl(s) && <Disclosure id="plainNl" label="In gewone taal" preview={plainNl(s) ?? ''}>{plainNl(s)}</Disclosure>}
                <ReferenceBlock s={s} lang={lang} />
                <div className="info-name-edit"><NameEdit lang={lang} s={s} label={tt.editName} /></div>
              </>
            )}

            {activeTab === 'relations' && (
              <div className="rel-body">
                {engine && (s.layer === 'nerves' || s.layer === 'vessels') && <PathExplorer key={s.id} lang={lang} boot={boot} selected={s} engine={engine} />}
                <WikidataBlock lang={lang} structureId={s.id} isMuscle={s.layer === 'muscles'} isNerve={s.layer === 'nerves'} has={hasStructure} nameOf={nameOf} onPick={onPick} onMark={onMark} onClearMark={onClearMark} />
                <LinksBlock lang={lang} s={s} structures={index.structures} nameOf={nameOf} onPick={onPick} onMark={onMark} onClearMark={onClearMark} />
                <p className="muted small rel-empty">{t(lang, 'noData')}</p>
              </div>
            )}

            {activeTab === 'clinical' && s.clinicalNote && (
              <Field label={t(lang, 'clinical')}><p>{s.clinicalNote[lang]}</p></Field>
            )}
          </div>

          <details className="info-more info-source">
            <summary>{t(lang, 'sourceWord')}</summary>
            <div>{t(lang, 'sourceModel')}: {source === undefined ? '…' : source && (source.model || source.author || source.license)
              ? [source.model, source.author, source.license].filter(Boolean).join(' · ')
              : t(lang, 'sourceNone')}</div>
            <div>{t(lang, 'sourceText')}: {t(lang, 'sourceTextValue')}</div>
          </details>
        </div>
      )}
    </aside>
  );
}
