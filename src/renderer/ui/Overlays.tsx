// Overlays on top of the 3D view: breadcrumbs with back/forward, selection card, notices and performance stats.
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';

const ZOOM_KEY: Record<ViewerState['zoom'], Key> = { body: 'zoomBody', region: 'zoomRegion', structure: 'zoomStructure', detail: 'zoomDetail' };

export function NavBar({ lang, vs, engine }: { lang: Lang; vs: ViewerState; engine: ViewerEngine }) {
  return (
    <div className="navbar">
      <button className="mini" disabled={!vs.canBack} onClick={() => engine.goBack()} title={t(lang, 'back') + ' (Alt+←)'}>←</button>
      <button className="mini" disabled={!vs.canForward} onClick={() => engine.goForward()} title={t(lang, 'forward') + ' (Alt+→)'}>→</button>
      <nav className="crumbs" aria-label="breadcrumbs">
        {vs.crumbs.map((c, i) => (
          <span key={c.label + i}>
            {i > 0 && <span className="sep">›</span>}
            <button className={'crumb' + (i === vs.crumbs.length - 1 ? ' current' : '')} onClick={() => engine.focusTarget(c.target)}>{c.label}</button>
          </span>
        ))}
      </nav>
      <span className="zoom-badge">{t(lang, ZOOM_KEY[vs.zoom])}</span>
      <button className="chip" disabled={vs.focus.kind === 'body'} onClick={() => engine.backToBody()}>{t(lang, 'backToBody')}</button>
    </div>
  );
}

export function StatsPanel({ lang, vs }: { lang: Lang; vs: ViewerState }) {
  return (
    <div className="stats-panel">
      <div>{vs.stats.fps} {t(lang, 'fps')} · {vs.stats.frameMs} ms · {vs.stats.quality}</div>
      <div>{vs.stats.drawCalls} {t(lang, 'drawCalls')}</div>
    </div>
  );
}

export function Notices({ lang, vs, engine }: { lang: Lang; vs: ViewerState; engine: ViewerEngine }) {
  const text = vs.notice === 'fallback-skeleton' ? t(lang, 'fallbackBanner')
    : vs.notice === 'skeleton-unmapped' ? t(lang, 'skeletonUnmapped')
    : vs.notice === 'landmark-miss' ? t(lang, 'landmarkMiss') : null;
  if (!text) return null;
  const permanent = vs.notice === 'fallback-skeleton' || vs.notice === 'skeleton-unmapped';
  return (
    <div className={'notice' + (permanent ? ' danger' : '')} role="alert">
      {text}
      {!permanent && <button className="mini" onClick={() => engine.dismissNotice()} aria-label={t(lang, 'close')}>×</button>}
    </div>
  );
}

/** Progress bar while every layer is being loaded in the background. */
export function LoadingBar({ lang, vs }: { lang: Lang; vs: ViewerState }) {
  const p = vs.preload;
  if (!p.active) return null;
  const pct = p.total > 0 ? Math.round((p.done / p.total) * 100) : 0;
  return (
    <div className="loading-bar glass" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t(lang, 'loadingAllLayers')}>
      <div className="loading-text"><strong>{t(lang, 'loadingAllLayers')}</strong> {p.done}/{p.total}{p.label ? ` · ${p.label}` : ''}<span className="muted small"> {t(lang, 'loadingAllHint')}</span></div>
      <div className="bar-track"><i style={{ width: pct + '%' }} /></div>
    </div>
  );
}
