import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter'; // bundled font (no CDN): the app works fully offline
import { App } from './App';
import { installWebShim } from './ios/osteoShim';
import { startProfile } from './profile';
import { startUpdates } from './updates';
import { installGuards } from './guards';
import { mountExtras } from './extras/extras';
import { startZoomSettings } from './extras/zoomSettings';
import { startAppearance } from './extras/appearance';
import { startThemeBoot } from './extras/themeBoot';
import { startModelSwitch } from './extras/modelSwitch';
import { startGhost } from './extras/ghost';
import { startInstallHint } from './extras/installHint';
import { startCrumbs } from './extras/crumbs';
import { startNetAware } from './extras/netAware';
import { startDataSaver } from './extras/dataSaver';
import { startMinimalMode } from './extras/minimalMode';
import './styles.css';
import './tools2.css'; // the Tools panel: grouped cards and switches (after every other style sheet)
import './align.css'; // alignment pass over the whole interface
import './polish2.css'; // polish pass: shared rules, themes, accessibility
import './switches.css'; // one on/off switch design
import './roomy.css'; // the roomy view mode (compact is in polish2.css)
import './icons.css'; // one icon style: the same line thickness at every size
import './ui/kit/kit.css'; // the shared UI kit: menu surface, ghost button, popup rows
import './panels.css'; // left layer list and right info panel: whole words, no sideways scrolling
import './crumbs.css'; // location bar: the most precise place in full, earlier levels behind an arrow
import './calm.css'; // the calm interface: flat surfaces, small corners, one accent, less noise (class vs-glass on the html element brings the glass back)
import './controls.css'; // controls like professional 3D software: flat toolbars, bottom viewer toolbar, thin sliders, underline tabs
import './refine.css'; // the refine pass (1.8.7): type scale, uniform toolbars, side panel hierarchy, one dialog design, minimal workspace
import './workspacePolish.css';
import './adaptiveTouch.css';
import './standalone.css'; // home-screen web app: no rubber-band scrolling (last)

declare const __OSTEO_BUILD__: string | undefined;

if (!('osteo' in window)) installWebShim(); // iPhone build: no Electron, the same API is provided by the web view
startNetAware(); // slow or metered connection: do not load every layer in the background
startDataSaver(); // model files that have not started downloading wait while the tab is hidden
startThemeBoot(); // follow the system theme on a first start, accent colour on every element (before the app reads its settings)
startAppearance(); // OLED black and compact layout, before the first picture
startModelSwitch(); // Settings: switch between Z-Anatomy and BodyParts3D
startGhost(); // selecting a structure: the rest of its region is a clear ghost, softer glow
startCrumbs(); // location bar: earlier levels behind an arrow
startMinimalMode(); // minimal workspace (Ctrl+Shift+M or the last button of the floating toolbar)
installGuards(); // a pinch zooms the 3D window, not the page
const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
mountExtras(); // Extra menu: share link, ruler, drawing, layer peeling, views (see extras/)

// Everything that is not needed for the first picture waits until the browser is idle, so the 3D view appears sooner.
const idle = (fn: () => void): void => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 3000 }); else window.setTimeout(fn, 1200);
};
idle(() => { startProfile(); startUpdates(); startZoomSettings(); startInstallHint(); void import('./extras/rate').then((m) => m.startRatePrompt()); void import('./extras/tour3d').then((m) => m.startTour3d()); }); // anonymous statistics, update check, zoom speed, home-screen hint on iPhone
idle(() => { void import('./extras/undo').then((m) => m.startUndo()).catch(() => undefined); }); // undo and redo of viewer changes (Ctrl/Cmd+Z)
idle(() => { void import('./extras/structureMenu').then((m) => m.startStructureMenu()).catch(() => undefined); }); // context menu for structures (right-click, press and hold)
idle(() => { void import('./extras/panelResize').then((m) => m.startPanelResize()).catch(() => undefined); }); // resizable side panels with a saved width

// Study+ is a separate part of the code, loaded the first time it is opened (button in the Extra menu or Ctrl+Shift+L).
let studyLoading = false;
const loadStudy = (): void => {
  if (studyLoading) return;
  studyLoading = true;
  void import('./study/StudyHub').then((m) => {
    m.mountStudyHub();
    for (const ms of [150, 700]) window.setTimeout(() => window.dispatchEvent(new Event('vesalio:study')), ms);
  });
};
window.addEventListener('vesalio:study', loadStudy);
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') { e.preventDefault(); loadStudy(); }
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'e') { e.preventDefault(); window.dispatchEvent(new Event('vesalio:extra')); }
});

// Website only (https): keep the app and the models for offline use. Not in the Windows app or the phone apps (they carry everything themselves).
if ('serviceWorker' in navigator && location.protocol === 'https:' && !navigator.userAgent.includes('Electron')) {
  const build = typeof __OSTEO_BUILD__ === 'string' ? __OSTEO_BUILD__ : 'dev';
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js?b=' + encodeURIComponent(build)).catch(() => undefined); });
}
