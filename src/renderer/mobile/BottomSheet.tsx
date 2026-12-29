// A bottom sheet that follows the finger and snaps to 25, 50 or 90 % of the screen. A tap on the header toggles 50 / 90, a flick down below 14 % closes it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buzz } from './haptics';

const SNAPS = [0.25, 0.5, 0.9];
const lim = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const px = (i: number): number => Math.round(window.innerHeight * SNAPS[i]!);

interface Props { title: string; snap: number; onSnap: (i: number) => void; onClose: () => void; onHeight?: (h: number) => void; children: ReactNode }

export function BottomSheet({ title, snap, onSnap, onClose, onHeight, children }: Props) {
  const [h, setH] = useState(() => px(snap));
  const [drag, setDrag] = useState(false);
  const st = useRef<{ y: number; h: number; t: number; moved: boolean } | null>(null);
  const cb = useRef(onHeight);
  cb.current = onHeight;
  useEffect(() => { if (!st.current) setH(px(snap)); }, [snap]);
  useEffect(() => { cb.current?.(h); }, [h]);

  const end = (y: number): void => {
    const s = st.current;
    st.current = null;
    setDrag(false);
    if (!s) return;
    if (!s.moved) { onSnap(snap === 2 ? 1 : 2); buzz('snap'); return; }
    const dy = s.y - y;
    const v = dy / Math.max(1, performance.now() - s.t);
    const target = lim(s.h + dy + v * 160, 0, window.innerHeight * 0.95);
    if (target < window.innerHeight * 0.14) { onClose(); return; }
    let best = 0;
    SNAPS.forEach((_, i) => { if (Math.abs(px(i) - target) < Math.abs(px(best) - target)) best = i; });
    setH(px(best));
    onSnap(best);
    buzz('snap');
  };

  return (
    <section className="m2-sheet" style={{ height: h, transition: drag ? 'none' : undefined }} aria-label={title}>
      <header
        className="m2-sheet-head"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); st.current = { y: e.clientY, h, t: performance.now(), moved: false }; setDrag(true); }}
        onPointerMove={(e) => {
          const s = st.current;
          if (!s) return;
          const dy = s.y - e.clientY;
          if (Math.abs(dy) > 6) s.moved = true;
          if (s.moved) setH(lim(s.h + dy, 48, window.innerHeight * 0.92));
        }}
        onPointerUp={(e) => end(e.clientY)}
        onPointerCancel={(e) => end(e.clientY)}
      >
        <span className="m2-grab" />
        <h2>{title}</h2>
        <button className="m2-x" onPointerDown={(e) => e.stopPropagation()} onClick={onClose} aria-label="Sluiten">×</button>
      </header>
      <div className="m2-sheet-body">{children}</div>
    </section>
  );
}
