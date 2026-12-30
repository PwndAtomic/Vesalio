// The picture quality follows the device (point 10 of the plan).
// While the model is being moved, the frame rate is looked at once a second. Three samples in a row under 34 frames per second step the quality one level down
// (high, balanced, low, eco: the levels of the engine), at most once every 6 seconds and at most three times. Recovery steps up only after sustained high FPS, with a cooldown and the selected maximum.
// The level it settled on is remembered per device together with the level the settings had at that moment; at the next start it is used again only while the settings still say the same,
// so a level chosen in Settings is never overruled. localStorage osteo.ui.autoQuality = '0' switches it off. The Settings screen has an on/off switch and keeps showing the chosen maximum level.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { T, toast } from './ui18';

const LADDER = ['high', 'balanced', 'low', 'eco'];
const KEY_OFF = 'osteo.ui.autoQuality';
const KEY_LAST = 'osteo.quality.auto';
const LOW_FPS = 34, SAMPLES = 3, GAP_MS = 6000, MAX_STEPS = 3;
const log = (msg: string): void => { try { (window as any).osteo?.log?.('info', 'autoQuality: ' + msg); } catch { /* the log is only a help */ } };
export const autoQualityEnabled = (): boolean => { try { return localStorage.getItem(KEY_OFF) !== '0'; } catch { return true; } };
export function setAutoQualityEnabled(on: boolean): void {
  try { localStorage.setItem(KEY_OFF, on ? '1' : '0'); } catch { /* storage unavailable */ }
}

export function startAutoQuality(e: any): void {
  if (typeof e.setQuality !== 'function' || e.__vsAuto) return;
  e.__vsAuto = true;
  let settingsLevel: string = e.quality;

  // use what this device settled on before, but only while the settings still say what they said then
  try {
    const last = JSON.parse(localStorage.getItem(KEY_LAST) || 'null') as { from?: string; to?: string } | null;
    if (autoQualityEnabled() && last?.from === settingsLevel && last.to && LADDER.indexOf(last.to) > LADDER.indexOf(settingsLevel)) {
      e.setQuality(last.to);
      log(`start at ${last.to} (remembered, settings say ${settingsLevel})`);
    }
  } catch { /* nothing remembered */ }

  let motionAt = 0, steps = 0, changedAt = 0, highSamples=0;
  let managedQuality:string=e.quality;
  const setManaged=(level:string)=>{e.setQuality(level);managedQuality=level;};
  const samples: number[] = [];
  const moved = (): void => { motionAt = performance.now(); };
  e.controls.addEventListener?.('change', moved);
  e.renderer.domElement.addEventListener('wheel', moved, { passive: true });
  e.renderer.domElement.addEventListener('pointermove', (ev: PointerEvent) => { if (ev.buttons) moved(); }, { passive: true });

  window.setInterval(() => {
    if (!autoQualityEnabled() || document.visibilityState !== 'visible') { samples.length = 0; highSamples=0; return; }
    if(e.quality!==managedQuality){settingsLevel=e.quality;managedQuality=e.quality;steps=0;highSamples=0;samples.length=0;changedAt=Date.now();}
    if (performance.now() - motionAt > 700 || !(e.fps > 0)) { samples.length = 0; highSamples=0; return; } // only while the model is moving
    highSamples=e.fps>=55?highSamples+1:0;
    const current=LADDER.indexOf(e.quality),ceiling=LADDER.indexOf(settingsLevel);
    if(highSamples>=15 && Date.now()-changedAt>=60000 && current>ceiling && ceiling>=0){const next=LADDER[current-1];setManaged(next);changedAt=Date.now();highSamples=0;steps=Math.max(0,steps-1);samples.length=0;try{localStorage.setItem(KEY_LAST,JSON.stringify({from:settingsLevel,to:next}));}catch{/* storage unavailable */}log('stable motion: quality -> '+next);return;}
    if(steps>=MAX_STEPS)return;
    samples.push(e.fps);
    if (samples.length > SAMPLES) samples.shift();
    if (samples.length < SAMPLES || samples.some((f) => f >= LOW_FPS)) return;
    if (Date.now() - changedAt < GAP_MS) return;
    const at = LADDER.indexOf(e.quality);
    if (at < 0 || at >= LADDER.length - 1) return;
    const next = LADDER[at + 1];
    const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
    setManaged(next);
    samples.length = 0; changedAt = Date.now(); steps++;
    log(`about ${avg.toFixed(0)} fps while moving: ${LADDER[at]} -> ${next}`);
    try { localStorage.setItem(KEY_LAST, JSON.stringify({ from: settingsLevel, to: next })); } catch { /* storage not available */ }
    toast(T(`Weergave aangepast aan je toestel (${next}). Wijzigen kan bij Instellingen, Prestaties.`, `Picture adjusted to your device (${next}). You can change this in Settings, Performance.`));
  }, 1000);
}
