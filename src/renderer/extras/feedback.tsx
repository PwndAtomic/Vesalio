// Feedback, complaints and ideas: a small form that sends one message to the statistics service (osteoatlas-stats, route /feedback).
// Sent ONLY when the person presses "Send" (also when the anonymous statistics are switched off). Nothing is sent before that, and the message is never added to the usage numbers.
// What goes out: the kind, the text, an optional way to reach the person (only if they type one), and, if the box is ticked, the technical details that are shown in the form
// (version, kind of device, screen size, language, theme and the last error messages of this page, links cut out). No name, no address, no device number.
// The service keeps the messages for 180 days and only the owner can read them (see FEEDBACK.md of osteoatlas-stats).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import './feedback.css';

declare const __OSTEO_APP__: string | undefined;
declare const __OSTEO_BUILD__: string | undefined;

// the same address as in src/renderer/profile.ts
const STATS_URL = 'https://osteoatlas-stats.pwndatomic.workers.dev';
const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (isNl() ? a : b);
const KINDS: [string, string, string][] = [
  ['complaint', 'Klacht', 'Complaint'],
  ['problem', 'Probleem of fout', 'Problem or bug'],
  ['idea', 'Idee of wens', 'Idea or wish'],
  ['praise', 'Compliment', 'Praise'],
  ['other', 'Iets anders', 'Something else'],
];

function platform(): string {
  const ua = navigator.userAgent || '';
  if (ua.includes('Electron')) return 'desktop';
  if (location.protocol === 'capacitor:') return 'ios';
  if (location.hostname === 'localhost' && /Android/i.test(ua)) return 'android';
  return 'web';
}

/** The technical details that can go with the message. They are shown to the person before sending. */
function techInfo(): Record<string, unknown> {
  const errs = (((window as any).__osteoErrors ?? []) as string[]).slice(-5).map((e) => String(e).replace(/https?:\/\/\S+/g, '[link]').slice(0, 160));
  return {
    version: typeof __OSTEO_APP__ === 'string' ? __OSTEO_APP__ : '?',
    build: typeof __OSTEO_BUILD__ === 'string' ? __OSTEO_BUILD__ : 'dev',
    platform: platform(),
    screen: window.innerWidth + 'x' + window.innerHeight,
    language: document.documentElement.lang || '?',
    theme: document.documentElement.getAttribute('data-theme') || '?',
    errors: errs,
  };
}

type State = 'edit' | 'sending' | 'done' | 'error' | 'busy' | 'refused';

