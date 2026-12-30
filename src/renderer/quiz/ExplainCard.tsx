// The explanation under a wrong answer in a quiz: what you answered, why it was wrong, and a few folded facts.
import type { Structure } from '../../shared/types';
import type { AnswerRecord } from '../../shared/quizModel';
import type { Lang } from '../i18n';
import { explainMistake } from './explain';

interface Props { lang: Lang; record: AnswerRecord; target: Structure; clicked?: Structure }

export function ExplainCard({ lang, record, target, clicked }: Props) {
  const ex = explainMistake({ lang, record, target, clicked });
  if (!ex) return null;
  const nl = lang === 'nl';
  return (
    <div className="explain">
      {ex.given && <div><span className="muted">{nl ? 'Jouw antwoord' : 'Your answer'}:</span> <strong>{ex.given}</strong></div>}
      {ex.lines.map((l) => <p key={l}>{l}</p>)}
      {ex.more.length > 0 && (
        <details className="info-more">
          <summary>{nl ? 'Meer uitleg' : 'More'}</summary>
          {ex.more.map((m) => <section key={m.label} className="field"><h4>{m.label}</h4><div className="field-body">{m.text}</div></section>)}
        </details>
      )}
    </div>
  );
}
