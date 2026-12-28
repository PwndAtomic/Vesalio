// Design tokens: two tuned themes, seven accent colours (coral is the base and the default), and one shared scale for spacing, corners, type, motion, layers and shadows.
// The palette is the Anatomy Studio palette (warm neutral glass, coral accent) that web3.css used to force on the browser build; it now lives here, so phone and browser share it.
// All text pairs meet WCAG AA (4.5:1): checked for text, muted text and on-accent text on the new backgrounds, which scripts/test-logic.mjs also verifies against the worst backgrounds a glass panel can sit on.
// OLED black is NOT here: it is a setting (settings.oled, on by default in the dark theme) in extras/appearance.ts and the end of polish2.css.
//
// THE SHARED SCALE (CSS variables on the root element, the same in every theme; use these instead of loose numbers in the stylesheets, always with the old value as the fallback: var(--vs-radius-md, 12px)):
//   spacing   --vs-space-1 4px, -2 8px, -3 12px, -4 16px, -5 24px, -6 32px
//   corners   --vs-radius-sm 6px, -md 8px, -lg 10px, -xl 12px, -pill 999px   (calm interface: small, tool-like corners; before 8, 12, 16, 22; the pill stays for switches and round buttons)
//   type      --vs-fs-xs 12px, -sm 13px, -md 14px, -lg 16px, -xl 20px, -2xl 26px; weights --vs-fw-regular, -medium, -bold; line heights --vs-lh-tight, --vs-lh-base
//   motion    --vs-dur-fast 150ms (hover, press, small switches), --vs-dur-base 200ms (standard transitions), --vs-dur-slow 300ms (panels, sheets); --vs-ease-out, --vs-ease-in-out.
//             scripts/motion-patch.mjs moves every transition and animation of the style sheets onto these three (long, looping and picture cross-fade animations excepted).
//   layers    --vs-z-panel, -toolbar, -overlay, -modal, -toast
//   shadows   --vs-elev-1, -2, -3 (made from the theme's --shadow)
//   touch     --vs-hit 44px (smallest comfortable size of something you tap)
//   states    --vs-disabled-opacity 0.4 (one look for everything that is disabled, see the end of polish2.css)
// The old stylesheets are moved over to these one file at a time (done so far: polish, polish2, phone, phone2, phone3, web, web2, web3); nothing is renamed or removed by adding them.
export type ThemeMode = 'dark' | 'light';
export type AccentId = 'coral' | 'teal' | 'blue' | 'violet' | 'rose' | 'amber' | 'green';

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
  bg: string;          // solid surface (tooltips, popovers)
  fill: string;        // second solid surface
  stage1: string;      // 3D window gradient, centre
  stage2: string;      // 3D window gradient, edge
}

export const THEMES: Record<ThemeMode, ThemeDef> = {
  dark: { scene: '#1b1e1e', glass: [29, 32, 33, 0.78], text: '#f3f4f2', muted: '#939a96', onAccent: '#2a1511', line: 'rgba(240,244,242,0.10)', highlight: 'rgba(255,255,255,0.14)', shadow: 'rgba(0,0,0,0.5)', good: '#86e3a3', bad: '#ff9e94', bg: '#1d2020', fill: '#272b2b', stage1: '#262a2a', stage2: '#141616' },
  light: { scene: '#eeede9', glass: [255, 255, 255, 0.78], text: '#171918', muted: '#5c625f', onAccent: '#ffffff', line: 'rgba(17,20,18,0.10)', highlight: 'rgba(255,255,255,0.8)', shadow: 'rgba(60,50,40,0.16)', good: '#17683a', bad: '#a8231b', bg: '#ffffff', fill: '#f0efec', stage1: '#fbfbfa', stage2: '#ecebe7' },
};

export const ACCENTS: Record<AccentId, { label: string; dark: string; light: string }> = {
  coral: { label: 'Coral', dark: '#ffa691', light: '#9c3e2e' },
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
  '--vs-radius-sm': '6px', '--vs-radius-md': '8px', '--vs-radius-lg': '10px', '--vs-radius-xl': '12px', '--vs-radius-pill': '999px',
  '--vs-fs-xs': '12px', '--vs-fs-sm': '13px', '--vs-fs-md': '14px', '--vs-fs-lg': '16px', '--vs-fs-xl': '20px', '--vs-fs-2xl': '26px',
  '--vs-fw-regular': '400', '--vs-fw-medium': '500', '--vs-fw-bold': '700',
  '--vs-lh-tight': '1.25', '--vs-lh-base': '1.45',
  '--vs-dur-fast': '150ms', '--vs-dur-base': '200ms', '--vs-dur-slow': '300ms',
  '--vs-ease-out': 'cubic-bezier(.2,.8,.2,1)', '--vs-ease-in-out': 'cubic-bezier(.4,0,.2,1)',
  '--vs-z-panel': '100', '--vs-z-toolbar': '200', '--vs-z-overlay': '280', '--vs-z-modal': '1000', '--vs-z-toast': '1400',
  '--vs-elev-1': '0 2px 8px var(--shadow)', '--vs-elev-2': '0 8px 24px var(--shadow)', '--vs-elev-3': '0 14px 40px var(--shadow)',
  '--vs-hit': '44px',
  '--vs-disabled-opacity': '0.4',
};

/** Writes the tokens as CSS variables on the root element. */
export function applyTheme(root: HTMLElement, mode: ThemeMode, accent: AccentId): void {
  const th = THEMES[mode];
  const acc = ACCENTS[accent][mode];
  const [r, g, b, a] = th.glass;
  const s = root.style;
  for (const k of Object.keys(SCALE)) s.setProperty(k, SCALE[k]!);
  s.setProperty('--scene', th.scene);
  s.setProperty('--glass', `rgba(${r}, ${g}, ${b}, ${a})`);
  s.setProperty('--glass-mica', `rgba(${r}, ${g}, ${b}, ${Math.max(0.62, a - 0.12)})`);
  s.setProperty('--text', th.text);
  s.setProperty('--muted', th.muted);
  s.setProperty('--on-accent', th.onAccent);
  s.setProperty('--line', th.line);
  s.setProperty('--highlight', th.highlight);
  s.setProperty('--shadow', th.shadow);
  s.setProperty('--good', th.good);
  s.setProperty('--bad', th.bad);
  s.setProperty('--bg', th.bg);
  s.setProperty('--fill', th.fill);
  s.setProperty('--stage-1', th.stage1);
  s.setProperty('--stage-2', th.stage2);
  s.setProperty('--accent', acc);
  s.setProperty('--accent-soft', mode === 'dark' ? acc + '2e' : acc + '1f');
  root.dataset.theme = mode;
}
