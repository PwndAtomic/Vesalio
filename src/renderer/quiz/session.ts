// The quiz state machine. Pure and deterministic: time is passed in, names come from a lookup.
import type { Structure } from '../../shared/types';
import { bucketKey, type ActiveSnapshot, type AnswerRecord, type Outcome, type Question, type QuizSettings, type SessionResult } from '../../shared/quizModel';
import { buildHint, checkAnswer, preferredAnswer, type CheckResult, type Hint, type NameSet } from './answerCheck';

export const MAX_HINTS = 4;
export const MAX_TYPE_ATTEMPTS = 3;

export interface Feedback {
  status: 'correct' | 'retry' | 'wrong';
  check?: CheckResult;
  attemptsLeft: number;
  points: number;
  correctAnswer: string;
}

export interface Lookup {
  structure: (id: string) => Structure | undefined;
  names: (s: Structure) => NameSet;
}

export class QuizSession {
  index = 0;
  records: AnswerRecord[] = [];
  streak = 0;
  bestStreak = 0;
  hints = 0;
  attempts = 0;
  lastGiven: string | null = null;
  resolved = false;            // the current question has been answered (correctly or revealed)
  /** Practice: a question that was missed comes back three to five questions later (at most twice). */
  requeueWrong = false;
  /** Exam: one try, no hints (the rules of a practical exam, see quiz/exam.ts). */
  examMode = false;
  private readonly requeued = new Map<string, number>();
  private qStart = 0;
  readonly startedAt: number;

  constructor(readonly settings: QuizSettings, readonly questions: Question[], private readonly lookup: Lookup, now: number, snap?: ActiveSnapshot) {
    this.startedAt = snap ? snap.startedAt : now;
    if (snap) { this.index = snap.index; this.records = [...snap.records]; this.streak = snap.streak; this.bestStreak = snap.bestStreak; }
    this.begin(now);
  }

  get total(): number { return this.questions.length; }
  get finished(): boolean { return this.index >= this.questions.length; }
  get current(): Question | null { return this.questions[this.index] ?? null; }
  get currentStructure(): Structure | undefined { const q = this.current; return q ? this.lookup.structure(q.structureId) : undefined; }
  get maxAttempts(): number { return this.current?.kind === 'type' && !this.examMode ? MAX_TYPE_ATTEMPTS : 1; }

  /** Any structure by id, for example the one that was clicked on a "click the named part" question. */
  structureOf(id: string): Structure | undefined { return this.lookup.structure(id); }

  private begin(now: number): void { this.hints = 0; this.attempts = 0; this.lastGiven = null; this.resolved = false; this.qStart = now; }

  /** The answer text shown on reveal and used for hints. */
  correctAnswer(): string {
    const s = this.currentStructure, q = this.current;
    if (!s || !q) return '';
    if (q.kind === 'choice' && q.options && q.correctIndex !== undefined) return q.options[q.correctIndex];
    return preferredAnswer(s, this.settings.lang);
  }

  private points(now: number): number {
    let p = 100 - 20 * this.hints - 25 * Math.max(0, this.attempts - 1);
    p = Math.max(20, p);
    if (this.settings.timed) {
      const left = Math.max(0, this.settings.seconds * 1000 - (now - this.qStart));
      p += Math.round(50 * (left / (this.settings.seconds * 1000)));
    }
    return p;
  }

  private resolve(outcome: Outcome, now: number, given: string | null): Feedback {
    const q = this.current;
    if (!q) throw new Error('quiz finished');
    const ok = outcome === 'correct';
    const points = ok ? this.points(now) : 0;
    this.records.push({ structureId: q.structureId, kind: q.kind, attr: q.attr, outcome, given, hints: this.hints, attempts: Math.max(1, this.attempts), ms: Math.max(0, now - this.qStart), points });
    this.streak = ok ? this.streak + 1 : 0;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.resolved = true;
    if (!ok && this.requeueWrong) this.requeue(q);
    return { status: ok ? 'correct' : 'wrong', attemptsLeft: 0, points, correctAnswer: this.correctAnswer() };
  }

