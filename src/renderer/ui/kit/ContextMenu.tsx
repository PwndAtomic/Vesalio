// The shared menu: a context menu or a dropdown list in one look. Opens at a point, stays inside the window, can be used with the keyboard (arrows, Home, End, Enter, Esc),
// closes when you click outside it, scroll, resize or leave the window. Items can have an icon and a key hint. Build the items, give a position, that is all.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { KitIcon, type KitIconName } from './Icon';
import './kit.css';

export type MenuItem =
  | { id: string; label: string; icon?: KitIconName; hint?: string; danger?: boolean; disabled?: boolean; onSelect: () => void }
  | { id: string; separator: true };

interface Props { x: number; y: number; title?: string; label?: string; items: MenuItem[]; onClose: () => void }

export function ContextMenu({ x, y, title, label, items, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const m = 8;
    setPos({ x: Math.max(m, Math.min(x, window.innerWidth - r.width - m)), y: Math.max(m, Math.min(y, window.innerHeight - r.height - m)) });
  }, [x, y, items]);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
    const down = (e: PointerEvent): void => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const away = (): void => onClose();
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('blur', away);
    window.addEventListener('resize', away);
    window.addEventListener('scroll', away, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('blur', away);
      window.removeEventListener('resize', away);
      window.removeEventListener('scroll', away, true);
    };
  }, [onClose]);

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    const list = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []);
    const at = list.indexOf(document.activeElement as HTMLElement);
    const go = (i: number): void => { e.preventDefault(); list[(i + list.length) % list.length]?.focus(); };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at < 0 ? list.length - 1 : at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(list.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === 'Tab') onClose();
  };

  return createPortal(
    <div ref={ref} className="vs-menu" role="menu" aria-label={label ?? title} style={{ left: pos.x, top: pos.y }} onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}>
      {title && <div className="vs-menu-title">{title}</div>}
      {items.map((it) => ('separator' in it
        ? <div key={it.id} className="vs-menu-sep" role="separator" />
        : (
          <button key={it.id} type="button" role="menuitem" className={'vs-menu-item' + (it.danger ? ' danger' : '')} disabled={it.disabled} onClick={() => { onClose(); it.onSelect(); }}>
            {it.icon ? <KitIcon name={it.icon} size={16} /> : <span className="vs-menu-gap" />}
            <span className="vs-menu-label">{it.label}</span>
            {it.hint && <span className="vs-hint">{it.hint}</span>}
          </button>
        )))}
    </div>,
    document.body,
  );
}