function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState('problem');
  const [msg, setMsg] = useState('');
  const [contact, setContact] = useState('');
  const [tech, setTech] = useState(true);
  const [hp, setHp] = useState('');
  const [state, setState] = useState<State>('edit');
  const area = useRef<HTMLTextAreaElement>(null);
  const info = techInfo();
  const techText = JSON.stringify(info, null, 1);

  useEffect(() => {
    area.current?.focus();
    const key = (ev: KeyboardEvent): void => { if (ev.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const tooShort = msg.trim().length < 10;
  const send = (): void => {
    if (tooShort || state === 'sending') return;
    setState('sending');
    const body = JSON.stringify({ kind, msg: msg.trim().slice(0, 1500), contact: contact.trim().slice(0, 80), tech: tech ? techText.slice(0, 1200) : '', platform: platform(), version: info.version, lang: (document.documentElement.lang || 'en').slice(0, 2), hp });
    fetch(STATS_URL + '/feedback', { method: 'POST', mode: 'cors', credentials: 'omit', headers: { 'Content-Type': 'text/plain' }, body })
      .then((r) => setState(r.ok ? 'done' : r.status === 429 ? 'busy' : r.status === 403 ? 'refused' : 'error'))
      .catch(() => setState('error'));
  };
  const copy = (): void => { try { void navigator.clipboard.writeText('[' + kind + '] ' + msg + (tech ? '\n\n' + techText : '')); } catch { /* clipboard not available */ } };

  return (
    <div className="fb-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fb-box" role="dialog" aria-modal="true" aria-label={T('Feedback of klacht', 'Feedback or complaint')}>
        <header className="fb-top"><h2>{T('Feedback of klacht', 'Feedback or complaint')}</h2><button className="fb-x" onClick={onClose} aria-label={T('Sluiten', 'Close')}>×</button></header>
        {state === 'done' ? (
          <div className="fb-body">
            <p className="fb-big">{T('Bedankt! Je bericht is verstuurd.', 'Thank you! Your message was sent.')}</p>
            <p className="fb-note">{T('Het wordt gelezen door de maker van de app. Je krijgt alleen antwoord als je een contactgegeven hebt ingevuld.', 'It is read by the maker of the app. You only get a reply if you filled in a way to reach you.')}</p>
            <div className="fb-actions"><button className="fb-btn on" onClick={onClose}>{T('Sluiten', 'Close')}</button></div>
          </div>
        ) : (
          <div className="fb-body">
            <div className="fb-chips" role="radiogroup" aria-label={T('Soort bericht', 'Kind of message')}>
              {KINDS.map(([id, nl, en]) => <button key={id} role="radio" aria-checked={kind === id} className={'fb-chip' + (kind === id ? ' on' : '')} onClick={() => setKind(id)}>{T(nl, en)}</button>)}
            </div>
            <label className="fb-label" htmlFor="fb-msg">{T('Wat wil je kwijt?', 'What would you like to tell us?')}</label>
            <textarea id="fb-msg" ref={area} className="fb-area" rows={6} maxLength={1500} value={msg} onChange={(e) => setMsg(e.target.value)}
              placeholder={kind === 'complaint' ? T('Wat ging er niet goed, en wat had je verwacht?', 'What went wrong, and what did you expect?') : kind === 'problem' ? T('Wat deed je, wat gebeurde er, en wat had je verwacht?', 'What did you do, what happened, and what did you expect?') : T('Schrijf hier je bericht', 'Write your message here')} />
            <div className="fb-count">{msg.length}/1500</div>
            <label className="fb-label" htmlFor="fb-contact">{T('Hoe kunnen we je bereiken? (niet verplicht)', 'How can we reach you? (optional)')}</label>
            <input id="fb-contact" className="fb-input" maxLength={80} value={contact} onChange={(e) => setContact(e.target.value)} placeholder={T('E-mail of gebruikersnaam, alleen als je antwoord wilt', 'E-mail or username, only if you want a reply')} autoCapitalize="none" autoCorrect="off" />
            <input className="fb-hp" tabIndex={-1} aria-hidden="true" autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
            <label className="fb-check"><input type="checkbox" checked={tech} onChange={(e) => setTech(e.target.checked)} />{T('Technische gegevens meesturen (helpt om fouten te vinden)', 'Include technical details (helps to find errors)')}</label>
            {tech && <details className="fb-det"><summary>{T('Wat wordt er meegestuurd?', 'What is sent along?')}</summary><pre>{techText}</pre></details>}
            <p className="fb-note">{T('Er wordt alleen iets verstuurd als je op Versturen drukt, ook als de anonieme statistieken uit staan. Geen naam of adres, tenzij je dat zelf hierboven typt. Berichten worden na 180 dagen verwijderd.', 'Nothing is sent until you press Send, also when the anonymous statistics are off. No name or address unless you type one above. Messages are deleted after 180 days.')}</p>
            {state === 'error' && <p className="fb-err">{T('Versturen lukte niet (geen verbinding of de dienst reageert niet). Probeer het later nog eens, of kopieer je bericht.', 'Sending failed (no connection, or the service does not answer). Try again later, or copy your message.')}</p>}
            {state === 'busy' && <p className="fb-err">{T('Je hebt het net al een paar keer geprobeerd. Wacht even en probeer het later nog eens.', 'You have just sent a few messages. Wait a while and try again later.')}</p>}
            {state === 'refused' && <p className="fb-err">{T('Deze versie van de app mag geen berichten sturen. Werk de app bij of gebruik de website.', 'This version of the app may not send messages. Update the app or use the website.')}</p>}
            <div className="fb-actions">
              <button className="fb-btn" onClick={copy} disabled={tooShort}>{T('Kopieer bericht', 'Copy message')}</button>
              <button className="fb-btn on" onClick={send} disabled={tooShort || state === 'sending'}>{state === 'sending' ? T('Versturen…', 'Sending…') : T('Versturen', 'Send')}</button>
            </div>
            {tooShort && msg.length > 0 && <p className="fb-note">{T('Schrijf minstens 10 tekens.', 'Write at least 10 characters.')}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

let host: HTMLDivElement | null = null;
let root: Root | null = null;

/** Opens the feedback form over the app. */
export function openFeedback(): void {
  if (host) return;
  host = document.createElement('div');
  host.className = 'fb-host';
  document.body.appendChild(host);
  root = createRoot(host);
  const close = (): void => { root?.unmount(); host?.remove(); root = null; host = null; };
  root.render(<FeedbackDialog onClose={close} />);
}
