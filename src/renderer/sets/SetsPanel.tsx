// "Sets": the study packages per region (points 17), the learning objectives (18), clinical cases (19), the practical exam (16) and your own and shared study sets (20), in one tab of the quiz panel.
// Packages are worked out from the data (sets/packages.ts). Your own sets live on this device (sets/setStore.ts) and travel as a file or a link.
import { useMemo, useState } from 'react';
import type { Bootstrap, Structure } from '../../shared/types';
import type { QuizData } from '../../shared/quizModel';
import { SET_LIMITS, describeSet, newSetId, type Bloom, type ClinicalCase, type StudySet } from '../../shared/studySet';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { defaultExam, type ExamConfig } from '../quiz/exam';
import { readProgress } from '../quiz/QuizOverview';
import { CasePlayer } from './CasePlayer';
import { deficitCases } from './cases';
import { exerciseMode, objectiveIds } from './objectives';
import { buildPackages, statusOf, type Status, type StudyPackage } from './packages';
import { downloadSet, listSets, makeSetLink, readSetFile, readSetLink, removeSet, upsertSet, type Upsert } from './setStore';

interface Props {
  lang: Lang; boot: Bootstrap; engine: ViewerEngine; quiz: QuizData; structures: Structure[]; byId: Map<string, Structure>; active: boolean; busy: boolean;
  onPractise: (ids: string[], mode?: 'attr') => void; onExam: (ids: string[], cfg: ExamConfig) => void; onToast: (m: string) => void;
}

const BLOOM_NAME: Record<Bloom, [string, string]> = { remember: ['onthouden', 'remember'], understand: ['begrijpen', 'understand'], apply: ['toepassen', 'apply'], analyze: ['analyseren', 'analyze'] };

function Bar({ st, nl }: { st: Status; nl: boolean }) {
  const w = (n: number): string => (st.total > 0 ? Math.min(100, Math.round((100 * n) / st.total)) + '%' : '0%');
  return (
    <>
      <div className="ov-bar" role="img" aria-label={`${nl ? 'stevig' : 'solid'} ${w(st.stable)}, ${nl ? 'geleerd' : 'learned'} ${w(st.learned)}`}>
        <i className="stable" style={{ width: w(st.stable) }} /><i className="learning" style={{ width: w(Math.max(0, st.learned - st.stable)) }} />
      </div>
      <div className="muted small">{nl ? 'geleerd' : 'learned'} {st.learned}/{st.total} · {nl ? 'stevig' : 'solid'} {st.stable}{st.due > 0 ? ` · ${nl ? 'te herhalen' : 'due'} ${st.due}` : ''}</div>
    </>
  );
}

