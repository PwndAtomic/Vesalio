// Settings (in categories), first-run onboarding and the keyboard shortcut list.
import { useEffect, useRef, useState } from 'react';
import type { Settings } from '../../shared/types';
import { t, type Key, type Lang } from '../i18n';
import { ACCENTS, ACCENT_IDS, type AccentId } from '../theme/theme';
import { Icon } from './States';
import { useDialog } from './useDialog';
import { ProfileSection } from './ProfileSection';
import { oldClickZoom, setClickZoom } from '../extras/cameraPolicy';
import { autoQualityEnabled, setAutoQualityEnabled } from '../extras/autoQuality';

type Patch = (p: Partial<Settings>) => void;

function AccentPicker({ lang, value, onChange, dark }: { lang: Lang; value: AccentId; onChange: (a: AccentId) => void; dark: boolean }) {
  return (
    <div className="swatches" role="radiogroup" aria-label={t(lang, 'accentColour')}>
      {ACCENT_IDS.map((id) => (
        <button key={id} role="radio" aria-checked={value === id} aria-label={ACCENTS[id].label} title={ACCENTS[id].label}
          className={'swatch' + (value === id ? ' selected' : '')} style={{ background: dark ? ACCENTS[id].dark : ACCENTS[id].light }} onClick={() => onChange(id)} />
      ))}
    </div>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => <button key={v} role="radio" aria-checked={value === v} className={value === v ? 'selected' : ''} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

interface SettingsProps { lang: Lang; settings: Settings; dark: boolean; update: Patch; onClose: () => void; onToast: (msg: string) => void; onProgress: (p: import('../../shared/progressModel').Progress) => void }

type SettingsCat = 'look' | 'perf' | 'learn' | 'data';
const SETTINGS_CATS: [SettingsCat, string, string][] = [['look', 'Weergave', 'Appearance'], ['perf', 'Prestaties', 'Performance'], ['learn', 'Leren', 'Learning'], ['data', 'Gegevens', 'Data']];

export function SettingsDialog({ lang, settings, dark, update, onClose, onToast, onProgress }: SettingsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [cache, setCache] = useState<number | null>(null);
  const [clickZoom, setClickZoomState] = useState(oldClickZoom);
  const [autoQuality, setAutoQuality] = useState(autoQualityEnabled);
  const [cat, setCat] = useState<SettingsCat>('look');
  useDialog(ref, onClose);
  useEffect(() => { void window.osteo.cacheSize().then(setCache); }, []);
  const mb = (n: number) => (n / 1048576).toFixed(1) + ' MB';
  const desktopApp = navigator.userAgent.includes('Electron'); // Mica and Acrylic exist only in the Windows app, not in the browser or on a phone
  const nl = lang === 'nl';

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div ref={ref} className="modal glass wide" role="dialog" aria-modal="true" aria-labelledby="settings-title" onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-head"><h3 id="settings-title">{t(lang, 'settingsTitle')}</h3><button className="icon-btn" onClick={onClose} aria-label={t(lang, 'close')}><Icon name="close" /></button></header>

        <div className="tabs settings-tabs" onKeyDown={(e) => {
          const i = SETTINGS_CATS.findIndex(([id]) => id === cat);
          const next = e.key === "Home" ? 0 : e.key === "End" ? SETTINGS_CATS.length - 1 : e.key === "ArrowRight" ? (i + 1) % SETTINGS_CATS.length : e.key === "ArrowLeft" ? (i + SETTINGS_CATS.length - 1) % SETTINGS_CATS.length : -1;
          if (next < 0) return; e.preventDefault(); const id = SETTINGS_CATS[next]![0]; setCat(id); document.getElementById("set-tab-" + id)?.focus();
        }} role="tablist" aria-label={t(lang, 'settingsTitle')}>
          {SETTINGS_CATS.map(([id, nlName, enName]) => (
            <button key={id} role="tab" id={'set-tab-' + id} aria-selected={cat === id} tabIndex={cat === id ? 0 : -1} aria-controls="set-panel" className={cat === id ? 'selected' : ''} onClick={() => setCat(id)}>{nl ? nlName : enName}</button>
          ))}
        </div>

        <div role="tabpanel" id="set-panel" aria-labelledby={'set-tab-' + cat} className="settings-panel" key={cat}>
          {cat === 'look' && (
            <>
              <div className="form-row"><span>{t(lang, 'language')}</span><Segmented<Settings['language']> label={t(lang, 'language')} value={settings.language} options={[['nl', 'Nederlands'], ['en', 'English']]} onChange={(v) => update({ language: v })} /></div>
              <div className="form-row"><span>{t(lang, 'theme')}</span><Segmented<Settings['theme']> label={t(lang, 'theme')} value={settings.theme} options={[['system', t(lang, 'systemWord')], ['dark', t(lang, 'darkWord')], ['light', t(lang, 'lightWord')]]} onChange={(v) => update({ theme: v })} /></div>
              <div className="form-row"><span>{t(lang, 'accentColour')}</span><AccentPicker lang={lang} value={settings.accent} dark={dark} onChange={(a) => update({ accent: a })} /></div>
              <label className="form-row"><span>{nl ? "Automatisch kaderen bij klik op desktop/tablet" : "Auto-frame on model click on desktop/tablet"}</span><input type="checkbox" checked={clickZoom} onChange={(e) => { setClickZoomState(e.target.checked); setClickZoom(e.target.checked); }} /></label>
              {desktopApp && <div className="form-row"><span>{t(lang, 'backdrop')}</span><Segmented<Settings['backdrop']> label={t(lang, 'backdrop')} value={settings.backdrop} options={[['mica', 'Mica'], ['acrylic', 'Acrylic'], ['none', t(lang, 'off')]]} onChange={(v) => update({ backdrop: v })} /></div>}
              <div className="form-row"><span>{t(lang, 'reduceMotion')}</span><Segmented<Settings['reduceMotion']> label={t(lang, 'reduceMotion')} value={settings.reduceMotion} options={[['system', t(lang, 'systemWord')], ['on', t(lang, 'on')], ['off', t(lang, 'off')]]} onChange={(v) => update({ reduceMotion: v })} /></div>
              <div className="form-row"><span>{t(lang, 'names')}</span><Segmented<Settings['nameDisplay']> label={t(lang, 'names')} value={settings.nameDisplay === 'dutch' ? 'both' : settings.nameDisplay} options={[['latin', nl ? 'Latijn' : 'Latin'], ['both', nl ? 'Latijn + Nederlands' : 'Latin + Dutch'], ['english', nl ? 'Latijn + Engels' : 'Latin + English']]} onChange={(v) => update({ nameDisplay: v })} /></div>
            </>
          )}

          {cat === 'perf' && (
            <>
              <div className="form-row"><span>{t(lang, 'qualityWord')}</span><Segmented<Settings['quality']> label={t(lang, 'qualityWord')} value={settings.quality} options={[['eco', t(lang, 'qEco')], ['low', t(lang, 'qLow')], ['medium', t(lang, 'qMed')], ['high', t(lang, 'qHigh')]]} onChange={(v) => update({ quality: v })} /></div>
              <p className="muted small">{t(lang, 'qEcoHint')}</p>
        {window.matchMedia('(pointer: fine)').matches && (<>
          <label className="form-row"><span>{nl ? 'Zoomsnelheid (muiswiel)' : 'Zoom speed (mouse wheel)'}: {(settings.zoomSpeed ?? 3.6).toFixed(1)}×</span><input type="range" min={0.5} max={10} step={0.1} value={settings.zoomSpeed ?? 3.6} onChange={(e) => update({ zoomSpeed: Number(e.target.value) })} /></label>
          <label className="form-row"><span>{nl ? 'Zoomsnelheid (touchpad knijpen)' : 'Zoom speed (touchpad pinch)'}: {(settings.pinchSpeed ?? 3.6).toFixed(1)}×</span><input type="range" min={0.5} max={10} step={0.1} value={settings.pinchSpeed ?? 3.6} onChange={(e) => update({ pinchSpeed: Number(e.target.value) })} /></label>
        </>)}
              <label className="form-row"><span>{nl ? "Automatische kwaliteit" : "Automatic quality"}</span><input type="checkbox" checked={autoQuality} onChange={(e) => { setAutoQuality(e.target.checked); setAutoQualityEnabled(e.target.checked); }} /></label>
              <label className="form-row"><span>{nl ? 'Zwart (OLED, donker thema)' : 'Black (OLED, dark theme)'}</span><input type="checkbox" checked={settings.oled !== false} onChange={(e) => update({ oled: e.target.checked })} /></label>
        <label className="form-row"><span>{nl ? 'Compacte weergave' : 'Compact layout'}</span><input type="checkbox" checked={!!settings.compact} onChange={(e) => update({ compact: e.target.checked })} /></label>
        <label className="form-row"><span>{t(lang, 'preloadOpt')}</span><input type="checkbox" checked={settings.preloadAll} onChange={(e) => update({ preloadAll: e.target.checked })} /></label>
              <label className="form-row"><span>{t(lang, 'fpsOpt')}</span><input type="checkbox" checked={settings.showFps} onChange={(e) => update({ showFps: e.target.checked })} /></label>
              <label className="form-row"><span>{t(lang, 'parallaxOpt')}</span><input type="checkbox" checked={settings.parallax} onChange={(e) => update({ parallax: e.target.checked })} /></label>
              <label className="form-row"><span>{t(lang, 'glowOpt')}</span><input type="checkbox" checked={settings.cursorGlow} onChange={(e) => update({ cursorGlow: e.target.checked })} /></label>
            </>
          )}

          {cat === 'learn' && (
            <>
              <label className="form-row"><span>{t(lang, 'soundsOpt')}</span><input type="checkbox" checked={settings.sounds} onChange={(e) => update({ sounds: e.target.checked })} /></label>
              <label className="form-row"><span>{t(lang, 'pronunciationOpt')}</span><input type="checkbox" checked={settings.pronunciation} onChange={(e) => update({ pronunciation: e.target.checked })} /></label>
            </>
          )}

          {cat === 'data' && (
            <>
              <ProfileSection lang={lang} />
              <div className="form-row"><span>{t(lang, 'cacheSizeWord')}: {cache === null ? '…' : mb(cache)}</span>
                <button className="chip" onClick={async () => { await window.osteo.clearCache(); setCache(await window.osteo.cacheSize()); onToast(t(lang, 'clearedWord')); }}>{t(lang, 'clearCache')}</button></div>
              <div className="form-row"><span>{t(lang, 'recentSearches')} · {t(lang, 'recentWord')}</span>
                <button className="chip" onClick={async () => { onProgress(await window.osteo.clearHistory()); onToast(t(lang, 'clearedWord')); }}>{t(lang, 'clearHistory')}</button></div>
              <div className="form-row"><span>JSON</span><span className="btn-row">
                <button className="chip" onClick={async () => { const p = await window.osteo.exportProgress(); if (p) onToast(`${t(lang, 'exportedTo')} ${p}`); }}>{t(lang, 'exportProgress')}</button>
                <button className="chip" onClick={async () => { const r = await window.osteo.importProgress(); if (r.ok && r.progress) { onProgress(r.progress); onToast(t(lang, 'importedOk')); } else if (r.message !== 'cancelled') onToast(`${t(lang, 'importFailed')}: ${r.message}`); }}>{t(lang, 'importProgress')}</button></span></div>
              <div className="form-row danger-zone"><span>{t(lang, 'resetApp')}</span><button className="chip danger" onClick={() => void window.osteo.resetApp()}>{t(lang, 'resetApp')}</button></div>
            </>
          )}
        </div>

        <h4>{nl ? 'Delen en feedback' : 'Share and feedback'}</h4>
        <div className="form-row"><span>{nl ? 'Wat vind je van de app?' : 'What do you think of the app?'}</span><span className="btn-row">
          <button className="chip" onClick={() => { onClose(); void import('../extras/rate').then((m) => m.openRate()); }}>{nl ? 'Beoordelen' : 'Rate'}</button>
          <button className="chip" onClick={() => { onClose(); void import('../extras/feedback').then((m) => m.openFeedback()); }}>{nl ? 'Feedback sturen' : 'Send feedback'}</button>
          <button className="chip" onClick={() => { void import('../extras/rate').then((m) => m.shareApp()); }}>{nl ? 'App delen' : 'Share the app'}</button>
          <button className="chip" onClick={() => { onClose(); void import('../extras/installHint').then((m) => m.showInstallHelp()); }}>{nl ? 'App downloaden' : 'Get the app'}</button>
          <button className="chip" onClick={() => { onClose(); void import('../extras/tour3d').then((m) => m.startTour3d(true)); }}>{nl ? 'Rondleiding' : 'Tour'}</button></span></div>
        <div className="modal-foot"><button className="primary" onClick={onClose}>{t(lang, 'doneWord')}</button></div>
      </div>
    </div>
  );
}

interface OnboardProps { lang: Lang; fullName: string; settings: Settings; dark: boolean; update: Patch; onDone: () => void }

export function Onboarding({ lang, fullName, settings, dark, update, onDone }: OnboardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  useDialog(ref, onDone);
  const titles: Key[] = ['obLanguage', 'obTheme', 'obAccent'];
  return (
    <div className="modal-backdrop">
      <div ref={ref} className="modal glass onboarding" role="dialog" aria-modal="true" aria-labelledby="ob-title">
        <div className="kicker">{t(lang, 'welcome')}</div>
        <h3 className="ob-app">{fullName}</h3>
        <div className="steps" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className={i === step ? 'on' : i < step ? 'done' : ''} />)}</div>
        <h4 id="ob-title" key={step} className="ob-step">{t(lang, 'stepWord')} {step + 1}/3 · {t(lang, titles[step])}</h4>
        <div className="ob-body" key={'b' + step}>
          {step === 0 && <Segmented<Settings['language']> label={t(lang, 'language')} value={settings.language} options={[['nl', 'Nederlands'], ['en', 'English']]} onChange={(v) => update({ language: v })} />}
          {step === 1 && <Segmented<Settings['theme']> label={t(lang, 'theme')} value={settings.theme} options={[['system', t(lang, 'systemWord')], ['dark', t(lang, 'darkWord')], ['light', t(lang, 'lightWord')]]} onChange={(v) => update({ theme: v })} />}
          {step === 2 && <AccentPicker lang={lang} value={settings.accent} dark={dark} onChange={(a) => update({ accent: a })} />}
        </div>
        <p className="muted small">{t(lang, 'disclaimer')}</p>
        <div className="modal-foot">
          <button className="chip" onClick={onDone}>{t(lang, 'skipWord')}</button>
          <button className="primary" onClick={() => (step < 2 ? setStep(step + 1) : onDone())}>{step < 2 ? t(lang, 'nextWord') : t(lang, 'startWord')}</button>
        </div>
      </div>
    </div>
  );
}

