// Pure quiz data model: settings, questions, results, persistence validation and statistics. No DOM, no Electron.
import type { Difficulty, LayerId } from './types';

export type QuizKind = 'type' | 'click' | 'choice';
export type AnswerLang = 'latin' | 'dutch' | 'both';
export type AttrField = 'origin' | 'insertion' | 'action' | 'innervation';
export type Outcome = 'correct' | 'wrong' | 'skipped' | 'timeout';

export const QUIZ_LAYERS: LayerId[] = ['skeleton', 'joints', 'ligaments', 'muscles', 'nerves', 'vessels', 'organs'];
export const ATTR_FIELDS: AttrField[] = ['origin', 'insertion', 'action', 'innervation'];
export const COUNTS = [10, 20, 50, 'all'] as const;
export type QuizCount = (typeof COUNTS)[number];

export interface QuizSettings {
  layers: LayerId[];              // one layer, or several for a mix
  lang: AnswerLang;               // language of the names asked and accepted ("both": either language is accepted)
  difficulty: Difficulty;
  region: string;                 // 'all' or a region id
  count: QuizCount;               // 'all' = every structure of the selection
  types: { type: boolean; click: boolean; attributes: boolean };
  timed: boolean;
  seconds: number;                // time per question in timed mode
  weakSpots: boolean;             // favour structures that were answered badly before
}

export interface Question {
  n: number;
  kind: QuizKind;
  structureId: string;
  attr?: AttrField;               // for kind 'choice': which muscle property is asked
  options?: string[];             // for kind 'choice'
  correctIndex?: number;
}

export interface AnswerRecord {
  structureId: string;
  kind: QuizKind;
  attr?: AttrField;
  outcome: Outcome;
  given: string | null;
  hints: number;
  attempts: number;
  ms: number;
  points: number;
}

export interface SessionResult {
  id: string;
  startedAt: number;
  endedAt: number;
  bucket: string;                 // layers|region|language: progress is kept per bucket
  layers: LayerId[];
  region: string;
  lang: AnswerLang;
  difficulty: Difficulty;
  timed: boolean;
  asked: number;
  correct: number;
  points: number;
  bestStreak: number;
  endStreak: number;
  records: AnswerRecord[];
}

export interface ActiveSnapshot {
  settings: QuizSettings;
  questions: Question[];
  records: AnswerRecord[];
  index: number;
  startedAt: number;
  streak: number;
  bestStreak: number;
}

export interface SrsCard { ease: number; interval: number; reps: number; lapses: number; due: number }

export interface QuizData {
  version: 1;
  sessions: SessionResult[];
  active: ActiveSnapshot | null;
  lastSettings: QuizSettings | null;
  srs: Record<string, SrsCard>;   // flashcards: independent review state per identification or factual card
}

export const MAX_SESSIONS = 200;
export const defaultQuizData = (): QuizData => ({ version: 1, sessions: [], active: null, lastSettings: null, srs: {} });
export const defaultQuizSettings = (): QuizSettings => ({
  layers: ['skeleton'], lang: 'latin', difficulty: 'expert', region: 'all', count: 10,
  types: { type: true, click: true, attributes: false }, timed: false, seconds: 20, weakSpots: false,
});

export const bucketKey = (layers: LayerId[], region: string, lang: AnswerLang): string => `${[...layers].sort().join('+')}|${region}|${lang}`;

// ---------------------------------------------------------------- validation

const ID_RE = /^[A-Za-z0-9._@-]{1,200}$/;
const num = (v: unknown, lo: number, hi: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : d);
const DIFFS = ['beginner', 'intermediate', 'expert'] as const;
const LANGS = ['latin', 'dutch', 'both'] as const;
const KINDS = ['type', 'click', 'choice'] as const;
const OUTCOMES = ['correct', 'wrong', 'skipped', 'timeout'] as const;

export function sanitizeSettings(raw: unknown): QuizSettings {
  const d = defaultQuizSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const layers = Array.isArray(r.layers) ? [...new Set(r.layers.filter((l): l is LayerId => typeof l === 'string' && (QUIZ_LAYERS as string[]).includes(l)))] : [];
  const t = (r.types && typeof r.types === 'object' ? r.types : {}) as Record<string, unknown>;
  return {
    layers: layers.length ? layers : d.layers,
    lang: oneOf(r.lang, LANGS, d.lang),
    difficulty: oneOf(r.difficulty, DIFFS, d.difficulty),
    region: typeof r.region === 'string' && (r.region === 'all' || ID_RE.test(r.region)) ? r.region : 'all',
    count: r.count === 'all' ? 'all' : ([10, 20, 50] as const).find((c) => c === r.count) ?? 10,
    types: { type: t.type !== false, click: t.click !== false, attributes: t.attributes === true },
    timed: r.timed === true,
    seconds: num(r.seconds, 5, 120, 20),
    weakSpots: r.weakSpots === true,
  };
}