export function SetsPanel({ lang, boot, engine, quiz, structures, byId, active, busy, onPractise, onExam, onToast }: Props) {
  const nl = lang === 'nl';
  const [sets, setSets] = useState<StudySet[]>(listSets);
  const [cfg, setCfg] = useState<ExamConfig>(defaultExam());
  const [pending, setPending] = useState<StudySet | null>(null);
  const [play, setPlay] = useState<ClinicalCase | null>(null);
  const [link, setLink] = useState('');
  const [title, setTitle] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const packages = useMemo(() => buildPackages(boot, lang), [boot, lang]);
  const derived = useMemo(() => deficitCases(structures, lang), [structures, lang]);
  if (!active) return null;

  const now = Date.now();
  const progress = readProgress(boot);
  const learned = progress?.learned ?? {};
  const layerName = (id: string): string => { const l = boot.layers.find((x) => x.id === id); return l ? (nl ? l.dutch : l.english) : id; };
  const reload = (): void => setSets(listSets());
  const say = (r: Upsert): string => (r === 'added' ? (nl ? 'Set toegevoegd.' : 'Set added.') : r === 'updated' ? (nl ? 'Set bijgewerkt.' : 'Set updated.') : r === 'same' ? (nl ? 'Deze set had je al.' : 'You already have this set.')
    : r === 'older' ? (nl ? 'Je hebt al een nieuwere versie.' : 'You already have a newer version.') : r === 'full' ? (nl ? 'De bibliotheek is vol.' : 'The library is full.') : (nl ? 'Opslaan is niet gelukt.' : 'Saving did not work.'));
  const addSet = (s: StudySet): void => { onToast(say(upsertSet(s))); reload(); setPending(null); };
  const setIds = (s: StudySet): string[] => [...new Set([...s.items, ...s.objectives.flatMap((o) => objectiveIds(o, structures))])].filter((id) => byId.has(id));
  const examFor = (s: StudySet): ExamConfig => ({ ...cfg, title: s.title, ...(s.exam ?? {}) });

  const fromFile = async (f?: File): Promise<void> => {
    if (!f) return;
    const s = await readSetFile(f);
    if (!s) onToast(nl ? 'Dit bestand is geen geldige studieset.' : 'This file is not a valid study set.'); else setPending(s);
  };
  const fromLink = async (): Promise<void> => {
    const s = await readSetLink(link);
    if (!s) onToast(nl ? 'Dit is geen geldige link met een studieset.' : 'This is not a valid study set link.'); else { setPending(s); setLink(''); }
  };
  const fromFavourites = (): void => {
    const fav = progress?.favorites ?? [];
    if (fav.length === 0) { onToast(nl ? 'Je hebt nog geen favorieten.' : 'You have no favourites yet.'); return; }
    addSet({ app: 'vesalio-set', v: 1, id: newSetId(), rev: 1, title: title.trim() || (nl ? 'Mijn favorieten' : 'My favourites'), description: '', lang, author: '', license: '', created: now, items: fav.slice(0, SET_LIMITS.items), objectives: [], cases: [], exam: null });
    setTitle('');
  };
  const share = async (s: StudySet): Promise<void> => {
    const { link: l, long } = await makeSetLink(s);
    try { await navigator.clipboard.writeText(l); onToast(long ? (nl ? 'Link gekopieerd, maar lang: een bestand is betrouwbaarder.' : 'Link copied, but long: a file is more reliable.') : (nl ? 'Link gekopieerd.' : 'Link copied.')); }
    catch { window.prompt(nl ? 'Kopieer deze link' : 'Copy this link', l); }
  };

  if (play) return <div className="sets"><CasePlayer lang={lang} engine={engine} kase={play} byId={byId} onClose={() => setPlay(null)} /></div>;

  const pkgRow = (p: StudyPackage) => {
    const st = statusOf(p.structureIds, learned, quiz.srs, now);
    return (
      <details className="info-more set-pkg" key={p.id}>
        <summary><span>{p.title}</span><span className="muted small">{st.learned}/{st.total}</span></summary>
        <Bar st={st} nl={nl} />
        {p.stages.map((s) => {
          const ss = statusOf(s.ids, learned, quiz.srs, now);
          return (
            <div className="set-stage" key={s.id}>
              <span>{layerName(s.layer)} {p.stages.filter((x) => x.layer === s.layer).length > 1 ? s.part : ''}<span className="muted small"> · {ss.learned}/{ss.total}</span></span>
              <button type="button" className="chip" disabled={busy} onClick={() => onPractise(s.ids)}>{nl ? 'Oefen' : 'Practise'}</button>
            </div>
          );
        })}
        <div className="btn-row">
          <button type="button" className="chip" disabled={busy} onClick={() => onPractise(p.structureIds)}>{nl ? 'Oefen alles' : 'Practise all'}</button>
          <button type="button" className="chip" disabled={busy} onClick={() => onExam(p.structureIds, { ...cfg, title: p.title })}>{nl ? 'Examen' : 'Exam'}</button>
        </div>
      </details>
    );
  };

  const setRow = (s: StudySet) => {
    const ids = setIds(s);
    const missing = [...s.items].filter((id) => !byId.has(id)).length;
    return (
      <div className="set-item" key={s.id}>
        <div className="set-head">
          <button type="button" className="set-title" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}><strong>{s.title}</strong></button>
          <span className="muted small">{describeSet(s, nl)}</span>
        </div>
        {open === s.id && (
          <div className="set-body">
            {s.description && <p>{s.description}</p>}
            {(s.author || s.license) && <p className="muted small">{[s.author && (nl ? 'Door ' : 'By ') + s.author, s.license].filter(Boolean).join(' · ')}</p>}
            {missing > 0 && <p className="muted small">{nl ? `${missing} structuren staan niet in deze gegevensversie.` : `${missing} structures are not in this data version.`}</p>}
            <Bar st={statusOf(ids, learned, quiz.srs, now)} nl={nl} />
            <div className="btn-row">
              <button type="button" className="chip" disabled={busy || ids.length === 0} onClick={() => onPractise(ids)}>{nl ? 'Oefen' : 'Practise'}</button>
              <button type="button" className="chip" disabled={busy || ids.length === 0} onClick={() => onExam(ids, examFor(s))}>{nl ? 'Examen' : 'Exam'}</button>
              <button type="button" className="chip" onClick={() => { void share(s); }}>{nl ? 'Link kopiëren' : 'Copy link'}</button>
              <button type="button" className="chip" onClick={() => downloadSet(s)}>{nl ? 'Bestand' : 'File'}</button>
              <button type="button" className="chip" onClick={() => { removeSet(s.id); reload(); }}>{nl ? 'Verwijderen' : 'Delete'}</button>
            </div>
            {s.objectives.length > 0 && <h4>{nl ? 'Leerdoelen' : 'Learning objectives'}</h4>}
            {s.objectives.map((o) => {
              const oi = objectiveIds(o, structures).filter((id) => byId.has(id));
              const st = statusOf(oi, learned, quiz.srs, now);
              const mode = exerciseMode(o, oi, byId);
              return (
                <div className="set-obj" key={o.id}>
                  <div><span className="tag">{BLOOM_NAME[o.bloom][nl ? 0 : 1]}</span> {o.text}</div>
                  <div className="muted small">{st.stable}/{st.total} {nl ? 'stevig' : 'solid'}{mode === 'attr' ? (nl ? ' · vragen over oorsprong en functie' : ' · origin and action questions') : ''}</div>
                  <button type="button" className="chip" disabled={busy || oi.length === 0} onClick={() => onPractise(oi, mode === 'attr' ? 'attr' : undefined)}>{nl ? 'Oefen dit leerdoel' : 'Practise this objective'}</button>
                </div>
              );
            })}
            {s.cases.length > 0 && <h4>{nl ? 'Casussen' : 'Cases'}</h4>}
            {s.cases.map((c) => (
              <div className="set-case" key={c.id}>
                <span>{c.title} <span className="muted small">· {c.reviewed ? (nl ? 'nagekeken volgens de maker' : 'reviewed per the maker') : (nl ? 'niet nagekeken' : 'not reviewed')}</span></span>
                <button type="button" className="chip" onClick={() => setPlay(c)}>{nl ? 'Start' : 'Start'}</button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="sets">
      <section>
        <h4>{nl ? 'Praktijkexamen' : 'Practical exam'}</h4>
        <p className="muted small">{nl ? 'Een onderdeel licht op, je typt de naam: één poging, tijdslimiet, geen hints en geen goed of fout tot de uitslag. Kies hieronder bij een pakket of set “Examen”.' : 'A structure lights up and you type its name: one try, a time limit, no hints and no right or wrong until the result. Choose “Exam” on a package or set below.'}</p>
        <div className="set-exam">
          <label>{nl ? 'Seconden per vraag' : 'Seconds per question'}
            <select value={cfg.secondsPerStation} onChange={(e) => setCfg({ ...cfg, secondsPerStation: Number(e.target.value) })}>{[20, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label>{nl ? 'Aantal vragen' : 'Questions'}
            <select value={cfg.count} onChange={(e) => setCfg({ ...cfg, count: Number(e.target.value) })}>{[10, 20, 30, 50].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label>{nl ? 'Voldoende vanaf' : 'Pass mark'}
            <select value={cfg.passPct} onChange={(e) => setCfg({ ...cfg, passPct: Number(e.target.value) })}>{[50, 55, 60, 70, 80].map((n) => <option key={n} value={n}>{n}%</option>)}</select></label>
        </div>
      </section>

      <section>
        <h4>{nl ? 'Mijn sets' : 'My sets'}</h4>
        {sets.length === 0 && <p className="muted small">{nl ? 'Nog geen sets. Importeer er een of maak er een van je favorieten.' : 'No sets yet. Import one or make one from your favourites.'}</p>}
        {sets.map(setRow)}
        {pending && (
          <div className="set-pending" role="group" aria-label={nl ? 'Studieset importeren' : 'Import study set'}>
            <strong>{pending.title}</strong>
            <div className="muted small">{describeSet(pending, nl)}{pending.author ? ` · ${pending.author}` : ''}</div>
            {pending.cases.some((c) => !c.reviewed) && <div className="muted small">{nl ? 'Een deel van de casussen is niet als nagekeken gemarkeerd.' : 'Some cases are not marked as reviewed.'}</div>}
            <div className="btn-row">
              <button type="button" className="primary" onClick={() => addSet(pending)}>{nl ? 'Toevoegen' : 'Add'}</button>
              <button type="button" className="chip" onClick={() => setPending(null)}>{nl ? 'Annuleren' : 'Cancel'}</button>
            </div>
          </div>
        )}
        <div className="set-import">
          <label className="chip">{nl ? 'Bestand importeren' : 'Import a file'}<input type="file" accept="application/json,.json" hidden onChange={(e) => { void fromFile(e.target.files?.[0]); e.target.value = ''; }} /></label>
          <input type="text" value={link} placeholder={nl ? 'Plak een link met een studieset' : 'Paste a study set link'} aria-label={nl ? 'Link met een studieset' : 'Study set link'} onChange={(e) => setLink(e.target.value)} />
          <button type="button" className="chip" disabled={!link.trim()} onClick={() => { void fromLink(); }}>{nl ? 'Lees link' : 'Read link'}</button>
        </div>
        <div className="set-import">
          <input type="text" value={title} maxLength={80} placeholder={nl ? 'Naam voor een nieuwe set' : 'Name for a new set'} aria-label={nl ? 'Naam voor een nieuwe set' : 'Name for a new set'} onChange={(e) => setTitle(e.target.value)} />
          <button type="button" className="chip" onClick={fromFavourites}>{nl ? 'Maak van favorieten' : 'Make from favourites'}</button>
        </div>
      </section>

      <section>
        <h4>{nl ? 'Pakketten per regio' : 'Packages per region'}</h4>
        {packages.length === 0 && <p className="muted small">{nl ? 'Geen gegevens om pakketten van te maken.' : 'No data to make packages from.'}</p>}
        {packages.map(pkgRow)}
      </section>

      {derived.length > 0 && (
        <section>
          <h4>{nl ? 'Casussen uit de gegevens' : 'Cases from the data'}</h4>
          <p className="muted small">{nl ? 'Afgeleid uit welke spieren een zenuw innerveert. Niet nagekeken: om mee te oefenen, niet als bron.' : 'Derived from which muscles a nerve supplies. Not reviewed: to practise with, not as a source.'}</p>
          {derived.map((c) => (
            <div className="set-case" key={c.id}><span>{c.title}</span><button type="button" className="chip" onClick={() => setPlay(c)}>{nl ? 'Start' : 'Start'}</button></div>
          ))}
        </section>
      )}
    </div>
  );
}
