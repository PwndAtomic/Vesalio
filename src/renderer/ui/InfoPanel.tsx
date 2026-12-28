// Info panel: what the data knows about the selected structure, with favorites, learned tracker and pronunciation. CALM version: it shows little at first and the rest on request.
// Three tabs: anatomy (names, one meta line, attachments of a muscle, description), relations (Wikidata data, connections between bones, joints, ligaments, muscles and nerves) and clinical.
// Behind "More details" (remembered, localStorage osteo.ui.infoMore): innervation, blood supply, articulations, course, Anatomy Standard, mnemonic, the box for the Dutch name. Behind "Source": the model and text sources.
// Empty fields ("no data") are not shown at all. The header has no title text, only the close button (the panel has an accessible name already).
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
import '../ui-extras.css';

interface Props {
  lang: Lang;
  boot: Bootstrap;
  selectionId: string | null;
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
  nl: { anatomy: 'Anatomie', relations: 'Relaties', clinical: 'Kliniek', label: 'Onderdelen van de informatie', more: 'Meer details' },
  en: { anatomy: 'Anatomy', relations: 'Relations', clinical: 'Clinical', label: 'Parts of the information', more: 'More details' },
};

const MORE_KEY = 'osteo.ui.infoMore';
const readMore = (): boolean => { try { return localStorage.getItem(MORE_KEY) === '1'; } catch { return false; } };
const writeMore = (v: boolean): void => { try { localStorage.setItem(MORE_KEY, v ? '1' : '0'); } catch { /* storage not available: kept for this session only */ } };

const sideWord = (lang: Lang, s: Structure): string => (s.side === 'midline' ? '' : ` (${t(lang, s.side)})`);

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <section className="field"><h4>{label}</h4><div className="field-body">{children}</div></section>;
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

