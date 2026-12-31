import { enqueueNotice } from './noticeQueue';
// "What do you think of the app?": a small popup with a star rating, a Share button and a button for the feedback form. It comes by itself 60 seconds after the app has started, at every visit.
// "Share the app": a second small popup with a Share button, 20 seconds after the app has started, at every visit until the person has used the Share button (localStorage osteo.share.done). It closes by itself after 15 seconds.
// The same actions sit permanently in Settings and in About (see scripts/rate-patch.mjs), and call openRate() and shareApp() from here.
// The stars are kept on this device (localStorage 'osteo.rate') and are also counted, anonymously, in the statistics service (osteoatlas-stats) as usage events: rate_1 ... rate_5 (the final star after the person stopped tapping),
// rate_shown (the popup came up by itself), share_shown (the share popup came up by itself) and share_app (the Share button was used). Only a count goes out with the next beat of the statistics, nothing that identifies a person, and nothing at all when the statistics are switched off (Settings, Profile).
// The feedback form (feedback.tsx) sends a message only when the person presses Send.
// The popups wait while a dialog, a panel on the phone, a tour, the Extra menu or the install card is open,
// while the model is being turned, while the page is hidden or the presentation view is on.
import { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { openFeedback } from './feedback';
import './rate.css';

const KEY = 'osteo.rate';
const K_SHARED = 'osteo.share.done';
const SITE = 'https://pwndatomic.github.io/Vesalio-Old/';
const DELAY_MS = 60000;
const SHARE_DELAY_MS = 20000;
const SHARE_AUTO_MS = 15000;
const SETTLE_MS = 3000;

interface Saved { shownAt?: number; rating?: number; answered?: boolean }
const read = (): Saved => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Saved; } catch { return {}; } };
const write = (p: Partial<Saved>): void => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...p })); } catch { /* storage not available */ } };
const sharedBefore = (): boolean => { try { return localStorage.getItem(K_SHARED) === '1'; } catch { return false; } };

/** Counts one anonymous usage event (only while the statistics are on; see profile.ts). */
const count = (name: string): void => { void import('../profile').then((m) => m.track(name)).catch(() => undefined); };

const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (isNl() ? a : b);

/** The address that is shared: the site you are on, or the public site when this is an app. */
export function appUrl(): string {
  const web = /^https?:$/.test(location.protocol) && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1';
  return web ? location.origin + location.pathname : SITE;
}

function toast(text: string): void {
  const el = document.createElement('div');
  el.className = 'rt-toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 4000);
}

/** Opens the share sheet of the device; without one the link is copied. */
export async function shareApp(): Promise<void> {
  const url = appUrl();
  const text = T('Anatavio: een gratis 3D-atlas van de menselijke anatomie om mee te studeren. Geen account en geen reclame.', 'Anatavio: a free 3D atlas of human anatomy for studying. No account and no ads.');
  write({ answered: true });
  try { localStorage.setItem(K_SHARED, '1'); } catch { /* storage not available */ }
  count('share_app');
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (typeof nav.share === 'function') {
    try { await nav.share({ title: 'Anatavio', text, url }); return; } catch (e) { if ((e as Error | undefined)?.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast(T('Link gekopieerd. Plak hem waar je wilt.', 'Link copied. Paste it wherever you like.')); } catch { toast(url); }
}

function RatePopup({ onClose }: { onClose: () => void }) {
  const [rating, setRating] = useState(0);
  const latest = useRef(0);
  const sent = useRef(0);
  const timer = useRef(0);
  // the final star is counted once: a moment after the last tap, or when the popup closes
  const flush = (): void => {
    window.clearTimeout(timer.current);
    if (latest.current > 0 && sent.current !== latest.current) { sent.current = latest.current; count('rate_' + latest.current); }
  };
  const pick = (n: number): void => {
    setRating(n); latest.current = n; write({ rating: n, answered: true });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SETTLE_MS);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); flush(); };
    // flush only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);
  return (
    <div className="rt-pop glass" role="dialog" aria-label={T('Wat vind je van Anatavio?', 'What do you think of Anatavio?')}>
      <button className="rt-x" onClick={onClose} aria-label={T('Sluiten', 'Close')}>×</button>
      <h3>{T('Wat vind je van Anatavio?', 'What do you think of Anatavio?')}</h3>
      <div className="rt-stars" role="radiogroup" aria-label={T('Beoordeling', 'Rating')}>
        {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={rating === n} aria-label={n + ' / 5'} className={'rt-star' + (n <= rating ? ' on' : '')} onClick={() => pick(n)}>★</button>)}
      </div>
      {rating === 0 && <p className="rt-note">{T('Tik op een ster. Alleen het aantal sterren wordt anoniem geteld, zonder naam of adres.', 'Tap a star. Only the number of stars is counted, anonymously, with no name or address.')}</p>}
      {rating >= 4 && <p className="rt-note">{T('Fijn om te horen! Help andere studenten Anatavio te vinden en deel de app.', 'Great to hear! Help other students find Anatavio and share the app.')}</p>}
      {rating > 0 && rating <= 3 && <p className="rt-note">{T('Bedankt voor je eerlijkheid. Vertel ons wat beter kan.', 'Thanks for being honest. Tell us what could be better.')}</p>}
      <div className="rt-actions">
        <button className="primary" onClick={() => { void shareApp(); }}>{T('App delen', 'Share the app')}</button>
        <button className="chip" onClick={() => { onClose(); openFeedback(); }}>{T('Feedback sturen', 'Send feedback')}</button>
        <button className="chip" onClick={onClose}>{T('Later', 'Later')}</button>
      </div>
    </div>
  );
}

