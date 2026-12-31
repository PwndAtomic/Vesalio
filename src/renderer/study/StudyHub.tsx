// Study+: spaced repetition (SM-2), weak spots, streak and daily goal, exam mode and personal notes.
// Cards are made from the data the app already has: Latin to Dutch (or English) names, and for muscles origin, insertion, action and innervation.
// Those four come from the structure itself when it has them, and otherwise from the local Wikidata muscle data (data-wikidata/muscles.json, CC0, see ../wikidata.ts): the Z-Anatomy structures carry
// little of their own, so without Wikidata there were almost no cards and the exams could not be made.
// English names come from the Anatomy Standard term lists (Latin and English side by side); where a term is not listed there, the Dutch name is used.
// Everything is kept on the device (localStorage 'osteo.study'); the backup button saves it to a file. Opens from the Extra menu or with Ctrl+Shift+L.
import './print.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Bootstrap, LayerId } from '../../shared/types';
import { useDialog } from '../ui/useDialog';
import { loadWikidata, refLabel, type WdPack, type WdRef } from '../wikidata';
import './study.css';
import { factFor } from '../data/learningFacts';

type Kind = 'name' | 'origin' | 'insertion' | 'action' | 'nerve' | 'region' | 'blood' | 'course' | 'function';
interface Card { id: string; sid: string; kind: Kind; layer: LayerId; latin: string; back: string; nameLang?: 'nl' | 'en'; source?: { name:string; url:string } }
interface CardState { ef: number; int: number; reps: number; due: number; lapses: number; seen: number; ok: number }
interface ExamRun { at: string; score: number; total: number; layer: string }
interface Store { cards: Record<string, CardState>; days: Record<string, number>; goal: number; notes: Record<string, string>; exams: ExamRun[] }
type TFn = (nl: string, en: string) => string;

const KEY = 'osteo.study';
const EMPTY: Store = { cards: {}, days: {}, goal: 20, notes: {}, exams: [] };

function loadStore(): Store {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<Store> | null;
    if (!raw) return { ...EMPTY };
    return { cards: raw.cards ?? {}, days: raw.days ?? {}, goal: Math.min(200, Math.max(5, Number(raw.goal) || 20)), notes: raw.notes ?? {}, exams: Array.isArray(raw.exams) ? raw.exams.slice(-30) : [] };
  } catch { return { ...EMPTY }; }
}
function parseBackup(text: string): Store {
  const data = JSON.parse(text);
  const record = (x: unknown): x is Record<string, unknown> =>
    !!x && typeof x === 'object' && !Array.isArray(x) &&
    Object.keys(x).every(k => !Object.prototype.hasOwnProperty.call(Object.prototype,k));
  const count = (x: unknown) => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;
  if (data?.app !== 'Vesalio-study' || data.v !== 1) throw Error('format');
  const s = data.store as Store;
  if (!s || !record(s.cards) || !record(s.days) || !record(s.notes) || !Array.isArray(s.exams)
    || !Number.isFinite(s.goal) || s.goal < 5 || s.goal > 200
    || Object.values(s.cards).some(c => !c || !Number.isFinite(c.ef) || c.ef < 1 ||
       ![c.int,c.reps,c.due,c.lapses,c.seen,c.ok].every(count) || c.ok > c.seen)
    || Object.entries(s.days).some(([k,n]) => !/^\d{4}-\d{2}-\d{2}$/.test(k) || !count(n))
    || Object.values(s.notes).some(n => typeof n !== 'string')
    || s.exams.some(e => !e || typeof e.layer !== 'string' || typeof e.at !== 'string' ||
       !Number.isFinite(Date.parse(e.at)) || !count(e.score) || !count(e.total) || e.score > e.total))
    throw Error('invalid study data');
  return s;
}

function mergeExams(runs: ExamRun[]): ExamRun[] {
  const unique = new Map(runs.map(e => [JSON.stringify([e.at,e.layer,e.score,e.total]),e] as const));
  return [...unique.values()].sort((a,b) => Date.parse(a.at)-Date.parse(b.at)).slice(-30);
}

const today = (): number => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
const dayKey = (n: number): string => new Date(n * 86400000).toISOString().slice(0, 10);
function shuffle<T>(a: T[]): T[] { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j]!, r[i]!]; } return r; }
const clean = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();