function sanitizeRecord(raw: unknown): AnswerRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.structureId !== 'string' || !ID_RE.test(r.structureId)) return null;
  const attr = typeof r.attr === 'string' && (ATTR_FIELDS as string[]).includes(r.attr) ? (r.attr as AttrField) : undefined;
  return {
    structureId: r.structureId, kind: oneOf(r.kind, KINDS, 'type'), attr, outcome: oneOf(r.outcome, OUTCOMES, 'wrong'),
    given: typeof r.given === 'string' ? r.given.slice(0, 200) : null, hints: num(r.hints, 0, 10, 0), attempts: num(r.attempts, 0, 20, 1),
    ms: num(r.ms, 0, 3_600_000, 0), points: num(r.points, 0, 1000, 0),
  };
}

function sanitizeQuestion(raw: unknown, n: number): Question | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.structureId !== 'string' || !ID_RE.test(r.structureId)) return null;
  const q: Question = { n, kind: oneOf(r.kind, KINDS, 'type'), structureId: r.structureId };
  if (q.kind === 'choice') {
    const opts = Array.isArray(r.options) ? r.options.filter((o): o is string => typeof o === 'string').map((o) => o.slice(0, 400)).slice(0, 6) : [];
    if (opts.length < 2 || typeof r.correctIndex !== 'number' || r.correctIndex < 0 || r.correctIndex >= opts.length) return null;
    q.options = opts; q.correctIndex = Math.floor(r.correctIndex);
    q.attr = typeof r.attr === 'string' && (ATTR_FIELDS as string[]).includes(r.attr) ? (r.attr as AttrField) : 'origin';
  }
  return q;
}

function sanitizeSession(raw: unknown): SessionResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !ID_RE.test(r.id)) return null;
  const s = sanitizeSettings({ layers: r.layers, lang: r.lang, difficulty: r.difficulty, region: r.region });
  const records = (Array.isArray(r.records) ? r.records : []).slice(0, 500).map(sanitizeRecord).filter((x): x is AnswerRecord => x !== null);
  return {
    id: r.id, startedAt: num(r.startedAt, 0, 4e12, 0), endedAt: num(r.endedAt, 0, 4e12, 0), bucket: bucketKey(s.layers, s.region, s.lang),
    layers: s.layers, region: s.region, lang: s.lang, difficulty: s.difficulty, timed: r.timed === true,
    asked: records.length, correct: records.filter((x) => x.outcome === 'correct').length, points: records.reduce((a, x) => a + x.points, 0),
    bestStreak: num(r.bestStreak, 0, 500, 0), endStreak: num(r.endStreak, 0, 500, 0), records,
  };
}

export function sanitizeQuizData(raw: unknown): QuizData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return null;
  const out = defaultQuizData();
  out.sessions = (Array.isArray(r.sessions) ? r.sessions : []).slice(-MAX_SESSIONS).map(sanitizeSession).filter((x): x is SessionResult => x !== null);
  if (r.lastSettings) out.lastSettings = sanitizeSettings(r.lastSettings);
  if (r.srs && typeof r.srs === 'object' && !Array.isArray(r.srs)) {
    for (const [id, v] of Object.entries(r.srs as Record<string, unknown>)) {
      if (Object.keys(out.srs).length >= 20000) break;
      if (!ID_RE.test(id) || !v || typeof v !== 'object') continue;
      const c = v as Record<string, unknown>;
      if (typeof c.due !== 'number' || !Number.isFinite(c.due)) continue;
      out.srs[id] = { ease: num(c.ease, 1.3, 3.5, 2.5), interval: num(c.interval, 0, 3650, 0), reps: num(c.reps, 0, 1000, 0), lapses: num(c.lapses, 0, 1000, 0), due: num(c.due, 0, 4e12, 0) };
    }
  }
  const a = r.active as Record<string, unknown> | null | undefined;
  if (a && typeof a === 'object') {
    const questions = (Array.isArray(a.questions) ? a.questions : []).slice(0, 2000).map((q, i) => sanitizeQuestion(q, i)).filter((q): q is Question => q !== null);
    const records = (Array.isArray(a.records) ? a.records : []).map(sanitizeRecord).filter((x): x is AnswerRecord => x !== null);
    const index = Math.floor(num(a.index, 0, questions.length, 0));
    if (questions.length > 0 && records.length === index && index < questions.length) {
      out.active = { settings: sanitizeSettings(a.settings), questions, records, index, startedAt: num(a.startedAt, 0, 4e12, 0), streak: num(a.streak, 0, 500, 0), bestStreak: num(a.bestStreak, 0, 500, 0) };
    }
  }
  return out;
}

