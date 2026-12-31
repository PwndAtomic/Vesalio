// About: short and sleek. Tabs: About, Controls (every button and key), Sources (credits), Licences.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Bootstrap, CreditEntry, LegalBundle } from '../../shared/types';
import { t, type Lang } from '../i18n';
import { useDialog } from './useDialog';
import { Icon, Skeleton } from './States';
import { CreditsPage } from './CreditsPage';
import '../about.css';

type Tab = 'about' | 'controls' | 'credits' | 'licenses';

function CreditCard({ lang, e }: { lang: Lang; e: CreditEntry }) {
  return (
    <li className="credit">
      <div className="credit-head"><strong>{e.name}</strong> <span className="tag">{e.license}</span></div>
      <p className="credit-attr">{e.attribution}</p>
      <dl className="credit-meta">
        <dt>{t(lang, 'authorWord')}</dt><dd>{e.author}</dd>
        <dt>{t(lang, 'linkWord')}</dt><dd><code>{e.sourceUrl}</code></dd>
        <dt>{t(lang, 'licenseWord')}</dt><dd><code>{e.licenseUrl}</code></dd>
      </dl>
    </li>
  );
}

const LICENCES: { name: string; use: [string, string]; url: string }[] = [
  { name: 'CC BY-SA 4.0', use: ['3D-modellen (Z-Anatomy, BodyParts3D)', '3D models (Z-Anatomy, BodyParts3D)'], url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  { name: 'CC BY-SA 3.0', use: ['Beschrijvingen uit Wikipedia', 'Descriptions from Wikipedia'], url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
  { name: 'CC BY-NC 4.0', use: ['Anatomy Standard: termen en afbeeldingen (alleen niet-commercieel)', 'Anatomy Standard: terms and pictures (non-commercial only)'], url: 'https://creativecommons.org/licenses/by-nc/4.0/' },
  { name: 'MIT', use: ['De programmacode van deze app', 'The program code of this app'], url: 'https://opensource.org/license/mit' },
];

const EMPTY_LEGAL: LegalBundle = { credits: null, thirdParty: '', licenses: [] };

type Row = [string, string];
interface Card { title: string; rows: Row[] }

function controls(nl: boolean): Card[] {
  const T = (a: string, b: string): string => (nl ? a : b);
  return [
    { title: T('Muis', 'Mouse'), rows: [
      [T('Slepen', 'Drag'), T('draaien', 'turn')], [T('Scrollen', 'Scroll'), T('zoomen', 'zoom')], [T('Rechts slepen', 'Right-drag'), T('verschuiven', 'move')],
      [T('Klik', 'Click'), T('selecteren', 'select')], [T('Tweede klik', 'Second click'), T('onderdeel apart', 'part on its own')], [T('Klik ernaast', 'Click away'), T('terug naar het hele lichaam', 'back to the whole body')],
    ] },
    { title: T('Aanraken', 'Touch'), rows: [
      [T('1 vinger slepen', 'Drag 1 finger'), T('draaien', 'turn')], [T('Knijpen', 'Pinch'), T('zoomen', 'zoom')], [T('2 vingers slepen', 'Drag 2 fingers'), T('verschuiven', 'move')],
      [T('Tikken', 'Tap'), T('selecteren', 'select')], [T('Tweede tik', 'Second tap'), T('onderdeel apart', 'part on its own')], [T('Ernaast tikken', 'Tap away'), T('terug naar het hele lichaam', 'back to the whole body')],
    ] },
    { title: T('Toetsenbord', 'Keyboard'), rows: [
      [T('Pijltjes', 'Arrows'), T('draaien', 'turn')], ['Z Q S D', T('verschuiven', 'move')], ['A / E  of  + / \u2212', T('zoomen', 'zoom')], ['Home', T('hele lichaam', 'whole body')],
      ['Ctrl + K', T('opdrachten en zoeken', 'commands and search')], ['L', T('namen aan/uit', 'names on/off')], ['X', T('r\u00f6ntgen aan/uit', 'x-ray on/off')],
      ['F', T('favoriet', 'favourite')], ['M', T('geleerd', 'learned')], ['I', T('infopaneel', 'info panel')], ['Esc', T('terug naar het hele lichaam', 'back to the whole body')], ['? / F1', T('sneltoetsen', 'shortcuts')],
    ] },
    { title: T('Links (computer)', 'Left (computer)'), rows: [
      [T('Lagen, Regio\u2019s, Mijn lijst', 'Layers, Regions, My list'), T('panelen', 'panels')], [T('Zoeken', 'Search'), 'Ctrl + K'],
      [T('Leren', 'Learn'), T('Atlas, Cursus, CT, Oor 3D, MRCS, Zenuwkaarten', 'Atlas, Course, CT, Ear 3D, MRCS, Nerve maps')], ['Quiz', T('vragen en flashcards', 'questions and flashcards')],
      [T('Gereedschap', 'Tools'), T('weergave en niveau', 'display and level')], ['Info', T('infopaneel', 'info panel')], [T('Instellingen', 'Settings'), T('thema, namen, kwaliteit, privacy', 'theme, names, quality, privacy')],
      [T('Over', 'About'), T('dit scherm', 'this screen')], ['NL / EN', T('taal', 'language')],
    ] },
    { title: T('Rechts (computer)', 'Right (computer)'), rows: [
      [T('Kubus', 'Cube'), T('kijkrichting, klik een zijde', 'view direction, click a side')], [T('Verschuifpad', 'Move pad'), T('omhoog, omlaag, links, rechts, hele lichaam', 'up, down, left, right, whole body')],
      [T('Draaipad', 'Turn pad'), T('draaien, kantelen, in- en uitzoomen', 'turn, tilt, zoom in and out')],
      [T('Weergave', 'Display'), T('r\u00f6ntgen, namen, alles tonen, doorsnede, doorzichtigheid, uit elkaar, vorige/volgende, 3D-print', 'x-ray, names, show all, section, opacity, spread, previous/next, 3D print')],
    ] },
    { title: T('Telefoon (onderbalk)', 'Phone (bottom bar)'), rows: [
      [T('Verken', 'Explore'), T('hele lichaam, tikken om te selecteren', 'whole body, tap to select')], [T('Studie', 'Study'), T('richting kiezen, knijpen om te zoomen', 'choose a direction, pinch to zoom')],
      [T('Lagen', 'Layers'), T('lagen en lijst', 'layers and list')], [T('Leren', 'Learn'), T('quiz en flashcards', 'quiz and flashcards')], [T('Meer', 'More'), T('instellingen, gereedschap, over', 'settings, tools, about')],
    ] },
  ];
}

export default function About({ lang, boot, onClose }: { lang: Lang; boot: Bootstrap; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>('about');
  const [legal, setLegal] = useState<LegalBundle | null>(null);
  const [licenseName, setLicenseName] = useState<string>('');
  useDialog(ref, onClose);
  useEffect(() => {
    let alive = true;
    void window.osteo.getLegal()
      .then((l) => {
        if (!alive) return;
        const safe: LegalBundle = { credits: l?.credits ?? null, thirdParty: typeof l?.thirdParty === 'string' ? l.thirdParty : '', licenses: Array.isArray(l?.licenses) ? l.licenses : [] };
        setLegal(safe);
        setLicenseName(safe.licenses[0]?.name ?? '');
      })
      .catch(() => { if (alive) setLegal(EMPTY_LEGAL); });
    return () => { alive = false; };
  }, []);
  const nl = lang === 'nl';
  const tabs: [Tab, string][] = [['about', t(lang, 'aboutTab')], ['controls', nl ? 'Besturing' : 'Controls'], ['credits', nl ? 'Bronnen' : 'Sources'], ['licenses', t(lang, 'licensesTab')]];
  const link = (href: string, text: string): ReactNode => <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>;
  // About closes first (its focus trap would pull the cursor out of the form), then the feedback form opens over the app
  const feedback = (): void => { onClose(); void import('../extras/feedback').then((m) => m.openFeedback()); };
  const rate = (): void => { onClose(); void import('../extras/rate').then((m) => m.openRate()); };
  const share = (): void => { void import('../extras/rate').then((m) => m.shareApp()); };
  const install = (): void => { onClose(); void import('../extras/installHint').then((m) => m.showInstallHelp()); };
  const tour = (): void => { onClose(); void import('../extras/tour3d').then((m) => m.startTour3d(true)); };

  // Anatomy Standard is always listed, also when the credits file does not mention it
  const as = boot.anatomyStandard?.source;
  const asEntry: CreditEntry = {
    id: 'anatomy-standard', kind: 'terminology', name: 'Anatomy Standard', author: as?.authors || 'anatomystandard.com',
    license: as?.license || 'CC BY-NC 4.0', licenseUrl: as?.licenseUrl || 'https://creativecommons.org/licenses/by-nc/4.0/', sourceUrl: as?.url || 'https://anatomystandard.com/',
    attribution: as?.attribution || (nl ? 'Anatomische termen en afbeeldingen van anatomystandard.com, onder CC BY-NC 4.0 (alleen niet-commercieel gebruik).' : 'Anatomical terms and pictures from anatomystandard.com, under CC BY-NC 4.0 (non-commercial use only).'),
    bundled: !!boot.anatomyStandard, status: '', usedFor: 'terms',
  };
  const base = legal?.credits?.entries ?? [];
  const entries: CreditEntry[] = base.some((e) => /anatomy\s*standard/i.test(e.name + ' ' + e.id)) ? base : [...base, asEntry];

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div ref={ref} className="modal glass wide about" role="dialog" aria-modal="true" aria-labelledby="about-title" onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-head"><h3 id="about-title">{boot.config.fullName}<span className="about-pill">v{boot.config.version}</span></h3><button className="icon-btn" onClick={onClose} aria-label={t(lang, 'close')}><Icon name="close" /></button></header>
        <div className="tabs" role="tablist">
          {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'selected' : ''} onClick={() => setTab(id)}>{label}</button>)}
        </div>

        {tab === 'about' && <p><a href={lang === 'nl' ? './nl/anatomie/' : './learn/'} target="_blank" rel="noopener">{nl ? 'Gratis online anatomiegids' : 'Free online anatomy study guide'}</a></p>}
        {tab === 'about' && (
          <div className="about-body">
            <p className="about-lead">{nl ? 'Anatavio is een gratis 3D-atlas van de menselijke anatomie om mee te studeren: skelet, spieren, zenuwen, vaten en organen, met quiz en flashcards. Genoemd naar Andreas Vesalius, grondlegger van de moderne anatomie.' : 'Anatavio is a free 3D atlas of human anatomy for studying: skeleton, muscles, nerves, vessels and organs, with quizzes and flashcards. Named after Andreas Vesalius, the founder of modern anatomy.'}</p>
            <dl className="about-rows">
              <div><dt>{nl ? 'Gemaakt door' : 'Made by'}</dt><dd>{link('https://github.com/PwndAtomic/Vesalio-Old', 'PwndAtomic')} {'\u00b7'} {nl ? 'Met \u2665 in ' : 'With \u2665 in '}{link('https://en.wikipedia.org/wiki/Poonch_Jagir', 'Poonch')}<br />{nl ? 'Met behulp van AI.' : 'With the help of AI.'}</dd></div>
              <div><dt>{nl ? 'Doel' : 'Purpose'}</dt><dd>{nl ? 'Alleen om te leren, niet voor diagnose of behandeling.' : 'For learning only, not for diagnosis or treatment.'}</dd></div>
              <div><dt>Privacy</dt><dd>{nl
                ? 'Geen account, geen reclame. Alleen anonieme tellers. Uitzetten kan bij Instellingen. Je voortgang blijft op je toestel.'
                : 'No account, no ads. Only anonymous counters. You can turn them off in Settings. Your progress stays on your device.'}</dd></div>
              <div><dt>{nl ? 'Licentie' : 'Licence'}</dt><dd>{nl ? 'Modellen en teksten zijn CC BY-SA en blijven dat bij hergebruik. ' : 'Models and texts are CC BY-SA and stay so when reused. '}<a href="#" onClick={(e) => { e.preventDefault(); setTab('licenses'); }}>{nl ? 'Alle licenties' : 'All licences'}</a></dd></div>
              <div><dt>Feedback</dt><dd>{nl ? 'Een klacht, een fout, een idee of een compliment? Stuur het gerust. Er gaat niets weg zonder dat je zelf op Versturen drukt.' : 'A complaint, a bug, an idea or a compliment? Please send it. Nothing leaves until you press Send yourself.'}<br /><button className="primary" style={{ marginTop: 8 }} onClick={feedback}>{nl ? 'Feedback of klacht sturen' : 'Send feedback or a complaint'}</button> <button className="chip" style={{ marginTop: 8 }} onClick={rate}>{nl ? 'Wat vind je van de app?' : 'What do you think of the app?'}</button> <button className="chip" style={{ marginTop: 8 }} onClick={share}>{nl ? 'App delen' : 'Share the app'}</button> <button className="chip" style={{ marginTop: 8 }} onClick={install}>{nl ? 'App downloaden of installeren' : 'Get or install the app'}</button> <button className="chip" style={{ marginTop: 8 }} onClick={tour}>{nl ? 'Rondleiding 3D-model' : 'Tour of the 3D model'}</button></dd></div>
            </dl>
          </div>
        )}

        {tab === 'controls' && (
          <div className="about-body">
            <div className="keys-grid">
              {controls(nl).map((c) => (
                <section className="keys-card" key={c.title}>
                  <h4>{c.title}</h4>
                  <ul>{c.rows.map(([k, d]) => <li key={k + d}><kbd>{k}</kbd><span>{d}</span></li>)}</ul>
                </section>
              ))}
            </div>
          </div>
        )}

        {tab === 'credits' && <CreditsPage lang={lang} />}
        {(false as boolean) && (
          <div className="about-body">
            {!legal && <Skeleton lines={5} label={t(lang, 'loading')} />}
            {legal && (
              <>
                {legal.credits && <p className="lic-note">{legal.credits.shareAlikeNote}</p>}
                <ul className="credit-list">{entries.map((e) => <CreditCard key={e.id} lang={lang} e={e} />)}</ul>
              </>
            )}
          </div>
        )}

        {tab === 'licenses' && (
          <div className="about-body">
            <p className="lic-note">{nl ? 'Wat je gebruikt of aanpast moet de bronvermelding houden. Wat uit CC BY-SA komt, blijft onder dezelfde licentie. Dit is een samenvatting, geen juridisch advies.' : 'What you use or change must keep the credit. What comes from CC BY-SA stays under the same licence. This is a summary, not legal advice.'}</p>
            <ul className="lic-list">
              {LICENCES.map((l) => <li key={l.name}><strong>{l.name}</strong><span>{nl ? l.use[0] : l.use[1]}</span>{link(l.url, nl ? 'volledige tekst' : 'full text')}</li>)}
            </ul>
            {!legal && <Skeleton lines={4} label={t(lang, 'loading')} />}
            {legal && legal.thirdParty && (
              <>
                <h4>{t(lang, 'thirdPartyTitle')}</h4>
                <pre className="license-text" tabIndex={0}>{legal.thirdParty}</pre>
              </>
            )}
            {legal && legal.licenses.length > 0 && (
              <>
                <h4>{t(lang, 'licenseTexts')}</h4>
                <select aria-label={t(lang, 'licenseTexts')} value={licenseName} onChange={(e) => setLicenseName(e.target.value)}>
                  {legal.licenses.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
                </select>
                <pre className="license-text" tabIndex={0}>{legal.licenses.find((l) => l.name === licenseName)?.text ?? ''}</pre>
              </>
            )}
          </div>
        )}
        <div className="modal-foot"><button className="primary" onClick={onClose}>{t(lang, 'close')}</button></div>
      </div>
    </div>
  );
}