// The shortcuts, grouped by kind; each group opens on request (the first one stays closed too, so the list is short).
const SHORTCUT_GROUPS: [string, string, [string, Key][]][] = [
  ['Navigatie', 'Navigation', [['Ctrl+K', 'scPalette'], ['Ctrl+F', 'scSearch'], ['Alt+← / Alt+→', 'scBackFwd'], ['Home', 'scHome'], ['Esc', 'scEsc']]],
  ['Weergave', 'View', [['L', 'scLabels'], ['X', 'scXray'], ['I', 'scInfo'], ['[', 'scLeft'], ['F11', 'scFullscreen']]],
  ['Leren', 'Learning', [['F', 'scFav'], ['M', 'scLearned']]],
  ['Hulp', 'Help', [['? / F1', 'scHelp']]],
];

export function ShortcutsDialog({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onClose);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div ref={ref} className="modal glass" role="dialog" aria-modal="true" aria-labelledby="sc-title" onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-head"><h3 id="sc-title">{t(lang, 'shortcutsTitle')}</h3><button className="icon-btn" onClick={onClose} aria-label={t(lang, 'close')}><Icon name="close" /></button></header>
        <div className="shortcut-groups">
          {SHORTCUT_GROUPS.map(([nlName, enName, items]) => (
            <details key={enName} className="shortcut-group">
              <summary>{lang === 'nl' ? nlName : enName}</summary>
              <dl className="shortcut-list">{items.map(([k, d]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{t(lang, d)}</dd></div>)}</dl>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}

interface ConfirmProps { lang: Lang; title: string; text: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }

/** Confirmation before anything is deleted. Focus starts on "Cancel" so Enter never deletes by accident. */
export function ConfirmDialog({ lang, title, text, confirmLabel, onConfirm, onCancel }: ConfirmProps) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onCancel);
  return (
    <div className="modal-backdrop" onMouseDown={onCancel}>
      <div ref={ref} className="modal glass" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text" onMouseDown={(e) => e.stopPropagation()}>
        <h3 id="confirm-title">{title}</h3>
        <p id="confirm-text">{text}</p>
        <div className="modal-foot">
          <button className="chip" autoFocus onClick={onCancel}>{t(lang, 'cancelWord')}</button>
          <button className="chip danger" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
