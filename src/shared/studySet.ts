// A shareable study set (points 16 to 20 of the plan): a title, a list of structures, learning objectives, clinical cases and the rules of an exam.
// Pure: no DOM. Everything that comes from outside (a file, a link, the saved library) goes through sanitizeSet: unknown fields are dropped, texts are cut and cleaned, ids must look like ids.
// The texts are only ever shown as text (never as HTML).

export type Bloom = 'remember' | 'understand' | 'apply' | 'analyze';
export const BLOOM: readonly Bloom[] = ['remember', 'understand', 'apply', 'analyze'];

export interface Objective { id: string; text: string; bloom: Bloom; structureIds: string[]; region?: string; layer?: string }

export interface CaseStage {
  text: string;
  question: string;
  options: string[];            // 2 to 6
  correct: number;              // index of the right option
  why?: string[];               // a reason per option (same length as options)
  view?: { only?: string[]; highlight?: string[] };
}
export interface ClinicalCase {
  id: string; title: string; bloom: Bloom; objectiveIds: string[];
  reviewed: boolean;            // the maker says it was checked by someone who knows; the app cannot check that
  source: string; stages: CaseStage[];
}
export interface ExamRules { secondsPerStation: number; passPct: number; count: number }

export interface StudySet {
  app: 'vesalio-set'; v: 1; id: string; rev: number; title: string; description: string; lang: 'nl' | 'en';
  author: string; license: string; created: number;
  items: string[]; objectives: Objective[]; cases: ClinicalCase[]; exam: ExamRules | null;
}

export const SET_LIMITS = { sets: 100, items: 2000, objectives: 200, cases: 100, stages: 12, options: 6, fileBytes: 400_000 };

const ID = /^[A-Za-z0-9._@-]{1,200}$/;
const SET_ID = /^[A-Za-z0-9._-]{1,64}$/;
const clean = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const ids = (v: unknown, max: number): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ID.test(x)))].slice(0, max) : []);
const num = (v: unknown, lo: number, hi: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
const bloomOf = (v: unknown): Bloom => (typeof v === 'string' && (BLOOM as readonly string[]).includes(v) ? (v as Bloom) : 'remember');
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

export const newSetId = (): string => 'set-' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

function sanitizeObjective(raw: unknown, n: number): Objective | null {
  const r = obj(raw);
  if (!r) return null;
  const text = clean(r.text, 400);
  if (!text) return null;
  const id = typeof r.id === 'string' && ID.test(r.id) ? r.id : `ob-${n + 1}`;
  const region = typeof r.region === 'string' && ID.test(r.region) ? r.region : undefined;
  const layer = typeof r.layer === 'string' && /^[a-z]{3,20}$/.test(r.layer) ? r.layer : undefined;
  return { id, text, bloom: bloomOf(r.bloom), structureIds: ids(r.structureIds, 500), region, layer };
}

function sanitizeStage(raw: unknown): CaseStage | null {
  const r = obj(raw);
  if (!r || !Array.isArray(r.options)) return null;
  const options = r.options.map((o) => clean(o, 300)).filter(Boolean).slice(0, SET_LIMITS.options);
  const correct = typeof r.correct === 'number' ? Math.floor(r.correct) : -1;
  const question = clean(r.question, 400);
  if (options.length < 2 || correct < 0 || correct >= options.length || !question) return null;
  const why = Array.isArray(r.why) && r.why.length === options.length ? r.why.map((w) => clean(w, 600)) : undefined;
  const v = obj(r.view);
  const view = v ? { only: ids(v.only, 60), highlight: ids(v.highlight, 60) } : undefined;
  return { text: clean(r.text, 2000), question, options, correct, why, view };
}

function sanitizeCase(raw: unknown, n: number): ClinicalCase | null {
  const r = obj(raw);
  if (!r || !Array.isArray(r.stages)) return null;
  const title = clean(r.title, 160);
  const stages = r.stages.slice(0, SET_LIMITS.stages).map(sanitizeStage).filter((s): s is CaseStage => s !== null);
  if (!title || stages.length === 0) return null;
  return {
    id: typeof r.id === 'string' && ID.test(r.id) ? r.id : `case-${n + 1}`, title, bloom: bloomOf(r.bloom), objectiveIds: ids(r.objectiveIds, 20),
    reviewed: r.reviewed === true, source: clean(r.source, 200), stages,
  };
}

/** A clean StudySet, or null when the input is not a study set of version 1 (or has nothing in it). */
export function sanitizeSet(raw: unknown): StudySet | null {
  const r = obj(raw);
  if (!r || r.app !== 'vesalio-set' || r.v !== 1) return null;
  const title = clean(r.title, 120);
  if (!title) return null;
  const objectives = (Array.isArray(r.objectives) ? r.objectives : []).slice(0, SET_LIMITS.objectives).map(sanitizeObjective).filter((o): o is Objective => o !== null);
  const cases = (Array.isArray(r.cases) ? r.cases : []).slice(0, SET_LIMITS.cases).map(sanitizeCase).filter((c): c is ClinicalCase => c !== null);
  const items = ids(r.items, SET_LIMITS.items);
  if (items.length === 0 && objectives.length === 0 && cases.length === 0) return null;
  const ex = obj(r.exam);
  return {
    app: 'vesalio-set', v: 1,
    id: typeof r.id === 'string' && SET_ID.test(r.id) ? r.id : newSetId(),
    rev: num(r.rev, 1, 100000, 1), title, description: clean(r.description, 600), lang: r.lang === 'en' ? 'en' : 'nl',
    author: clean(r.author, 80), license: clean(r.license, 80), created: num(r.created, 0, 4e12, 0),
    items, objectives, cases,
    exam: ex ? { secondsPerStation: num(ex.secondsPerStation, 10, 300, 45), passPct: num(ex.passPct, 1, 100, 55), count: num(ex.count, 3, 100, 20) } : null,
  };
}

export function describeSet(s: StudySet, nl: boolean): string {
  const parts = [`${s.items.length} ${nl ? 'structuren' : 'structures'}`];
  if (s.objectives.length) parts.push(`${s.objectives.length} ${nl ? 'leerdoelen' : 'objectives'}`);
  if (s.cases.length) parts.push(`${s.cases.length} ${nl ? 'casussen' : 'cases'}`);
  return parts.join(' · ');
}