  private requeue(q: Question): void {
    const key = `${q.structureId}|${q.kind}|${q.attr ?? ''}`;
    const times = this.requeued.get(key) ?? 0;
    if (times >= 2) return;
    this.requeued.set(key, times + 1);
    const at = Math.min(this.questions.length, this.index + 4 + times * 2);
    this.questions.splice(at, 0, { ...q, n: this.questions.length });
  }

  /** "Type the name". Up to three attempts; the last wrong attempt reveals the answer. */
  submitType(input: string, now: number): Feedback {
    const s = this.currentStructure, q = this.current;
    if (!s || !q || this.resolved) throw new Error('no open question');
    this.attempts++;
    this.lastGiven = input;
    const check = checkAnswer(input, this.lookup.names(s), this.settings.lang);
    if (check.correct) return { ...this.resolve('correct', now, input), check };
    if (this.attempts >= (this.examMode ? 1 : MAX_TYPE_ATTEMPTS)) return { ...this.resolve('wrong', now, input), check };
    return { status: 'retry', check, attemptsLeft: MAX_TYPE_ATTEMPTS - this.attempts, points: 0, correctAnswer: '' };
  }

  /** "Click the named part": one attempt; `null` means the click hit nothing. */
  submitClick(structureId: string | null, now: number): Feedback {
    const q = this.current;
    if (!q || this.resolved) throw new Error('no open question');
    this.attempts = 1;
    this.lastGiven = structureId;
    return this.resolve(structureId === q.structureId ? 'correct' : 'wrong', now, structureId);
  }

  submitChoice(optionIndex: number, now: number): Feedback {
    const q = this.current;
    if (!q || q.kind !== 'choice' || this.resolved) throw new Error('no open choice question');
    this.attempts = 1;
    this.lastGiven = q.options?.[optionIndex] ?? null;
    return this.resolve(optionIndex === q.correctIndex ? 'correct' : 'wrong', now, this.lastGiven);
  }

  /** "I don't know": reveals the answer and counts as missed. */
  skip(now: number): Feedback { if (this.resolved || !this.current) throw new Error('no open question'); return this.resolve('skipped', now, null); }
  timeout(now: number): Feedback { if (this.resolved || !this.current) throw new Error('no open question'); return this.resolve('timeout', now, this.lastGiven); }

  /** Next hint (first letter, length, first letter of each word, half of the letters). */
  hint(): Hint | null {
    const q = this.current;
    if (this.examMode || !q || q.kind === 'choice' || q.kind === 'click' || this.resolved || this.hints >= MAX_HINTS) return null;
    this.hints++;
    return buildHint(this.correctAnswer(), this.hints);
  }

  /** Moves on; returns false when the quiz is over. */
  next(now: number): boolean {
    if (!this.resolved) throw new Error('answer the question first');
    this.index++;
    if (this.finished) return false;
    this.begin(now);
    return true;
  }

  snapshot(): ActiveSnapshot | null {
    if (this.finished) return null;
    return { settings: this.settings, questions: this.questions, records: [...this.records], index: this.index + (this.resolved ? 1 : 0), startedAt: this.startedAt, streak: this.streak, bestStreak: this.bestStreak };
  }

  result(now: number, id: string): SessionResult {
    const s = this.settings;
    return {
      id, startedAt: this.startedAt, endedAt: now, bucket: bucketKey(s.layers, s.region, s.lang), layers: s.layers, region: s.region, lang: s.lang, difficulty: s.difficulty, timed: s.timed,
      asked: this.records.length, correct: this.records.filter((r) => r.outcome === 'correct').length, points: this.records.reduce((a, r) => a + r.points, 0),
      bestStreak: this.bestStreak, endStreak: this.streak, records: [...this.records],
    };
  }
}
