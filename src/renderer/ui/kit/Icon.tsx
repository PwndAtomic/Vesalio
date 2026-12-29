// One small icon set for the shared UI kit: line icons on a 24 x 24 grid, round ends, the same stroke (the thickness itself comes from icons.css, which sets it per size).
// Every icon is drawn here, in the same style, so a menu, a button or a toolbar built from the kit never mixes shapes from different sets.
// The older icon maps (States.tsx, WebExtras.tsx, FloatingToolbar.tsx) are left as they are; new screens use this one.
const PATHS = {
  star: ['m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z'],
  check: ['m5 12 5 5L20 7'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5', 'M12 8h.01'],
  copy: ['M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z', 'M5 15V5a1 1 0 0 1 1-1h10'],
  x: ['M6 6l12 12', 'M18 6 6 18'],
  home: ['M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z'],
  eye: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  eyeOff: ['M3 3l18 18', 'M10.6 5.1A10.5 10.5 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2', 'M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1', 'M9.9 9.9a3 3 0 0 0 4.2 4.2'],
  tag: ['M20 13 13 20a2 2 0 0 1-3 0L3 13V4h9l8 8a2 2 0 0 1 0 1z', 'M7.5 8h.01'],
  scan: ['M4 8V5a1 1 0 0 1 1-1h3', 'M16 4h3a1 1 0 0 1 1 1v3', 'M20 16v3a1 1 0 0 1-1 1h-3', 'M8 20H5a1 1 0 0 1-1-1v-3', 'M8 12h8'],
  pointer: ['M5 3l14 7-6 2-2 6z'],
  layers: ['M12 2 2 7l10 5 10-5-10-5z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5'],
  chevron: ['m6 9 6 6 6-6'],
} satisfies Record<string, string[]>;

export type KitIconName = keyof typeof PATHS;

export function KitIcon({ name, size = 18 }: { name: KitIconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {(PATHS[name] ?? []).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}
