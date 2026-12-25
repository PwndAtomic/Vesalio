// Settings, Progress and privacy: a daily goal, your own overview and the statistics switch. Everything here stays on this device, except the anonymous counters the switch controls.
import { useState } from 'react';
import { getGoal, readOverview, setGoal, setStatsEnabled, statsEnabled } from '../profile';
import '../profile.css';

export function ProfileSection({ lang }: { lang: string }) {
  const nl = lang === 'nl';
  const [stats, setStats] = useState(statsEnabled());
  const [goal, setGoalState] = useState(getGoal());
  const [ov] = useState(readOverview);
  const shownGoal = Math.max(1, goal || 1);
  const pct = Math.min(100, Math.round((ov.today / shownGoal) * 100));

  return (
    <section className="prof" aria-labelledby="profile-title">
      <h4 id="profile-title">{nl ? 'Voortgang en privacy' : 'Progress and privacy'}</h4>
      <div className="prof-card">
        <div className="prof-head"><span>{nl ? 'Vandaag geleerd' : 'Learned today'}</span><strong>{ov.today} / {shownGoal}</strong></div>
        <div className="prof-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><div className="prof-fill" style={{ width: pct + '%' }} /></div>
        <div className="prof-tiles">
          <div className="prof-tile"><b>{ov.learned}</b><span>{nl ? 'Geleerd' : 'Learned'}</span></div>
          <div className="prof-tile"><b>{ov.streak}</b><span>{nl ? 'Dagen reeks' : 'Day streak'}</span></div>
          <div className="prof-tile"><b>{ov.best}</b><span>{nl ? 'Beste reeks' : 'Best streak'}</span></div>
          <div className="prof-tile"><b>{ov.favourites}</b><span>{nl ? 'Favorieten' : 'Favourites'}</span></div>
        </div>
      </div>
      <div className="form-row"><span>{nl ? 'Doel per dag' : 'Daily goal'}</span>
        <input className="prof-num" type="number" min={1} max={200} value={goal} aria-label={nl ? 'Doel per dag' : 'Daily goal'}
          onChange={(e) => { const n = Number(e.target.value); setGoalState(n); if (n >= 1) setGoal(n); }} />
      </div>
      <label className="form-row"><span>{nl ? 'Anonieme statistieken delen' : 'Share anonymous statistics'}</span>
        <input type="checkbox" checked={stats} onChange={(e) => { setStats(e.target.checked); setStatsEnabled(e.target.checked); }} />
      </label>
    </section>
  );
}
