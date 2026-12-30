// The "practice round" card: what is due, how long it takes, and one button.
import type { Lang } from '../i18n';

interface Props { lang: Lang; count: number; minutes: number; busy: boolean; onStart: () => void }

export function PracticeRound({ lang, count, minutes, busy, onStart }: Props) {
  const nl = lang === 'nl';
  return (
    <section className="practice-round" aria-label={nl ? 'Oefenronde' : 'Practice round'}>
      <div>
        <strong>{nl ? 'Oefenronde' : 'Practice round'}</strong>
        <div className="sub">
          {count > 0
            ? (nl ? `${count} om te herhalen · ongeveer ${minutes} min` : `${count} to review · about ${minutes} min`)
            : (nl ? 'Nog niets te herhalen. Doe een quiz of kom later terug.' : 'Nothing to review yet. Take a quiz or come back later.')}
        </div>
      </div>
      <button className="primary" type="button" disabled={busy || count === 0} onClick={onStart}>{nl ? 'Start' : 'Start'}</button>
    </section>
  );
}
