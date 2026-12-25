// A small view cube for the phone: it turns with the camera and shows from which side you look (anatomical terms); tap a face to look from that side. Under it a compass with the directions of the body.
import { useEffect, useRef } from 'react';
import type { ViewerEngine } from '../viewer/engine';
import type { Lang } from '../i18n';
import { Compass } from './Compass';
import '../phoneCube.css';

interface CameraApi { cameraRotation(): number[]; lookFrom(x: number, y: number, z: number): void }

const FACES: { id: string; css: string; dir: [number, number, number]; nl: string; en: string; n: [number, number, number] }[] = [
  { id: 'front', css: 'translateZ(18px)', dir: [0, 0.04, 1], nl: 'Ventraal', en: 'Anterior', n: [0, 0, 1] },
  { id: 'back', css: 'rotateY(180deg) translateZ(18px)', dir: [0, 0.04, -1], nl: 'Dorsaal', en: 'Posterior', n: [0, 0, -1] },
  { id: 'left', css: 'rotateY(90deg) translateZ(18px)', dir: [1, 0.04, 0], nl: 'Sinister', en: 'Sinister', n: [1, 0, 0] },
  { id: 'right', css: 'rotateY(-90deg) translateZ(18px)', dir: [-1, 0.04, 0], nl: 'Dexter', en: 'Dexter', n: [-1, 0, 0] },
  { id: 'top', css: 'rotateX(90deg) translateZ(18px)', dir: [0, 1, 0.002], nl: 'Craniaal', en: 'Superior', n: [0, 1, 0] },
  { id: 'bottom', css: 'rotateX(-90deg) translateZ(18px)', dir: [0, -1, 0.002], nl: 'Caudaal', en: 'Inferior', n: [0, -1, 0] },
];

export function PhoneCube({ lang, engine }: { lang: Lang; engine: ViewerEngine }) {
  const box = useRef<HTMLDivElement>(null);
  const faceEls = useRef<(HTMLElement | null)[]>([]);
  const nl = lang === 'nl';
  const api = engine as unknown as CameraApi;
  useEffect(() => {
    let raf = 0, last = '', lastFace = -1;
    const s = [1, -1, 1];
    const tick = (): void => {
      raf = requestAnimationFrame(tick);
      const r = api.cameraRotation();
      if (!box.current || r.length < 9) return;
      const m = (i: number, j: number): number => r[i * 3 + j] * s[i] * s[j];
      const css = `matrix3d(${m(0, 0)},${m(1, 0)},${m(2, 0)},0,${m(0, 1)},${m(1, 1)},${m(2, 1)},0,${m(0, 2)},${m(1, 2)},${m(2, 2)},0,0,0,0,1)`;
      if (css !== last) { box.current.style.transform = css; last = css; }
      let best = 0, bestZ = -2;
      FACES.forEach((f, i) => { const z = r[6] * f.n[0] + r[7] * f.n[1] + r[8] * f.n[2]; if (z > bestZ) { bestZ = z; best = i; } });
      if (best !== lastFace) { lastFace = best; faceEls.current.forEach((el, i) => el?.classList.toggle('on', i === best)); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [api]);
  return (
    <>
      <div className="pcube" aria-label={nl ? 'Kijkrichting' : 'View direction'}>
        <div className="pcube-box" ref={box}>
          {FACES.map((f, i) => (
            <i key={f.id} ref={(el) => { faceEls.current[i] = el; }} style={{ transform: f.css }} role="button" aria-label={nl ? f.nl : f.en}
              onClick={() => api.lookFrom(f.dir[0], f.dir[1], f.dir[2])}>{nl ? f.nl : f.en}</i>
          ))}
        </div>
      </div>
      <Compass lang={lang} engine={engine} className="pcompass" />
    </>
  );
}
