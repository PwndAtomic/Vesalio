// Floating toolbar over the 3D view: the most used functions in one place (home view, labels, X-ray, screenshot, text size of the side panels, show or hide the side panels, minimal workspace).
// The icons are drawn here with one stroke style so they match each other and follow the text colour of the theme.
import { useEffect, useState } from 'react';
import { t, type Lang } from '../i18n';
import { isMinimal, setMinimal } from '../extras/minimalMode';
import '../ui-extras.css';

interface Props {
  lang: Lang;
  labels: boolean;
  xray: boolean;
  sidebarOpen: boolean;
  infoOpen: boolean;
  canShrink: boolean;
  canGrow: boolean;
  onHome: () => void;
  onLabels: () => void;
  onXray: () => void;
  onShot: () => void;
  onSmaller: () => void;
  onLarger: () => void;
  onSidebar: () => void;
  onInfo: () => void;
}

function Svg({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

function Btn({ label, onClick, pressed, disabled, cls, children }: { label: string; onClick: () => void; pressed?: boolean; disabled?: boolean; cls?: string; children: React.ReactNode }) {
  return <button type="button" className={'ft-btn' + (pressed ? ' on' : '') + (cls ? ' ' + cls : '')} onClick={onClick} aria-label={label} title={label} aria-pressed={pressed} disabled={disabled}>{children}</button>;
}

/** Minimal workspace on or off (also Ctrl+Shift+M). The state lives on the html element (extras/minimalMode.ts); this button follows it. */
function MinimalBtn({ nl }: { nl: boolean }) {
  const [on, setOn] = useState<boolean>(isMinimal);
  useEffect(() => {
    const sync = () => setOn(isMinimal());
    window.addEventListener('vesalio:minimal', sync);
    return () => window.removeEventListener('vesalio:minimal', sync);
  }, []);
  const label = nl ? 'Minimale werkruimte (Ctrl+Shift+M)' : 'Minimal workspace (Ctrl+Shift+M)';
  return <Btn label={label} pressed={on} onClick={() => setMinimal(!on)}><Svg d="M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5" /></Btn>;
}

export function FloatingToolbar({ lang, labels, xray, sidebarOpen, infoOpen, canShrink, canGrow, onHome, onLabels, onXray, onShot, onSmaller, onLarger, onSidebar, onInfo }: Props) {
  const nl = lang === 'nl';
  return (
    <div className="float-toolbar glass" role="toolbar" aria-label={nl ? 'Werkbalk' : 'Toolbar'}>
      <Btn cls="ft-panel" label={nl ? 'Linkerpaneel' : 'Left panel'} pressed={sidebarOpen} onClick={onSidebar}><Svg d="M3 4h18v16H3z M9 4v16" /></Btn>
      <span className="ft-sep" aria-hidden="true" />
      <Btn label={t(lang, 'cmdBody')} onClick={onHome}><Svg d="M3 11l9-8 9 8 M5 10v10h14V10" /></Btn>
      <Btn label={t(lang, 'cmdLabels')} pressed={labels} onClick={onLabels}><Svg d="M4 4h8l8 8-8 8-8-8z M8 8h.01" /></Btn>
      <Btn label={t(lang, 'cmdXray')} pressed={xray} onClick={onXray}><Svg d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 100-6 3 3 0 000 6z" /></Btn>
      <Btn label={t(lang, 'cmdScreenshot')} onClick={onShot}><Svg d="M4 8h4l2-3h4l2 3h4v11H4z M12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" /></Btn>
      <span className="ft-sep" aria-hidden="true" />
      <Btn cls="ft-panel" label={nl ? 'Kleinere tekst in de zijpanelen (Ctrl -)' : 'Smaller text in the side panels (Ctrl -)'} disabled={!canShrink} onClick={onSmaller}><span className="ft-text" style={{ fontSize: 12 }}>A</span></Btn>
      <Btn cls="ft-panel" label={nl ? 'Grotere tekst in de zijpanelen (Ctrl +)' : 'Larger text in the side panels (Ctrl +)'} disabled={!canGrow} onClick={onLarger}><span className="ft-text" style={{ fontSize: 17 }}>A</span></Btn>
      <span className="ft-sep" aria-hidden="true" />
      <Btn cls="ft-panel" label={t(lang, 'cmdInfo')} pressed={infoOpen} onClick={onInfo}><Svg d="M3 4h18v16H3z M15 4v16" /></Btn>
      <MinimalBtn nl={nl} />
    </div>
  );
}
