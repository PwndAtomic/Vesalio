// iPad and other tablets: recognises them (iPadOS says "Macintosh" but has a touch screen; Android tablets have a coarse pointer and a short side of 600 px or more)
// and puts the classes is-tablet and is-portrait on <html>. extras/tablet.css does the rest (finger-sized buttons, no page zoom, narrower side panels in portrait).
// It also fixes the stale window size that iPad Safari reports straight after a rotation, so the 3D view and the panels re-fit.
// Started from extras/quizLayout.ts (startQuizLayout), which already runs once at the start of the app.
import './tablet.css';

export function isTablet(): boolean {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPod/.test(ua)) return false;
  const touch = (navigator.maxTouchPoints || 0) > 1;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return true;
  let coarse = false;
  try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch { /* no matchMedia */ }
  const shortSide = Math.min(screen.width || 0, screen.height || 0);
  return coarse && touch && shortSide >= 600;
}

let started = false;

export function startTablet(): void {
  if (started) return;
  started = true;
  const root = document.documentElement;
  const apply = (): void => {
    root.classList.toggle('is-tablet', isTablet());
    root.classList.toggle('is-portrait', window.innerHeight > window.innerWidth);
  };
  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', () => {
    // iPad Safari reports the old size for a moment: measure again, then let the viewer re-fit
    for (const ms of [150, 450]) window.setTimeout(() => { apply(); window.dispatchEvent(new Event('resize')); }, ms);
  });
  if (isTablet()) {
    // a pinch on the page itself (outside the 3D view) must not zoom the whole app
    document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  }
}
