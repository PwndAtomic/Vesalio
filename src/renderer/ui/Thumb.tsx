// Lazy thumbnail: rendered by the 3D engine when it scrolls into view, then cached.
import { useEffect, useRef, useState } from 'react';
import type { LayerId } from '../../shared/types';
import type { FocusTarget } from '../viewer/regionIndex';
import type { ThumbService } from '../viewer/thumbs';

interface Props { service: ThumbService | null; target: FocusTarget; layer?: LayerId; size: number; alt: string }

export function Thumb({ service, target, layer = 'skeleton', size, alt }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(service ? service.cached(target, layer) : null);
  const targetKey = target.kind === 'body' ? 'body' : `${target.kind}:${target.id}`;

  useEffect(() => {
    if (!service || src) return;
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      service.get(target, layer).then((url) => { if (alive && url) setSrc(url); });
    }, { rootMargin: '80px' });
    io.observe(el);
    return () => { alive = false; io.disconnect(); };
    // targetKey identifies the target; the object itself changes identity on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service, targetKey, layer, src]);

  return (
    <div ref={ref} className={'thumb' + (src ? '' : ' skeleton')} style={{ width: size, height: size }}>
      {src && <img src={src} width={size} height={size} alt={alt} draggable={false} />}
    </div>
  );
}