/** Latin (lower case) to English, from the Anatomy Standard term lists. */
function englishMap(boot: Bootstrap): Map<string, string> {
  const m = new Map<string, string>();
  for (const p of boot.anatomyStandard?.pages ?? []) for (const s of p.sections) for (const t of s.terms) {
    const k = clean(t.latin).toLowerCase(), v = clean(t.english);
    if (k && v && !m.has(k)) m.set(k, v);
  }
  return m;
}

/** The names of a list of Wikidata references, each once, as one answer. */
const joinRefs = (list: WdRef[]): string => clean([...new Set(list.map(refLabel))].join('; '));

function buildCards(boot: Bootstrap, nl: boolean, wd: WdPack | null): Card[] {
  const out: Card[] = [];
  const seen = new Set<string>();
  const en = nl ? new Map<string, string>() : englishMap(boot);
  for (const layer of boot.layers) {
    for (const s of layer.structures) {
      if (s.members && s.members.length > 0) continue;
      const latin = clean(s.latin);
      if (!latin) continue;
      const dutch = clean(s.dutch);
      const add = (kind: Kind, back: string, nameLang?: 'nl' | 'en', source?: Card['source']): void => {
        const id = kind + ':' + s.id;
        if (!back || seen.has(id)) return;
        seen.add(id);
        out.push({ id, sid: s.id, kind, layer: layer.id, latin, back, nameLang, source });
      };
      const english = en.get(latin.toLowerCase());
      if (!nl && english && english.toLowerCase() !== latin.toLowerCase()) add('name', english, 'en');
      else if (dutch && dutch.toLowerCase() !== latin.toLowerCase()) add('name', dutch, 'nl');
      if (s.attachments) { add('origin', clean(s.attachments.origin)); add('insertion', clean(s.attachments.insertion)); add('action', clean(s.attachments.action)); }
      add('nerve', clean(s.innervation));
      const region = boot.regions.find(r=>r.id===s.region);
      add('region', clean(region?(nl?region.dutch:region.english):s.category));
      add('blood', clean(s.bloodSupply)); add('course', clean(s.course));
      const fact=factFor(s); if(fact) add('function',fact.answer[nl?'nl':'en'],undefined,{name:'NCI SEER · '+fact.title,url:fact.url});
      const w = wd?.entries[s.id];
      if (w) { add('origin', joinRefs(w.origin)); add('insertion', joinRefs(w.insertion)); add('action', joinRefs(w.action)); add('nerve', joinRefs(w.innervatedBy)); add('blood',joinRefs(w.arterialSupply),undefined,{name:'Wikidata · CC0',url:'https://www.wikidata.org/wiki/'+w.wikidata}); }
    }
  }
  return out;
}

const kindLabel = (c: { kind: Kind; nameLang?: 'nl' | 'en' }, T: TFn): string => {
  if (c.kind === 'name') return c.nameLang === 'en' ? T('Engelse naam van', 'English name of') : T('Nederlandse naam van', 'Dutch name of');
  return ({ origin: T('Oorsprong van', 'Origin of'), insertion: T('Aanhechting van', 'Insertion of'), action: T('Werking van', 'Action of'), nerve: T('Innervatie van', 'Innervation of'), region:T('Regio van','Region of'), blood:T('Bloedvoorziening van','Blood supply of'), course:T('Verloop van','Course of'), function:T('Functie van','Function of') })[c.kind];
};

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function pickFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = () => { const f = i.files?.[0]; if (!f) { resolve(null); return; } void f.text().then(resolve, () => resolve(null)); };
    i.addEventListener('cancel', () => resolve(null));
    i.click();
  });
}

