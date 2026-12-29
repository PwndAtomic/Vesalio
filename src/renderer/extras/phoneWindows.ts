// Phone overlap (phase 2): ONE active window at a time. phoneWindows.css hides the rating popup and the install card while a panel is open (they come back afterwards);
// here the windows that keep a state of their own are closed: the Extra menu when a panel opens. The tour windows are closed by phoneFix.ts and phoneUx.ts when a panel opens.
// Automatic notices wait while you work: the rating popup itself waits for panels, tours and turning (extras/rate.tsx) and only comes after three visits.
import './phoneWindows.css';

function tick(): void {
  if (!document.querySelector('.app.phone')) return;
  if (document.querySelector('.sheet:not(.quiz)') && document.querySelector('.ex-menu')) window.dispatchEvent(new Event('vesalio:extra'));
}

let raf = 0;
new MutationObserver(() => { if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; tick(); }); }).observe(document.body, { childList: true, subtree: true });