function SharePopup({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    const auto = window.setTimeout(onClose, SHARE_AUTO_MS);
    return () => { window.removeEventListener('keydown', key); window.clearTimeout(auto); };
  }, [onClose]);
  return (
    <div className="rt-pop glass" role="dialog" aria-label={T('Deel Anatavio', 'Share Anatavio')}>
      <button className="rt-x" onClick={onClose} aria-label={T('Sluiten', 'Close')}>×</button>
      <h3>{T('Help andere studenten Anatavio te vinden', 'Help other students find Anatavio')}</h3>
      <p className="rt-note">{T('Deel de gratis app met een klasgenoot.', 'Share the free app with a classmate.')}</p>
      <div className="rt-actions">
        <button className="primary" onClick={() => { onClose(); void shareApp(); }}>{T('App delen', 'Share the app')}</button>
        <button className="chip" onClick={onClose}>{T('Later', 'Later')}</button>
      </div>
    </div>
  );
}

let host: HTMLDivElement | null = null;
let root: Root | null = null;
let shareHost: HTMLDivElement | null = null;
let shareRoot: Root | null = null;

/** Opens the popup now (from Settings and About, and after 60 seconds). */
export function openRate(): void {
  if (host) return;
  host = document.createElement('div');
  host.className = 'rt-host';
  document.body.appendChild(host);
  root = createRoot(host);
  const close = (): void => { root?.unmount(); host?.remove(); root = null; host = null; };
  root.render(<RatePopup onClose={close} />);
}

/** Opens the share popup (20 seconds after the start). */
function openSharePrompt(): void {
  if (shareHost) return;
  shareHost = document.createElement('div');
  shareHost.className = 'rt-host';
  document.body.appendChild(shareHost);
  shareRoot = createRoot(shareHost);
  const close = (): void => { shareRoot?.unmount(); shareHost?.remove(); shareRoot = null; shareHost = null; };
  shareRoot.render(<SharePopup onClose={close} />);
}

let started = false;
/** Starts the timers, once per page: the share popup after 20 seconds, the feedback popup after 60 seconds. */
export function startRatePrompt(): void {
  if (started) return;
  started = true;
  if (!sharedBefore()) {
    enqueueNotice({key:'share',priority:12,delay:SHARE_DELAY_MS,ready:true,run:()=>{
      if(host || shareHost || sharedBefore())return;
      count('share_shown'); openSharePrompt();
    }});
  }
  enqueueNotice({key:'rating',priority:10,delay:DELAY_MS,ready:true,run:()=>{
    if(host || shareHost)return;
    write({shownAt:Date.now()}); count('rate_shown'); openRate();
  }});
}