function Practice({ cards, store, update, layers, label, T }: { cards: Card[]; store: Store; update: (f: (s: Store) => Store) => void; layers: LayerId[]; label: (l: LayerId) => string; T: TFn }) {
  const [layer, setLayer] = useState<string>('all');
  const [kind, setKind] = useState<string>('all');
  const [mode, setMode] = useState<'smart' | 'weak'>('smart');
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const again = useRef(new Set<string>());
  const day = today();
  const pool = useMemo(() => cards.filter((c) => (layer === 'all' || c.layer === layer) && (kind === 'all' || c.kind === kind)), [cards, layer, kind]);
  const due = pool.filter((c) => { const s = store.cards[c.id]; return !!s && s.due <= day; }).length;
  const fresh = pool.filter((c) => !store.cards[c.id]).length;
  const weakCard = (c: Card) => {
    const s = store.cards[c.id];
    return !!s && s.lapses > 0 && (s.reps < 3 || s.ok / Math.max(1,s.seen) < .8);
  };
  const weak = pool.filter(weakCard).length;
  const remaining = Math.max(0,store.goal-(store.days[dayKey(day)]??0));
  const size = remaining ? Math.min(remaining,30) : 10;
  const planned = Math.min(size,mode==='weak'?weak:due+fresh);

  const start = (): void => {
    again.current = new Set();
    let q: Card[];
    if (mode === 'weak') q = pool.filter(weakCard).sort((a, b) => (store.cards[b.id]!.lapses - store.cards[a.id]!.lapses)).slice(0, size);
    else {
      const dueCards = pool.filter((c) => { const s = store.cards[c.id]; return !!s && s.due <= day; }).sort((a, b) => store.cards[a.id]!.due - store.cards[b.id]!.due).slice(0, size);
      q = [...dueCards, ...shuffle(pool.filter((c) => !store.cards[c.id])).slice(0, Math.max(0,size-dueCards.length))];
    }
    setQueue(q); setI(0); setShown(false);
  };

  const grade = (q: 1 | 3 | 4 | 5): void => {
    if (!queue) return;
    const c = queue[i]!;
    update((s) => {
      const cur = s.cards[c.id] ?? { ef: 2.5, int: 0, reps: 0, due: day, lapses: 0, seen: 0, ok: 0 };
      const n: CardState = { ...cur, seen: cur.seen + 1 };
      if (q < 3) { n.reps = 0; n.int = 1; n.lapses = cur.lapses + 1; n.due = day; }
      else {
        n.ok = cur.ok + 1; n.reps = cur.reps + 1;
        n.int = Math.max(1, n.reps === 1 ? 1 : n.reps === 2 ? 4 : Math.round(cur.int * cur.ef * (q === 3 ? 0.8 : q === 5 ? 1.3 : 1)));
        n.due = day + n.int;
      }
      n.ef = Math.max(1.3, cur.ef + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
      const k = dayKey(day);
      return { ...s, cards: { ...s.cards, [c.id]: n }, days: { ...s.days, [k]: (s.days[k] ?? 0) + 1 } };
    });
    if (q < 3 && !again.current.has(c.id)) { again.current.add(c.id); setQueue([...queue, c]); }
    setI(i + 1); setShown(false);
  };

  if (queue && i < queue.length) {
    const c = queue[i]!;
    return (
      <div className="sh-card-wrap">
        <div className="sh-progress">{i + 1} / {queue.length}<span>{label(c.layer)}</span></div>
        <div className="sh-card">
          <div className="sh-prompt">{kindLabel(c, T)}</div>
          <div className="sh-latin">{c.latin}</div>
          {shown ? <div className="sh-back">{c.back}{c.source&&<p className="muted small"><a href={c.source.url} target="_blank" rel="noopener noreferrer">{c.source.name}</a></p>}</div> : <button className="primary" onClick={() => setShown(true)}>{T('Toon antwoord', 'Show answer')}</button>}
        </div>
        {shown && (
          <div className="sh-grades">
            <button className="chip sh-bad" onClick={() => grade(1)}>{T('Opnieuw', 'Again')}</button>
            <button className="chip" onClick={() => grade(3)}>{T('Moeilijk', 'Hard')}</button>
            <button className="chip" onClick={() => grade(4)}>{T('Goed', 'Good')}</button>
            <button className="chip sh-good" onClick={() => grade(5)}>{T('Makkelijk', 'Easy')}</button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="sh-pane">
      {queue && <p className="sh-done">{queue.length === 0 ? T('Niets te oefenen met deze keuze.', 'Nothing to practise with this choice.') : T('Klaar! ' + queue.length + ' kaarten gedaan.', 'Done! ' + queue.length + ' cards finished.')}</p>}
      <div className="sh-row">
        <label>{T('Laag', 'Layer')}<select value={layer} onChange={(e) => setLayer(e.target.value)}><option value="all">{T('Alles', 'All')}</option>{layers.map((l) => <option key={l} value={l}>{label(l)}</option>)}</select></label>
        <label>{T('Soort', 'Type')}<select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="all">{T('Alles', 'All')}</option><option value="name">{T('Namen', 'Names')}</option><option value="origin">{T('Oorsprong', 'Origin')}</option>
          <option value="insertion">{T('Aanhechting', 'Insertion')}</option><option value="action">{T('Werking', 'Action')}</option><option value="nerve">{T('Innervatie', 'Innervation')}</option><option value="region">{T('Regio','Region')}</option><option value="blood">{T('Bloedvoorziening','Blood supply')}</option><option value="course">{T('Verloop','Course')}</option><option value="function">{T('Functie','Function')}</option></select></label>
        <label>{T('Wat', 'Mode')}<select value={mode} onChange={(e) => setMode(e.target.value as 'smart' | 'weak')}><option value="smart">{T('Slim herhalen', 'Smart review')}</option><option value="weak">{T('Zwakke plekken', 'Weak spots')}</option></select></label>
      </div>
      <p className="sh-stats"><b>{pool.length}</b> {T('kaarten', 'cards')} · <b>{due}</b> {T('te herhalen', 'due')} · <b>{fresh}</b> {T('nieuw', 'new')} · <b>{weak}</b> {T('zwak', 'weak')}</p>
      {pool.length === 0 && <p className="sh-note">{T('Er zijn geen kaarten voor deze keuze. Kies een andere laag of een ander kaarttype.', 'There are no cards for this choice. Choose another layer or card type.')}</p>}
      <p className="sh-note" role="status">{remaining?T('Nog '+remaining+' tot je dagdoel.','Only '+remaining+' left for today’s goal.'):T('Dagdoel bereikt. Extra oefenen kan altijd.','Daily goal met. Extra practice is optional.')}</p>
      {planned>0?<button className="primary" onClick={start}>{T('Oefen','Practise')} · {planned} · ~{Math.ceil(planned/3)} min</button>: <p>{T('Geen kaarten gepland voor deze keuze.','No cards scheduled for this selection.')}</p>}
    </div>
  );
}

function Overview({ cards, store, update, label, T, onBackup }: { cards: Card[]; store: Store; update: (f: (s: Store) => Store) => void; label: (l: LayerId) => string; T: TFn; onBackup: (restore: boolean) => void }) {
  const day = today();
  let d = day;
  if (!store.days[dayKey(d)]) d--;
  let streak = 0;
  while ((store.days[dayKey(d)] ?? 0) > 0) { streak++; d--; }
  const doneToday = store.days[dayKey(day)] ?? 0;
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  let seen = 0, ok = 0;
  const per = new Map<LayerId, { seen: number; ok: number }>();
  for (const [id, s] of Object.entries(store.cards)) {
    seen += s.seen; ok += s.ok;
    const c = byId.get(id);
    if (!c) continue;
    const p = per.get(c.layer) ?? { seen: 0, ok: 0 };
    p.seen += s.seen; p.ok += s.ok; per.set(c.layer, p);
  }
  const weakest = Object.entries(store.cards).filter(([, s]) => s.lapses > 0).sort((a, b) => b[1].lapses - a[1].lapses).slice(0, 10).map(([id, s]) => ({ c: byId.get(id), s })).filter((x) => !!x.c);
  const pct = (a: number, b: number): number => (b ? Math.round((a / b) * 100) : 0);
  return (
    <div className="sh-pane">
      <div className="sh-tiles">
        <div><b>{streak}</b><span>{T('dagen op rij', 'day streak')}</span></div>
        <div><b>{doneToday}/{store.goal}</b><span>{T('vandaag', 'today')}</span></div>
        <div><b>{pct(ok, seen)}%</b><span>{T('goed', 'correct')}</span></div>
        <div><b>{Object.keys(store.cards).length}</b><span>{T('kaarten geleerd', 'cards learned')}</span></div>
      </div>
      <div className="sh-bar"><i style={{ width: Math.min(100, pct(doneToday, store.goal)) + '%' }} /></div>
      <label className="sh-goal">{T('Dagdoel (kaarten)', 'Daily goal (cards)')}<input type="number" min={5} max={200} value={store.goal} onChange={(e) => update((s) => ({ ...s, goal: Math.min(200, Math.max(5, Number(e.target.value) || 20)) }))} /></label>
      <h4>{T('Per laag', 'By layer')}</h4>
      <ul className="sh-list">{[...per.entries()].map(([l, p]) => <li key={l}><span>{label(l)}</span><b>{pct(p.ok, p.seen)}%</b></li>)}{per.size === 0 && <li><span>{T('Nog geen oefeningen.', 'No practice yet.')}</span></li>}</ul>
      <h4>{T('Zwakste kaarten', 'Weakest cards')}</h4>
      <ul className="sh-list">{weakest.map(({ c, s }) => <li key={c!.id}><span>{c!.latin} <em>{kindLabel(c!, T)}</em></span><b>{s.lapses}×</b></li>)}{weakest.length === 0 && <li><span>{T('Geen fouten tot nu toe.', 'No mistakes so far.')}</span></li>}</ul>
      {store.exams.length > 0 && (<><h4>{T('Laatste toetsen', 'Recent exams')}</h4><ul className="sh-list">{store.exams.slice(-5).reverse().map((x, k) => <li key={k}><span>{x.at.slice(0, 10)} · {x.layer}</span><b>{x.score}/{x.total}</b></li>)}</ul></>)}
      <button className="chip" onClick={()=>{
        const report=document.createElement('section');report.id='vesalio-study-print';
        const line=(tag:string,v:string)=>{const el=document.createElement(tag);el.textContent=v;report.append(el);};
        line('h1','Vesalio · '+T('Studievoortgang','Study progress'));
        line('p',dayKey(day)+' · '+doneToday+'/'+store.goal+' · '+streak+' '+T('dagen','days'));
        line('h2',T('Per laag','By layer'));
        for(const [id,row] of per)line('p',label(id)+' · '+row.ok+' / '+row.seen);
        line('h2',T('Toetsen','Exams'));
        for(const exam of store.exams)line('p',exam.at.slice(0,10)+' · '+exam.layer+' · '+exam.score+'/'+exam.total);
        line('h2',T('Laatste 30 dagen','Last 30 days'));
        for(let d=day;d>day-30;d--)line('p',dayKey(d)+' · '+(store.days[dayKey(d)]||0));
        document.body.append(report);
        const remove=()=>report.remove();
        window.addEventListener('afterprint',remove,{once:true});
        try{window.print();}finally{window.setTimeout(remove,120000);}
      }}>{T('Afdrukken / PDF','Print / PDF')}</button>
      <button className="chip" onClick={()=>onBackup(false)}>{T('Back-up opslaan', 'Save backup')}</button>
      {typeof navigator.share==='function'&&<button className="chip" onClick={async()=>{
        const file=new File([JSON.stringify({app:'Vesalio-study',v:1,store})],'Vesalio-study.json',{type:'application/json'});
        try{
          if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'Vesalio'});
          else onBackup(false);
        }catch(e){if((e as Error).name!=='AbortError')onBackup(false);}
      }}>{T('Deel back-up inclusief notities','Share backup including notes')}</button>}
      <button className="chip" onClick={()=>onBackup(true)}>{T('Back-up terugzetten', 'Restore backup')}</button>
    </div>
  );
}

interface Q { card: Card; options: string[]; answer: number; picked: number | null }
function Exam({ cards, update, layers, label, T }: { cards: Card[]; update: (f: (s: Store) => Store) => void; layers: LayerId[]; label: (l: LayerId) => string; T: TFn }) {
  const [layer, setLayer] = useState<string>('all');
  const [n, setN] = useState(20);
  const [qs, setQs] = useState<Q[] | null>(null);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(0);
  const [seconds,setSeconds] = useState(30);
  const deadline = useRef(0);
  const submitted = useRef(false);
  const [finished, setFinished] = useState(false);
  const [empty, setEmpty] = useState(false);
  const finish = (list: Q[], layerName: string): void => {
    if (submitted.current) return;
    submitted.current = true;
    setFinished(true);
    if (list.length === 0) return;
    const score = list.filter((q) => q.picked === q.answer).length;
    update((s) => ({ ...s, exams: [...s.exams, { at: new Date().toISOString(), score, total: list.length, layer: layerName }].slice(-30) }));
  };
  useEffect(() => {
    if (!qs || finished) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((deadline.current-Date.now())/1000)));
    tick();
    const t = window.setInterval(tick, 250);
    return () => window.clearInterval(t);
  }, [qs, finished]);
  useEffect(() => { if (qs && !finished && left <= 0) finish(qs, layer === 'all' ? T('alles', 'all') : label(layer as LayerId)); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = (): void => {
    const pool = cards.filter((c) => layer === 'all' || c.layer === layer);
    const byKind = new Map<Kind, Card[]>();
    const mixed = shuffle(pool);
    for (const c of mixed) { const a = byKind.get(c.kind); if (a) a.push(c); else byKind.set(c.kind, [c]); }
    const list: Q[] = [];
    for (const card of mixed) {
      if (list.length >= n) break;
      const same = byKind.get(card.kind) ?? [];
      const off = same.length ? Math.floor(Math.random() * same.length) : 0;
      const wrong: string[] = [];
      for (let t = 0; t < same.length && wrong.length < 3; t++) {
        const c = same[(off + t) % same.length]!;
        if (c.id !== card.id && c.back !== card.back && !wrong.includes(c.back)) wrong.push(c.back);
      }
      if (wrong.length < 2) continue;
      const options = shuffle([card.back, ...wrong]);
      list.push({ card, options, answer: options.indexOf(card.back), picked: null });
    }
    if (list.length === 0) { setQs(null); setEmpty(true); return; }
    setEmpty(false); setQs(list); setI(0); setFinished(false); submitted.current=false; deadline.current=Date.now()+list.length*seconds*1000; setLeft(list.length * seconds);
  };
  const pick = (k: number): void => {
    if (!qs || finished) return;
    if (Date.now() >= deadline.current) { finish(qs,layer === 'all' ? T('alles','all') : label(layer as LayerId)); return; }
    const next = qs.map((q, j) => (j === i ? { ...q, picked: k } : q));
    setQs(next);
    if (i + 1 >= next.length) finish(next, layer === 'all' ? T('alles', 'all') : label(layer as LayerId)); else setI(i + 1);
  };
  if (qs && !finished && qs[i]) {
    const q = qs[i]!;
    return (
      <div className="sh-card-wrap">
        <div className="sh-progress">{i + 1} / {qs.length}<span>{Math.floor(Math.max(0, left) / 60)}:{String(Math.max(0, left) % 60).padStart(2, '0')}</span></div>
        <div className="sh-card"><div className="sh-prompt">{kindLabel(q.card, T)}</div><div className="sh-latin">{q.card.latin}</div></div>
        <div className="sh-options">{q.options.map((o, k) => <button key={k} className="chip" onClick={() => pick(k)}>{o}</button>)}</div>
      </div>
    );
  }
  if (qs && finished) {
    const score = qs.filter((q) => q.picked === q.answer).length;
    return (
      <div className="sh-pane">
        <p className="sh-done">{T('Score', 'Score')}: {score} / {qs.length} ({qs.length ? Math.round((score / qs.length) * 100) : 0}%)</p>
        <h4>{T('Fout of niet beantwoord', 'Wrong or unanswered')}</h4>
        <ul className="sh-list">{qs.filter((q) => q.picked !== q.answer).map((q) => <li key={q.card.id}><span>{q.card.latin} <em>{kindLabel(q.card, T)}</em><br/>{T('Jouw antwoord','Your answer')} · {q.picked===null?T('Geen','None'):q.options[q.picked]}</span><b>{q.card.back}</b></li>)}</ul>
        {score<qs.length&&<button className="chip" onClick={()=>{
          const missed=shuffle(qs.filter(q=>q.picked!==q.answer)).map(q=>{
            const options=shuffle([...q.options]);
            return {...q,options,answer:options.indexOf(q.card.back),picked:null};
          });
          submitted.current=false;
          deadline.current=Date.now()+missed.length*seconds*1000;
          setQs(missed);setI(0);setLeft(missed.length*seconds);setFinished(false);
        }}>{T('Herhaal gemiste vragen','Retry missed questions')} ({qs.length-score})</button>}
        <button className="primary" onClick={() => setQs(null)}>{T('Opnieuw', 'Again')}</button>
      </div>
    );
  }
  return (
    <div className="sh-pane">
      <p className="sh-note">{T('Meerkeuzetoets zonder hints. Kies je tijd per vraag.', 'Multiple-choice test without hints. Choose your time per question.')}</p>
      <p className="sh-stats"><b>{cards.filter((c) => layer === 'all' || c.layer === layer).length}</b> {T('kaarten beschikbaar', 'cards available')}</p>
      {empty && <p className="sh-done" role="alert">{T('Te weinig kaarten voor een toets met deze keuze. Kies "Alles" bij Laag.', 'Not enough cards for an exam with this choice. Pick "All" for Layer.')}</p>}
      <div className="sh-row">
        <label>{T('Laag', 'Layer')}<select value={layer} onChange={(e) => setLayer(e.target.value)}><option value="all">{T('Alles', 'All')}</option>{layers.map((l) => <option key={l} value={l}>{label(l)}</option>)}</select></label>
        <label>{T('Tijd per vraag','Time per question')}<select value={seconds} onChange={e=>setSeconds(Number(e.target.value))}>{[30,45,60,90].map(t=><option key={t} value={t}>{t} s</option>)}</select></label>
        <label>{T('Vragen', 'Questions')}<select value={n} onChange={(e) => setN(Number(e.target.value))}><option value={10}>10</option><option value={20}>20</option><option value={40}>40</option></select></label>
      </div>
      <button className="primary" onClick={start}>{T('Start toets', 'Start exam')}</button>
    </div>
  );
}

function Notes({ boot, store, update, T }: { boot: Bootstrap; store: Store; update: (f: (s: Store) => Store) => void; T: TFn }) {
  const all = useMemo(() => boot.layers.flatMap((l) => l.structures.filter((s) => !(s.members && s.members.length)).map((s) => ({ id: s.id, latin: s.latin, dutch: s.dutch }))), [boot]);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [text, setText] = useState('');
  const hits = useMemo(() => {
    const k = q.trim().toLowerCase();
    if (!k) return all.filter((s) => store.notes[s.id]).slice(0, 30);
    return all.filter((s) => (s.latin + ' ' + s.dutch).toLowerCase().includes(k)).slice(0, 30);
  }, [q, all, store.notes]);
  const choose = (id: string): void => { setSel(id); setText(store.notes[id] ?? ''); };
  const save = (): void => { if (!sel) return; update((s) => { const notes = { ...s.notes }; if (text.trim()) notes[sel] = text.trim().slice(0, 2000); else delete notes[sel]; return { ...s, notes }; }); };
  const name = all.find((s) => s.id === sel);
  return (
    <div className="sh-pane">
      <input className="sh-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T('Zoek een structuur…', 'Search a structure…')} />
      <ul className="sh-list sh-pick">{hits.map((s) => <li key={s.id}><button className={'chip' + (sel === s.id ? ' selected' : '')} onClick={() => choose(s.id)}>{s.latin}{s.dutch && s.dutch.toLowerCase() !== s.latin.toLowerCase() ? ' · ' + s.dutch : ''}{store.notes[s.id] ? ' ✎' : ''}</button></li>)}{hits.length === 0 && <li><span>{q ? T('Niets gevonden.', 'Nothing found.') : T('Nog geen notities. Zoek een structuur.', 'No notes yet. Search a structure.')}</span></li>}</ul>
      {name && (<>
        <h4>{name.latin}</h4>
        <textarea className="sh-text" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={T('Jouw notitie…', 'Your note…')} />
        <button className="primary" onClick={save}>{T('Opslaan', 'Save')}</button>
      </>)}
    </div>
  );
}

function StudyHub({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onClose);
  const nl = (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
  const T: TFn = (a, b) => (nl ? a : b);
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [wd, setWd] = useState<WdPack | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<'practice' | 'overview' | 'exam' | 'notes'>('practice');
  const [store, setStore] = useState<Store>(loadStore);
  const [msg, setMsg] = useState('');
  useEffect(() => { void window.osteo.bootstrap().then(setBoot).catch(() => setFailed(true)); }, []);
  useEffect(() => { let alive = true; void loadWikidata().then((p) => { if (alive) setWd(p); }); return () => { alive = false; }; }, []);
  const cards = useMemo(() => (boot ? buildCards(boot, nl, wd) : []), [boot, nl, wd]);
  const layers = useMemo(() => [...new Set(cards.map((c) => c.layer))], [cards]);
  const label = (l: LayerId): string => { const x = boot?.layers.find((y) => y.id === l); return x ? (nl ? x.dutch : x.english) : l; };
  const [unsaved, setUnsaved] = useState(false);
  const lastSaved = useRef(store);
  const update = (f: (s: Store) => Store): void => setStore(f);
  useEffect(() => {
    if (store === lastSaved.current) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
      lastSaved.current = store;
      setUnsaved(false);
    } catch { setUnsaved(true); }
  }, [store]);

  const backup = async (restore: boolean): Promise<void> => {
    if (!restore) { 
      setMsg('');
      download(JSON.stringify({ app: 'Vesalio-study', v: 1, store }, null, 1), 'Vesalio-studie-' + dayKey(today()) + '.json');
      setMsg(T('Back-up opgeslagen.', 'Backup saved.'));
      return;
    }
    const text = await pickFile();
    if (!text) return;
    try {
      const p = parseBackup(text);
      if(!window.confirm(T('Voeg deze voortgang samen met dit toestel? Lokale notities hebben voorrang.','Merge progress into this device? Local notes take priority.')))return;
      update((s) => {
        const cardsM = { ...s.cards };
        for (const [id, c] of Object.entries(p.cards ?? {})) if (!cardsM[id] || c.seen > cardsM[id]!.seen) cardsM[id] = c;
        const days = { ...s.days };
        for (const [k, v] of Object.entries(p.days ?? {})) days[k] = Math.max(days[k] ?? 0, v);
        return { ...s, cards: cardsM, days, notes: { ...(p.notes ?? {}), ...s.notes }, goal: Object.keys(s.cards).length ? s.goal : p.goal, exams: mergeExams([...s.exams, ...p.exams]) };
      });
      setMsg(T('Back-up teruggezet.', 'Backup restored.'));
    } catch { setMsg(T('Dit is geen geldig back-upbestand.', 'This is not a valid backup file.')); }
  };

  const tabs: ['practice' | 'overview' | 'exam' | 'notes', string][] = [['practice', T('Oefenen', 'Practise')], ['overview', T('Overzicht', 'Progress')], ['exam', T('Toets', 'Exam')], ['notes', T('Notities', 'Notes')]];
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div ref={ref} className="modal glass wide sh-modal" role="dialog" aria-modal="true" aria-labelledby="sh-title" onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-head"><h3 id="sh-title">Study+</h3><button className="icon-btn" onClick={onClose} aria-label={T('Sluiten', 'Close')}>×</button></header>
        <div className="tabs" role="tablist">{tabs.map(([id, text]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'selected' : ''} onClick={() => setTab(id)}>{text}</button>)}</div>
        <div className="sh-body">
          {failed && <p className="sh-note">{T('De gegevens konden niet worden geladen.', 'The data could not be loaded.')}</p>}
          {!boot && !failed && <p className="sh-note">{T('Laden…', 'Loading…')}</p>}
          {boot && tab === 'practice' && <Practice cards={cards} store={store} update={update} layers={layers} label={label} T={T} />}
          {boot && tab === 'overview' && <Overview cards={cards} store={store} update={update} label={label} T={T} onBackup={restore => { void backup(restore); }} />}
          {boot && tab === 'exam' && <Exam cards={cards} update={update} layers={layers} label={label} T={T} />}
          {boot && tab === 'notes' && <Notes boot={boot} store={store} update={update} T={T} />}
          {unsaved && <div role="alert">{T('Opslaan mislukt. Bewaar je voortgang voor je sluit.', 'Storage failed. Back up your progress before closing.')} <button className="chip" onClick={()=>void backup(false)}>{T('Download back-up','Download backup')}</button></div>}
          {msg && <p className="sh-note" role="status">{msg}</p>}
        </div>
      </div>
    </div>
  );
}

function Host() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = (): void => setOpen(true);
    const key = (e: KeyboardEvent): void => { if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') { e.preventDefault(); setOpen(true); } };
    window.addEventListener('vesalio:study', on);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('vesalio:study', on); window.removeEventListener('keydown', key); };
  }, []);
  return open ? <StudyHub onClose={() => setOpen(false)} /> : null;
}

/** Study+ has no button of its own: it opens from the Extra menu (extras/extras.tsx) and with Ctrl+Shift+L. */
export function mountStudyHub(): void {
  const el = document.createElement('div');
  el.id = 'study-root';
  document.body.appendChild(el);
  createRoot(el).render(<Host />);
}
