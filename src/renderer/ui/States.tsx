// Shared building blocks: icons, loading skeletons and designed empty/error states.
import type { ReactNode } from 'react';

const PATHS: Record<string, string> = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4-4',
  star: 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  speaker: 'M4 9v6h4l5 4V5L8 9H4zm12 0a4 4 0 0 1 0 6m2.5-9a8 8 0 0 1 0 12',
  close: 'm6 6 12 12M18 6 6 18',
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800',
  command: 'M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6z',
  box: 'm12 3 8 4.500v9L12 21l-8-4.500v-9L12 3zm0 9 8-4.500M12 12v9m0-9L4 7.500',
  chip: 'M8 8h8v8H8zM4 10h2m-2 4h2m12-4h2m-2 4h2M10 4v2m4-2v2m-4 12v2m4-2v2',
  layers: 'm12 4 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5',
  alert: 'M12 4 2.500 20h19L12 4zm0 6v4m0 3h.010',
  presentation: 'M4 5h16v10H4zM12 15v4m-4 0h8',
  keyboard: 'M3 7h18v10H3zM7 11h.010M11 11h.010M15 11h.010M7 14h10',
  sidebar: 'M4 5h16v14H4zM9 5v14',
  info: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 7v5m0-8h.010',
  book: 'M4 5.500A2.500 2.500 0 0 1 6.500 3H20v15H6.500A2.500 2.500 0 0 0 4 20.500v-15zM4 20.500A2.500 2.500 0 0 0 6.500 23H20v-5M9 7h7M9 11h5',
};

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? PATHS.box} />
    </svg>
  );
}

/** Shimmering placeholder blocks, shown while data or models are loading. */
export function Skeleton({ lines = 3, label }: { lines?: number; label: string }) {
  return (
    <div className="skeleton-wrap" role="status" aria-live="polite" aria-label={label}>
      {Array.from({ length: lines }, (_, i) => <div key={i} className="skeleton" style={{ width: `${92 - ((i * 17) % 40)}%` }} />)}
    </div>
  );
}

interface EmptyProps { icon: string; title: string; text?: string; tone?: 'neutral' | 'danger'; children?: ReactNode; compact?: boolean }

export function EmptyState({ icon, title, text, tone = 'neutral', children, compact }: EmptyProps) {
  return (
    <div className={'empty-state' + (tone === 'danger' ? ' danger' : '') + (compact ? ' compact' : '')} role={tone === 'danger' ? 'alert' : 'status'}>
      <div className="empty-icon"><Icon name={icon} size={compact ? 20 : 28} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
