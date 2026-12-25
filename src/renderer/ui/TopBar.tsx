// Top toolbar inside the custom title bar: brand, sidebar toggle, search, and global actions.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t, type Lang } from '../i18n';
import { Icon } from './States';

interface Props {
  lang: Lang;
  shortName: string;
  fullName: string;
  search: ReactNode;
  sidebarOpen: boolean;
  infoOpen: boolean;
  onToggleSidebar: () => void;
  onToggleInfo: () => void;
  onPalette: () => void;
  onPresentation: () => void;
  onSettings: () => void;
  onShortcuts: () => void;
  onAbout: () => void;
  onLanguage: () => void;
  quizActive: boolean;
  onQuiz: () => void;
  onTour: () => void;
  onScan: () => void;
  onFlash: () => void;
}

function LabMenu({ lang, onTour, onScan, onFlash, disabled }: { lang: Props['lang']; onTour: () => void; onScan: () => void; onFlash: () => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const item = (label: string, desc: string, run: () => void) => (
    <button role="menuitem" className="lab-item" onClick={() => { setOpen(false); run(); }}><span>{label} <span className="tag">{t(lang, 'labExperimental')}</span></span><small>{desc}</small></button>
  );
  return (
    <div className="lab-wrap" ref={ref}>
      <button className={'icon-btn text lab-btn' + (open ? ' on' : '')} disabled={disabled} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{t(lang, 'labMenu')}</button>
      {open && (
        <div className="lab-menu glass" role="menu" aria-label={t(lang, 'labMenu')}>
          <p className="muted small lab-intro">{t(lang, 'labIntro')}</p>
          {item(t(lang, 'labTour'), t(lang, 'labTourDesc'), onTour)}
          {item(t(lang, 'labScan'), t(lang, 'labScanDesc'), onScan)}
          {item(t(lang, 'labFlash'), t(lang, 'labFlashDesc'), onFlash)}
          <button role="menuitem" className="lab-item" disabled aria-disabled="true"><span>{t(lang, 'labVoice')}</span><small>{t(lang, 'labVoiceOff')}</small></button>
        </div>
      )}
    </div>
  );
}

export function TopBar(p: Props) {
  return (
    <header className="titlebar">
      <div className="titlebar-inner">
        <button className="brand" onClick={p.onAbout} title={p.fullName} aria-label={p.fullName}><Icon name="box" size={18} /><span className="app-title">{p.shortName}</span></button>
        <button className={'icon-btn' + (p.sidebarOpen ? ' on' : '')} aria-pressed={p.sidebarOpen} onClick={p.onToggleSidebar} aria-label={t(p.lang, 'tabLayers')} title="[ "><Icon name="sidebar" /></button>
        {p.quizActive ? <span className="quiz-badge">{t(p.lang, 'quizWord')}</span> : p.search}
        <span className="spacer" />
        <LabMenu lang={p.lang} onTour={p.onTour} onScan={p.onScan} onFlash={p.onFlash} disabled={p.quizActive} />
        <button className={'icon-btn text' + (p.quizActive ? ' on' : '')} aria-pressed={p.quizActive} onClick={p.onQuiz} aria-label={t(p.lang, 'quizWord')} title={t(p.lang, 'quizWord')}>{t(p.lang, 'quizWord')}</button>
        <button className="icon-btn" disabled={p.quizActive} onClick={p.onPalette} aria-label={t(p.lang, 'paletteTitle')} title="Ctrl+K"><Icon name="command" /></button>
        <button className={'icon-btn' + (p.infoOpen ? ' on' : '')} disabled={p.quizActive} aria-pressed={p.infoOpen} onClick={p.onToggleInfo} aria-label={t(p.lang, 'cmdInfo')} title="I"><Icon name="info" /></button>
        <button className="icon-btn" onClick={p.onPresentation} aria-label={t(p.lang, 'presentation')} title="F11"><Icon name="presentation" /></button>
        <button className="icon-btn" onClick={p.onShortcuts} aria-label={t(p.lang, 'shortcutsTitle')} title="?"><Icon name="keyboard" /></button>
        <button className="icon-btn text" onClick={p.onLanguage} aria-label={t(p.lang, 'cmdLanguage')}>{p.lang === 'nl' ? 'EN' : 'NL'}</button>
        <button className="icon-btn" onClick={p.onSettings} aria-label={t(p.lang, 'settingsTitle')}><Icon name="gear" /></button>
      </div>
    </header>
  );
}