// ---------------------------------------------------------------- statistics

export interface Lookup { (id: string): { layer: LayerId; region: string } | undefined }
export interface Overall { sessions: number; asked: number; correct: number; accuracy: number; points: number; bestStreak: number; currentStreak: number }
export interface Row { key: string; asked: number; correct: number; accuracy: number }
export interface Weak { structureId: string; asked: number; correct: number; accuracy: number }

const ratio = (c: number, a: number): number => (a > 0 ? c / a : 0);

export function overall(sessions: SessionResult[]): Overall {
  const asked = sessions.reduce((a, s) => a + s.asked, 0), correct = sessions.reduce((a, s) => a + s.correct, 0);
  return {
    sessions: sessions.length, asked, correct, accuracy: ratio(correct, asked), points: sessions.reduce((a, s) => a + s.points, 0),
    bestStreak: sessions.reduce((m, s) => Math.max(m, s.bestStreak), 0), currentStreak: sessions.length ? sessions[sessions.length - 1].endStreak : 0,
  };
}

export function groupStats(sessions: SessionResult[], by: 'layer' | 'region' | 'lang', lookup: Lookup): Row[] {
  const map = new Map<string, { asked: number; correct: number }>();
  const add = (key: string, ok: boolean) => { const m = map.get(key) ?? { asked: 0, correct: 0 }; m.asked++; if (ok) m.correct++; map.set(key, m); };
  for (const s of sessions) {
    for (const r of s.records) {
      const info = lookup(r.structureId);
      const key = by === 'lang' ? s.lang : by === 'layer' ? info?.layer : info?.region;
      if (key) add(key, r.outcome === 'correct');
    }
  }
  return [...map.entries()].map(([key, v]) => ({ key, ...v, accuracy: ratio(v.correct, v.asked) })).sort((a, b) => b.asked - a.asked || (a.key < b.key ? -1 : 1));
}

/** Per structure results over all sessions (optionally one answer language). */
export function structureResults(sessions: SessionResult[], lang?: AnswerLang): Map<string, { asked: number; correct: number }> {
  const map = new Map<string, { asked: number; correct: number }>();
  for (const s of sessions) {
    if (lang && s.lang !== lang) continue;
    for (const r of s.records) { const m = map.get(r.structureId) ?? { asked: 0, correct: 0 }; m.asked++; if (r.outcome === 'correct') m.correct++; map.set(r.structureId, m); }
  }
  return map;
}

export function weakSpots(sessions: SessionResult[], lang?: AnswerLang, limit = 12): Weak[] {
  return [...structureResults(sessions, lang).entries()]
    .map(([structureId, v]) => ({ structureId, ...v, accuracy: ratio(v.correct, v.asked) }))
    .filter((w) => w.asked >= 2 && w.accuracy < 0.8)
    .sort((a, b) => a.accuracy - b.accuracy || b.asked - a.asked || (a.structureId < b.structureId ? -1 : 1))
    .slice(0, limit);
}

export const trend = (sessions: SessionResult[], n = 20): number[] => sessions.slice(-n).map((s) => ratio(s.correct, s.asked));

export type ResetScope = { kind: 'bucket'; key: string } | { kind: 'all' };

/** Deletes the history of one quiz configuration (layers, region, language) or everything. */
export function resetScope(d: QuizData, scope: ResetScope): QuizData {
  if (scope.kind === 'all') return defaultQuizData();
  const activeKey = d.active ? bucketKey(d.active.settings.layers, d.active.settings.region, d.active.settings.lang) : null;
  return { ...d, sessions: d.sessions.filter((s) => s.bucket !== scope.key), active: activeKey === scope.key ? null : d.active };
}

export function addSession(d: QuizData, s: SessionResult): QuizData {
  return { ...d, sessions: [...d.sessions, s].slice(-MAX_SESSIONS), active: null, lastSettings: d.lastSettings };
}
