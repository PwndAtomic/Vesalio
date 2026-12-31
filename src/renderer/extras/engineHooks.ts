// Engine hooks for the desktop, the tablet and the phone: a few small modules that reach the running viewer through window.__vesalioEngine,
// the same way extras/phoneCamera.ts and extras/zoomSettings.ts do (the engine file is rewritten by many build patches, so it is not changed here).
// As soon as the page starts (no viewer needed):
//   noticeFit.ts      notices and popups stay fully on the visible screen, on the phone and on the computer
// As soon as the viewer exists (it is not ready yet, the first layers are still loading):
//   perfMonitor.ts     measures by itself: start time, frame time, memory, storage; Alt+Shift+P shows it
//   loadGovernor.ts    only loads what is needed, watches the memory, cancels background downloads that are no longer needed, repairs failed downloads
// When the viewer is ready:
//   cameraPolicy.ts    predictable camera: a click on the model does not move it, a selection that is already well in view does not move it, a layer that loads does not throw the camera back,
//                      a pinch does not select what lies under the lifted finger
//   contextRecovery.ts the 3D view comes back after the graphics card took the WebGL context away
//   autoQuality.ts     the picture quality steps down when the device cannot keep up (never up, never without a message)
//   filterChip.ts      one chip that says which body part, isolation or hidden structures make the model look incomplete
//   landmarkFocus.ts   landmark points are drawn only for the selected structure (on the phone they follow the Landmarks tool)
//   landmarkTap.ts     phone: a tap on a landmark point shows its name
// All of it is switched off by localStorage osteo.ui.hooks = 'off' or by ?nohooks=1 in the address. Every step is written to the log (window.osteo.log).
// This is a stop on the way to one CameraController (see the plan): the policies here move into it later.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { startCameraPolicy } from './cameraPolicy';
import { startContextRecovery } from './contextRecovery';
import { startAutoQuality } from './autoQuality';
import { startFilterChip } from './filterChip';
import { startLandmarkFocus } from './landmarkFocus';
import { startLandmarkTap } from './landmarkTap';
import { startNoticeFit } from './noticeFit';
import { startPerfMonitor } from './perfMonitor';
import { startLoadGovernor } from './loadGovernor';

const off = (): boolean => {
  try { return localStorage.getItem('osteo.ui.hooks') === 'off' || /[?&]nohooks=1/.test(location.search); } catch { return false; }
};
const log = (level: 'info' | 'warn' | 'error', msg: string): void => { try { (window as any).osteo?.log?.(level, 'engineHooks: ' + msg); } catch { /* the log is only a help */ } };

function run(e: any, steps: [string, (eng: any) => void][]): void {
  for (const [name, start] of steps) {
    try { start(e); log('info', name + ' started'); } catch (err) { log('error', name + ' failed: ' + String(err)); }
  }
}

// notices do not need the viewer: start when the page body exists
const startNotices = (): void => {
  if (off()) return;
  try { startNoticeFit(); log('info', 'noticeFit started'); } catch (err) { log('error', 'noticeFit failed: ' + String(err)); }
};
if (document.body) startNotices(); else document.addEventListener('DOMContentLoaded', startNotices, { once: true });

// early: the governor must be in place before the viewer starts to load layers in the background
let early = 0;
const earlyPoll = window.setInterval(() => {
  if (++early > 1200) { window.clearInterval(earlyPoll); return; } // gives up after a minute
  const e = (window as any).__vesalioEngine;
  if (!e || !e.layers || typeof e.ensureLayer !== 'function' || !e.renderer?.domElement) return;
  window.clearInterval(earlyPoll);
  if (off()) { log('info', 'switched off'); return; }
  run(e, [['perfMonitor', startPerfMonitor], ['loadGovernor', startLoadGovernor]]);
}, 50);

let tries = 0;
const poll = window.setInterval(() => {
  if (++tries > 1200) { window.clearInterval(poll); return; } // gives up after five minutes
  const e = (window as any).__vesalioEngine;
  if (!e || !e.ready || !e.renderer?.domElement || !e.camera || !e.controls) return;
  window.clearInterval(poll);
  if (off()) return;
  run(e, [['cameraPolicy', startCameraPolicy], ['contextRecovery', startContextRecovery], ['autoQuality', startAutoQuality], ['filterChip', startFilterChip], ['landmarkFocus', startLandmarkFocus], ['landmarkTap', startLandmarkTap]]);
}, 250);
