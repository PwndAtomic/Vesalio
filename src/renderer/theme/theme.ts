// Design tokens: two tuned themes, six accent colours, an OLED black option for the dark theme, and one shared scale for spacing, corners, type, motion, layers and shadows.
// All text pairs meet WCAG AA (4.5:1), which scripts/test-logic.mjs verifies against the worst backgrounds a glass panel can sit on.
//
// THE SHARED SCALE (CSS variables on the root element, the same in every theme; use these instead of loose numbers in the stylesheets):
//   spacing   --vs-space-1 4px, -2 8px, -3 12px, -4 16px, -5 24px, -6 32px
//   corners   --vs-radius-sm 8px, -md 12px, -lg 16px, -xl 22px, -pill 999px
//   type      --vs-fs-xs 12px, -sm 13px, -md 14px, -lg 16px, -xl 20px, -2xl 26px; weights --vs-fw-regular, -medium, -bold; line heights --vs-lh-tight, --vs-lh-base
//   motion    --vs-dur-fast 120ms, --vs-dur-base 220ms, --vs-dur-slow 400ms; --vs-ease-out, --vs-ease-in-out
//   layers    --vs-z-panel, -toolbar, -overlay, -modal, -toast
//   shadows   --vs-elev-1, -2, -3 (made from the theme's --shadow)
//   touch     --vs-hit 44px (smallest comfortable size of something you tap)
// The old stylesheets are moved over to these one file at a time; nothing is renamed or removed by adding them.
export type ThemeMode = 'dark' | 'light';
export type AccentId = 'teal' | 'blue' | 'violet' | 'rose' | 'amber' | 'green';

export interface ThemeDef {
  scene: string;       // 3D background
  glass: [number, number, number, number]; // panel colour + opacity
  text: string;
  muted: string;
  onAccent: string;    // text on a filled accent button
  line: string;
  highlight: string;   // inner top highlight of glass
  shadow: string;
  good: string;        // correct-answer colour (text on glass)
  bad: string;         // wrong-answer colour (text on glass)
}

export const THEMES: Record<ThemeMode, ThemeDef> = {
  dark: { scene: '#131822', glass: [20, 26, 38, 0.86], text: '#f3f6fc', muted: '#b6c1d4', onAccent: '#0b1018', line: 'rgba(160,190,255,0.14)', highlight: 'rgba(200,220,255,0.18)', shadow: 'rgba(2,6,16,0.55)', good: '#86e3a3', bad: '#ff9e94' },
  light: { scene: '#ece8df', glass: [255, 253, 249, 0.88], text: '#111826', muted: '#424d60', onAccent: '#ffffff', line: 'rgba(70,55,30,0.14)', highlight: 'rgba(255,255,255,0.95)', shadow: 'rgba(70,50,20,0.16)', good: '#17683a', bad: '#a8231b' },
};

/** OLED black: laid over the dark theme (true black background, nearly opaque black panels, brighter lines). Only the colours that differ. */
export const OLED: Partial<ThemeDef> = {
  scene: '#000000', glass: [6, 8, 12, 0.92], text: '#f6f8fc', muted: '#bcc6d8', line: 'rgba(160,190,255,0.18)', highlight: 'rgba(200,220,255,0.1)', shadow: 'rgba(0,0,0,0.75)',
};

export const ACCENTS: Record<AccentId, { label: string; dark: string; light: string }> = {
  teal: { label: 'Teal', dark: '#5fd6dd', light: '#0a5f67' },
  blue: { label: 'Blue', dark: '#86b8ff', light: '#1a56b8' },
  violet: { label: 'Violet', dark: '#c0a8ff', light: '#5f35c0' },
  rose: { label: 'Rose', dark: '#ff9bb9', light: '#a51d48' },
  amber: { label: 'Amber', dark: '#ffc96e', light: '#7a4800' },
  green: { label: 'Green', dark: '#86e3a3', light: '#17683a' },
};

export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[];

/** The shared scale. The same in every theme. */
export const SCALE: Record<string, string> = {
  '--vs-space-1': '4px', '--vs-space-2': '8px', '--vs-space-3': '12px', '--vs-space-4': '16px', '--vs-space-5': '24px', '--vs-space-6': '32px',
  '--vs-radius-sm': '8px', '--vs-radius-md': '12px', '--vs-radius-lg': '16px', '--vs-radius-xl': '22px', '--vs-radius-pill': '999px',
  '--vs-fs-xs': '12px', '--vs-fs-sm': '13px', '--vs-fs-md': '14px', '--vs-fs-lg': '16px', '--vs-fs-xl': '20px', '--vs-fs-2xl': '26px',
  '--vs-fw-regular': '400', '--vs-fw-medium': '500', '--vs-fw-bold': '700',
  '--vs-lh-tight': '1.25', '--vs-lh-base': '1.45',
  '--vs-dur-fast': '120ms', '--vs-dur-base': '220ms', '--vs-dur-slow': '400ms',
  '--vs-ease-out': 'cubic-bezier(.2,.8,.2,1)', '--vs-ease-in-out': 'cubic-bezier(.4,0,.2,1)',
  '--vs-z-panel': '100', '--vs-z-toolbar': '200', '--vs-z-overlay': '280', '--vs-z-modal': '1000', '--vs-z-toast': '1400',
  '--vs-elev-1': '0 2px 8px var(--shadow)', '--vs-elev-2': '0 8px 24px var(--shadow)', '--vs-elev-3': '0 14px 40px var(--shadow)',
  '--vs-hit': '44px',
};

const OLED_KEY = 'osteo.oled';
/** True when the person chose OLED black (kept on this device). It only has an effect in the dark theme. */
export function isOled(): boolean {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(OLED_KEY) === '1'; } catch { return false; }
}

let last: { root: HTMLElement; mode: ThemeMode; accent: AccentId } | null = null;

/** Switches OLED black on or off and applies the theme again at once. */
export function setOled(on: boolean): void {
  try { localStorage.setItem(OLED_KEY, on ? '1' : '0'); } catch { /* storage not available: the choice lasts until the page is closed */ }
  if (last) applyTheme(last.root, last.mode, last.accent);
}

/** Writes the tokens as CSS variables on the root element. */
export function applyTheme(root: HTMLElement, mode: ThemeMode, accent: AccentId): void {
  last = { root, mode, accent };
  const oled = mode === 'dark' && isOled();
  const th: ThemeDef = oled ? { ...THEMES.dark, ...OLED } : THEMES[mode];
  const acc = ACCENTS[accent][mode];
  const [r, g, b, a] = th.glass;
  const s = root.style;
  for (const k of Object.keys(SCALE)) s.setProperty(k, SCALE[k]!);
  s.setProperty('--scene', th.scene);
  s.setProperty('--glass', `rgba(${r}, ${g}, ${b}, ${a})`);
  s.setProperty('--glass-mica', `rgba(${r}, ${g}, ${b}, ${Math.max(0.62, a - 0.14)})`);
  s.setProperty('--text', th.text);
  s.setProperty('--muted', th.muted);
  s.setProperty('--on-accent', th.onAccent);
  s.setProperty('--line', th.line);
  s.setProperty('--highlight', th.highlight);
  s.setProperty('--shadow', th.shadow);
  s.setProperty('--good', th.good);
  s.setProperty('--bad', th.bad);
  s.setProperty('--accent', acc);
  s.setProperty('--accent-soft', mode === 'dark' ? acc + '2e' : acc + '1f');
  root.dataset.theme = mode;
  if (oled) root.dataset.oled = '1'; else delete root.dataset.oled;
}
