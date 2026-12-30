// The 3D view comes back after the WebGL context is lost (point 9 of the plan).
// three.js already keeps the context from being thrown away for good (it calls preventDefault on "webglcontextlost") and sets itself up again on "webglcontextrestored".
// What it cannot know is the state of the viewer on top of it: the shadows are only redrawn when marked dirty, the labels and the post-processing targets have to be laid out again.
// So: say that the view is being restored, and when it is back mark everything dirty, resize and draw. When it has not come back within 4 seconds, a banner offers a reload.
// For a test: window.__vsLoseContext() in the console loses the context and gives it back after 1.5 s (or window.__vsLoseContext(0) to lose it for good).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { T, toast } from './ui18';
import { announce } from './a11y';

const WAIT_MS = 4000;
const log = (level: 'info' | 'warn', msg: string): void => { try { (window as any).osteo?.log?.(level, 'contextRecovery: ' + msg); } catch { /* the log is only a help */ } };

export function startContextRecovery(e: any): void {
  const cv: HTMLCanvasElement | undefined = e.renderer?.domElement;
  if (!cv || (cv as any).__vsCtx) return;
  (cv as any).__vsCtx = true;
  let lost = false, timer = 0;
  let banner: HTMLElement | null = null;

  const hideBanner = (): void => { banner?.remove(); banner = null; };
  const showBanner = (): void => {
    if (banner) return;
    const b = document.createElement('div');
    b.className = 'vs-ctx-banner';
    b.setAttribute('role', 'alert');
    const msg = document.createElement('span');
    msg.textContent = T('De 3D-weergave is gestopt. Probeer het opnieuw te laden.', 'The 3D view has stopped. Try to load it again.');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'chip'; btn.textContent = T('Opnieuw laden', 'Reload');
    btn.addEventListener('click', () => { location.reload(); });
    b.append(msg, btn);
    document.body.appendChild(b);
    banner = b;
  };

  cv.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault(); // without this the browser can never give the context back
    lost = true;
    log('warn', 'lost');
    announce(T('3D-weergave tijdelijk weg, wordt hersteld', 'The 3D view is gone for a moment and is being restored'));
    toast(T('3D-weergave wordt hersteld…', 'Restoring the 3D view…'));
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { if (lost) { log('warn', 'not restored after ' + WAIT_MS + ' ms'); showBanner(); } }, WAIT_MS);
  });

  cv.addEventListener('webglcontextrestored', () => {
    lost = false;
    window.clearTimeout(timer);
    hideBanner();
    try {
      e.shadowDirty = true;
      e.labelsDirty = true;
      e.needRender = 3;
      if (typeof e.resize === 'function') e.resize();
      if (typeof e.applyQuality === 'function') e.applyQuality();
      e.invalidate?.();
    } catch (err) { log('warn', 'restore step failed: ' + String(err)); }
    log('info', 'restored');
    announce(T('3D-weergave hersteld', 'The 3D view is back'));
    toast(T('3D-weergave hersteld', '3D view restored'));
  });

  (window as any).__vsLoseContext = (ms = 1500): void => {
    const ext = e.renderer.getContext()?.getExtension('WEBGL_lose_context');
    if (!ext) { log('warn', 'WEBGL_lose_context is not available here'); return; }
    ext.loseContext();
    if (ms > 0) window.setTimeout(() => ext.restoreContext(), ms);
  };
}
