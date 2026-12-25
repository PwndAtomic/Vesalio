// Question generation: filters the structures by the quiz settings, optionally favours weak spots, and builds
// multiple-choice questions about muscle origin, insertion, action and innervation.
import type { Structure } from '../../shared/types';
import { ATTR_FIELDS, type AttrField, type Question, type QuizSettings } from '../../shared/quizModel';
import { difficultyAllowed } from '../viewer/regionIndex';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function attrValue(s: Structure, f: AttrField): string | null {
  const v = f === 'innervation' ? s.innervation : s.attachments ? (s.attachments as Record<string, string | undefined>)[f] : null;
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/** Structures that match layer, region and difficulty. */
export function poolFor(settings: QuizSettings, structures: Structure[]): Structure[] {
  return structures.filter((s) => !s.members && settings.layers.includes(s.layer) && (settings.region === 'all' || s.region === settings.region) && difficultyAllowed(s.difficulty, settings.difficulty));
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Weighted sampling without replacement. */
function weightedSample<T>(items: T[], weight: (t: T) => number, n: number, rng: () => number): T[] {
  const rest = items.map((item) => ({ item, w: Math.max(0.0001, weight(item)) }));
  const out: T[] = [];
  while (out.length < n && rest.length > 0) {
    let total = 0;
    for (const r of rest) total += r.w;
    let x = rng() * total, idx = 0;
    for (; idx < rest.length - 1; idx++) { x -= rest[idx].w; if (x <= 0) break; }
    out.push(rest[idx].item);
    rest.splice(idx, 1);
  }
  return out;
}

function choiceQuestion(s: Structure, field: AttrField, muscles: Structure[], rng: () => number): { options: string[]; correctIndex: number } | null {
  const correct = attrValue(s, field);
  if (!correct) return null;
  const distractors = [...new Set(muscles.filter((m) => m.id !== s.id).map((m) => attrValue(m, field)).filter((v): v is string => !!v && v !== correct))];
  if (distractors.length < 3) return null;
  const options = shuffle([correct, ...shuffle(distractors, rng).slice(0, 3)], rng);
  return { options, correctIndex: options.indexOf(correct) };
}

/**
 * @param available ids of structures that exist in the loaded 3D scene (needed for "type" and "click" questions)
 * @param weak per structure results from earlier sessions, used when settings.weakSpots is on
 * @param only restricts the quiz to these structure ids (practise mistakes / weak spots)
 */
export function generateQuiz(settings: QuizSettings, structures: Structure[], available: Set<string>, weak: Map<string, { asked: number; correct: number }>, rng: () => number, only?: Set<string>): Question[] {
  const pool = poolFor(settings, structures).filter((s) => !only || only.has(s.id));
  const withModel = pool.filter((s) => available.has(s.id));
  const muscles = structures.filter((s) => s.layer === 'muscles');
  const wantAttr = settings.types.attributes;
  const wantVisual = settings.types.type || settings.types.click;

  // Candidates: every structure that can produce at least one enabled question kind.
  const attrFields = (s: Structure) => (wantAttr && s.layer === 'muscles' ? ATTR_FIELDS.filter((f) => choiceQuestion(s, f, muscles, () => 0.5)) : []);
  const candidates = pool.filter((s) => (wantVisual && available.has(s.id)) || attrFields(s).length > 0);
  if (candidates.length === 0) return [];
  const n = settings.count === 'all' ? candidates.length : Math.min(settings.count, candidates.length);
  const weight = (s: Structure): number => {
    if (!settings.weakSpots) return 1;
    const r = weak.get(s.id);
    return r && r.asked > 0 ? 1 + 3 * (1 - r.correct / r.asked) : 1.5;
  };
  const chosen = settings.count === 'all' ? shuffle(candidates, rng) : weightedSample(candidates, weight, n, rng);

  return chosen.map((s, i): Question => {
    const fields = attrFields(s);
    const visual = wantVisual && available.has(s.id);
    if (fields.length > 0 && (!visual || rng() < 0.4)) {
      const f = fields[Math.floor(rng() * fields.length)];
      const c = choiceQuestion(s, f, muscles, rng);
      if (c) return { n: i, kind: 'choice', structureId: s.id, attr: f, options: c.options, correctIndex: c.correctIndex };
    }
    const kinds = [settings.types.type ? 'type' : null, settings.types.click ? 'click' : null].filter((k): k is 'type' | 'click' => k !== null);
    return { n: i, kind: kinds[Math.floor(rng() * kinds.length)] ?? 'type', structureId: s.id };
  }).filter((q) => q.kind === 'choice' || withModel.some((s) => s.id === q.structureId));
}
