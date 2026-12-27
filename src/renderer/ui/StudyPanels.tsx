import { Component, lazy, Suspense, type ReactNode } from 'react';

export const AtlasHub = lazy(() => import('./AtlasHub').then(m => ({ default: m.AtlasHub })));
export const CourseTab = lazy(() => import('./CourseTab').then(m => ({ default: m.CourseTab })));
export const CtTab = lazy(() => import('./CtTab').then(m => ({ default: m.CtTab })));
export const EarTab = lazy(() => import('./EarTab').then(m => ({ default: m.EarTab })));
export const MrcsTab = lazy(() => import('./MrcsTab').then(m => ({ default: m.MrcsTab })));
export const NerveMapTab = lazy(() => import('./NerveMapTab').then(m => ({ default: m.NerveMapTab })));

type Props = { children: ReactNode; lang: string; close: () => void };
export class StudyPanel extends Component<Props> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    const { children, lang, close } = this.props;
    const nl = lang === 'nl';
    const status = (
      <div className="panel-status glass" role={this.state.failed ? 'alert' : 'status'}>
        {this.state.failed
          ? (nl ? 'Onderdeel niet beschikbaar. Controleer je verbinding en herlaad de pagina.' : 'Panel unavailable. Check your connection and reload the page.')
          : (nl ? 'Onderdeel laden…' : 'Loading panel…')}
        <button type="button" className="chip" onClick={close}>{nl ? 'Sluiten' : 'Close'}</button>
      </div>
    );
    return this.state.failed ? status : <Suspense fallback={status}>{children}</Suspense>;
  }
}
