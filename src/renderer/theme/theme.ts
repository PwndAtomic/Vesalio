// Design tokens: two tuned themes and six accent colours. All text pairs meet WCAG AA (4.5:1), which
// scripts/test-logic.mjs verifies against the worst backgrounds a glass panel can sit on.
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

export const ACCENTS: Record<AccentId, { label: string; dark: string; light: string }> = {
  teal: { label: 'Teal', dark: '#5fd6dd', light: '#0a5f67' },
  blue: { label: 'Blue', dark: '#86b8ff', light: '#1a56b8' },
  violet: { label: 'Violet', dark: '#c0a8ff', light: '#5f35c0' },
  rose: { label: 'Rose', dark: '#ff9bb9', light: '#a51d48' },
  amber: { label: 'Amber', dark: '#ffc96e', light: '#7a4800' },
  green: { label: 'Green', dark: '#86e3a3', light: '#17683a' },
};

export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[];

/** Writes the tokens as CSS variables on the root element. */
export function applyTheme(root: HTMLElement, mode: ThemeMode, accent: AccentId): void {
  const th = THEMES[mode];
  const acc = ACCENTS[accent][mode];
  const [r, g, b, a] = th.glass;
  const s = root.style;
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
}
