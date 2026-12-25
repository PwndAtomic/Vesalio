// Optional haptic-style sounds, synthesised with the Web Audio API (no audio files). Muted by default.
let ctx: AudioContext | null = null;
let enabled = false;

export type Sfx = 'select' | 'good' | 'bad' | 'tick';

export function setSoundsEnabled(on: boolean): void { enabled = on; }

function tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slideTo?: number): void {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function play(sfx: Sfx): void {
  if (!enabled) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    if (sfx === 'select') tone(90, 0.09, 'sine', 0.09, 0, 48);        // soft thump
    else if (sfx === 'tick') tone(1400, 0.03, 'triangle', 0.03);
    else if (sfx === 'good') { tone(520, 0.12, 'sine', 0.06); tone(780, 0.16, 'sine', 0.06, 0.09); }
    else tone(140, 0.2, 'square', 0.04, 0, 90);
  } catch { /* audio is optional */ }
}
