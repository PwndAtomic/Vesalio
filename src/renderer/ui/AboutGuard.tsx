// About, wrapped so that it can never blank the screen: it is loaded with the app (not on demand, so a missing file cannot break it) and an error inside it shows a small message instead of unmounting everything.
import { Component, type ReactNode } from 'react';
import type { Bootstrap } from '../../shared/types';
import type { Lang } from '../i18n';
import About from './About';

interface GuardProps { lang: Lang; onClose: () => void; children: ReactNode }

class Guard extends Component<GuardProps, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  componentDidCatch(error: unknown): void { try { window.osteo.log('error', 'About failed: ' + String(error)); } catch { /* no logger */ } }
  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const nl = this.props.lang === 'nl';
    return (
      <div className="modal-backdrop" onMouseDown={this.props.onClose}>
        <div className="modal glass" role="alertdialog" onMouseDown={(e) => e.stopPropagation()} style={{ padding: 22, maxWidth: 420 }}>
          <h3 style={{ margin: '0 0 8px' }}>Anatavio</h3>
          <p>{nl ? 'Dit scherm kon niet worden getoond. De rest van de app werkt gewoon.' : 'This screen could not be shown. The rest of the app works as usual.'}</p>
          <div className="modal-foot"><button className="primary" onClick={this.props.onClose}>{nl ? 'Sluiten' : 'Close'}</button></div>
        </div>
      </div>
    );
  }
}

export default function AboutGuard({ lang, boot, onClose }: { lang: Lang; boot: Bootstrap; onClose: () => void }) {
  return <Guard lang={lang} onClose={onClose}><About lang={lang} boot={boot} onClose={onClose} /></Guard>;
}
