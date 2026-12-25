// A soft glow on glass panels that follows the cursor. Throttled to one update per frame; off with reduce motion.
import { useEffect } from 'react';

export function useCursorGlow(enabled: boolean): void {
  useEffect(() => {
    const root = document.documentElement;
    if (!enabled) { root.classList.remove('cursor-glow'); return; }
    root.classList.add('cursor-glow');
    let raf = 0;
    let last: PointerEvent | null = null;
    const onMove = (e: PointerEvent) => {
      last = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = (last?.target as HTMLElement | null)?.closest?.('.glass') as HTMLElement | null;
        if (el && last) {
          const r = el.getBoundingClientRect();
          el.style.setProperty('--mx', `${last.clientX - r.left}px`);
          el.style.setProperty('--my', `${last.clientY - r.top}px`);
        }
      });
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => { document.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); root.classList.remove('cursor-glow'); };
  }, [enabled]);
}
