// A compass with the directions of the body, turning with the camera. +x is the left side of the body (sinister), +y cranial, +z ventral.
// Short names: Sin, Dex, Cr, Ca, Ve, Do (full names on hover). The side that faces you is the brightest. Used in the right dock of the website and next to the cube on the phone.
// It only changes the page when the camera has moved, and it stops while the tab is hidden. This file also loads the iOS look of the Cursus and the quiz (iosLook.css) for every build.
import { useEffect, useRef } from 'react';
import type { ViewerEngine } from '../viewer/engine';
import type { Lang } from '../i18n';
import '../phoneCube.css';
import '../iosLook.css';

const AXES: { v: [number, number, number]; pos: string; neg: string; colour: string }[] = [
  { v: [1, 0, 0], pos: 'Sin', neg: 'Dex', colour: '#e0735a' },
  { v: [0, 1, 0], pos: 'Cr', neg: 'Ca', colour: '#5fa56b' },
  { v: [0, 0, 1], pos: 'Ve', neg: 'Do', colour: '#5f8fd0' },
];

export function Compass({ lang, engine, className }: { lang: Lang; engine: ViewerEngine; className?: string }) {
  const nl = lang === 'nl';
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const texts = useRef<(SVGTextElement | null)[]>([]);
  useEffect(() => {
    const cam = engine as unknown as { cameraRotation(): number[] };
    let raf = 0;
    let prev: number[] = [];
    const LEN = 15, LAB = 25;
    const tick = (): void => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      const r = cam.cameraRotation();
      if (r.length < 9) return;
      let same = prev.length === 9;
      if (same) for (let k = 0; k < 9; k++) if (Math.abs(r[k] - prev[k]) > 0.0008) { same = false; break; }
      if (same) return;
      prev = r;
      AXES.forEach((a, i) => {
        const cx = r[0] * a.v[0] + r[1] * a.v[1] + r[2] * a.v[2];
        const cy = r[3] * a.v[0] + r[4] * a.v[1] + r[5] * a.v[2];
        const cz = r[6] * a.v[0] + r[7] * a.v[1] + r[8] * a.v[2];
        const ln = lines.current[i];
        if (ln) { ln.setAttribute('x1', String(-cx * LEN)); ln.setAttribute('y1', String(cy * LEN)); ln.setAttribute('x2', String(cx * LEN)); ln.setAttribute('y2', String(-cy * LEN)); }
        const p = texts.current[i * 2], n = texts.current[i * 2 + 1];
        if (p) { p.setAttribute('x', String(cx * LAB)); p.setAttribute('y', String(-cy * LAB)); p.style.opacity = String(0.3 + 0.7 * (cz + 1) / 2); }
        if (n) { n.setAttribute('x', String(-cx * LAB)); n.setAttribute('y', String(cy * LAB)); n.style.opacity = String(0.3 + 0.7 * (-cz + 1) / 2); }
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine]);
  const names = nl
    ? 'Sin = sinister (linkerkant van het lichaam), Dex = dexter (rechterkant), Cr = craniaal (boven), Ca = caudaal (onder), Ve = ventraal (voor), Do = dorsaal (achter)'
    : 'Sin = sinister (left side of the body), Dex = dexter (right side), Cr = cranial (up), Ca = caudal (down), Ve = ventral (front), Do = dorsal (back)';
  return (
    <div className={'compass' + (className ? ' ' + className : '')} title={names}>
      <svg viewBox="-32 -32 64 64" role="img" aria-label={names}>
        <circle cx="0" cy="0" r="2" fill="currentColor" opacity=".5" />
        {AXES.map((a, i) => <line key={'l' + i} ref={(el) => { lines.current[i] = el; }} stroke={a.colour} strokeWidth="1.6" strokeLinecap="round" />)}
        {AXES.flatMap((a, i) => [
          <text key={'p' + i} ref={(el) => { texts.current[i * 2] = el; }} style={{ fill: a.colour }}>{a.pos}</text>,
          <text key={'n' + i} ref={(el) => { texts.current[i * 2 + 1] = el; }} style={{ fill: a.colour }}>{a.neg}</text>,
        ])}
      </svg>
    </div>
  );
}