export function InfoPanel({ lang, boot, selectionId, nameDisplay, pronunciation, voicesReady, progress, loading, onToggleFavorite, onToggleLearned, onClose, onPick, onMark, onClearMark }: Props) {
  const index = useMemo(() => new AnatomyIndex(boot), [boot]);
  const asIndex = useMemo(() => buildAsIndex(boot.anatomyStandard), [boot]);
  // the chosen tab stays when another structure is selected
  const [tab, setTab] = useState<Tab>('anatomy');
  const [more, setMore] = useState<boolean>(readMore);
  const tt = lang === 'nl' ? TAB_TEXT.nl : TAB_TEXT.en;
  const s = selectionId ? index.structures.get(selectionId) : undefined;
  const layer = s ? boot.layers.find((l) => l.id === s.layer) : undefined;
  const source = useModelSource(layer);
  const region = s ? index.regions.get(s.region) : undefined;
  // The Latin name is always shown. Below it: the Dutch name (Latin + Dutch), the English name from the Anatomy Standard term lists (Latin + English), or nothing (Latin only).
  const showDutch = !!s && (nameDisplay === 'both' || nameDisplay === 'dutch') && s.dutch !== s.latin;
  const english = s && nameDisplay === 'english' ? (asHitsFor(asIndex, s.latin)[0]?.term.english ?? '') : '';
  // names and presence of the structures that the nerve/muscle blocks link to
  const hasStructure = (id: string): boolean => index.structures.has(id);
  const nameOf = (id: string): string => { const x = index.structures.get(id); return x ? x.latin + sideWord(lang, x) : id; };
  const onTabKey = (e: React.KeyboardEvent): void => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    setTab(next);
    document.getElementById('info-tab-' + next)?.focus();
  };
  const toggleMore = (open: boolean): void => { setMore(open); writeMore(open); };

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

          <div className="info-tabs" role="tablist" aria-label={tt.label}>
            {TABS.map((k) => (
              <button key={k} type="button" role="tab" id={'info-tab-' + k} aria-selected={tab === k} aria-controls="info-tabpanel" tabIndex={tab === k ? 0 : -1} className="info-tab" onClick={() => setTab(k)} onKeyDown={onTabKey}>{tt[k]}</button>
            ))}
          </div>

          <div role="tabpanel" id="info-tabpanel" aria-labelledby={'info-tab-' + tab}>
            {tab === 'anatomy' && (
              <>
                <p className="info-meta">{meta}</p>

                {s.attachments && (
                  <>
                    <Field label={t(lang, 'origin')}>{s.attachments.origin}</Field>
                    <Field label={t(lang, 'insertion')}>{s.attachments.insertion}</Field>
                    {s.attachments.action && <Field label={t(lang, 'action')}>{s.attachments.action}</Field>}
                  </>
                )}

                <div className="info-desc">
                  <p>{s.description[lang]}</p>
                  {s.descriptionSource === 'template' && <span className="muted small">{t(lang, 'templateText')}</span>}
                </div>

                <details className="info-more" open={more} onToggle={(e) => toggleMore((e.currentTarget as HTMLDetailsElement).open)}>
                  <summary>{tt.more}</summary>
                  {s.attachments ? (
                    <>
                      {s.innervation && <Field label={t(lang, 'innervation')}>{s.innervation}</Field>}
                      {s.bloodSupply && <Field label={t(lang, 'bloodSupply')}>{s.bloodSupply}</Field>}
                    </>
                  ) : (
                    <>
                      {s.articulations.length > 0 && <Field label={t(lang, 'articulations')}><ul className="plain-list">{s.articulations.map((a) => <li key={a}>{a}</li>)}</ul></Field>}
                      {s.course && <Field label={t(lang, 'course')}>{s.course}</Field>}
                      {s.innervation && <Field label={t(lang, 'innervation')}>{s.innervation}</Field>}
                      {s.bloodSupply && <Field label={t(lang, 'bloodSupply')}>{s.bloodSupply}</Field>}
                    </>
                  )}
                  {boot.anatomyStandard && asHits.length > 0 && (
                    <Field label="Anatomy Standard">
                      {asHits.map((h) => (
                        <div key={h.page.url} className="as-hit">
                          <strong>{h.page.title}</strong>{h.section.bodyPart ? <span className="tag">{BODY_PARTS.find((p) => p.id === h.section.bodyPart)?.[lang === 'nl' ? 'dutch' : 'english'] ?? h.section.bodyPart}</span> : null}
                          {h.section.caption && <p className="muted small">{h.section.caption}</p>}
                          <p><span lang="la">{h.term.latin}</span> – {h.term.english}</p>
                          {h.section.terms.length > 1 && <div className="chips-row">{h.section.terms.filter((x) => x !== h.term).slice(0, 8).map((x) => <span key={x.latin} className="tag" title={x.english}>{x.latin}</span>)}</div>}
                        </div>
                      ))}
                      <span className="muted small">{boot.anatomyStandard.source.attribution}</span>
                    </Field>
                  )}
                  {s.mnemonic && <Field label={t(lang, 'mnemonic')}><p>{s.mnemonic}{s.mnemonicLanguage ? <span className="muted small"> [{s.mnemonicLanguage}]</span> : null}</p></Field>}
                  <DutchNameEditor lang={lang} s={s} key={s.id} />

          {lang === 'nl' && plainNl(s) && <Field label="In gewone taal">{plainNl(s)}</Field>}
                </details>
              </>
            )}

            {tab === 'relations' && (
              <div className="rel-body">
                <WikidataBlock lang={lang} structureId={s.id} isMuscle={s.layer === 'muscles'} isNerve={s.layer === 'nerves'} has={hasStructure} nameOf={nameOf} onPick={onPick} onMark={onMark} onClearMark={onClearMark} />
                <LinksBlock lang={lang} s={s} structures={index.structures} nameOf={nameOf} onPick={onPick} onMark={onMark} onClearMark={onClearMark} />
                <p className="muted small rel-empty">{t(lang, 'noData')}</p>
              </div>
            )}

            {tab === 'clinical' && (
              <Field label={t(lang, 'clinical')}>{s.clinicalNote ? <p>{s.clinicalNote[lang]}</p> : <span className="muted">{t(lang, 'noData')}</span>}</Field>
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
