// How a structure is named inside quiz prompts and results (this is the one place besides the info panel that shows names).
import type { Structure } from '../../shared/types';
import type { AnswerLang } from '../../shared/quizModel';

const LATIN_SIDE: Record<string, string> = { dexter: ' (dext.)', sinister: ' (sin.)', midline: '' };

export function promptName(s: Structure, lang: AnswerLang, ui: 'nl' | 'en'): string {
  const side = s.side === 'midline' ? '' : ` (${ui === 'nl' ? (s.side === 'dexter' ? 'rechts' : 'links') : (s.side === 'dexter' ? 'right' : 'left')})`;
  if (lang === 'latin') return s.latin + LATIN_SIDE[s.side];
  if (lang === 'dutch') return s.dutch + side;
  return `${s.latin}${LATIN_SIDE[s.side]} · ${s.dutch}`;
}
