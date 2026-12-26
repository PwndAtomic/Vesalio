// Lazy thumbnail: rendered by the 3D engine when it scrolls into view, then cached.
// When no picture can be made yet (a layer is still loading) it asks again a few times, then shows a calm grey square instead of an endless shimmer.
import { useEffect, useRef, useState } from 'react';
import type { LayerId } from '../../shared/types';
import type { FocusTarget } from '../viewer/regionIndex';
import type { ThumbService } from '../viewer/thumbs';

interface Props { service: ThumbService | null; target: FocusTarget; layer?: LayerId; size: number; alt: string }

export function Thumb({ service, target, layer = 'skeleton', size, alt }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(service ? service.cached(target, layer) : null);
  const [failed, setFailed] = useState(false);
  const targetKey = target.kind === 'body' ? 'body' : `${target.kind}:${target.id}`;

  useEffect(() => {
    if (!service || src) return;
    const el = ref.current;
    if (!el) return;
    let alive = true;
    let timer = 0;
    let tries = 0;
    const run = (): void => {
      service.get(target, layer).then((url) => {
        if (!alive) return;
        if (url) { setSrc(url); setFailed(false); }
        else if (++tries < 4) timer = window.setTimeout(run, 2500 * tries);
        else setFailed(true);
      });
    };
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      run();
    }, { rootMargin: '80px' });
    io.observe(el);
    return () => { alive = false; window.clearTimeout(timer); io.disconnect(); };
    // targetKey identifies the target; the object itself changes identity on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service, targetKey, layer, src]);

  const empty = failed && !src;
  return (
    <div ref={ref} className={'thumb' + (src || empty ? '' : ' skeleton')} style={{ width: size, height: size, ...(empty ? { background: 'rgba(127,127,127,.18)', borderRadius: 8 } : null) }}>
      {src && <img src={src} width={size} height={size} alt={alt} draggable={false} />}
    </div>
  );
}
