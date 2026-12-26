// CT-doorsneden: paired axial CT slices of the Anatomy Studio fork (thorax T1-T12 from the 3D Slicer sample CT, abdomen L1-L5 from TotalSegmentator CT Lite). One body, different from the 3D model: for orientation only.
// Texts follow the language of the page (html lang attribute): English or Dutch.
// Linked to the 3D model (extras/ctLink.ts): a plane in 3D shows the height of the slice and the camera goes to that level; the cut hides everything above it;
// selecting a structure in 3D jumps to the slice at its height (when it lies within the thorax or abdomen series).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './States';
import { ctCut, ctHidePlane, ctSelectionHeight, ctShowPlane } from '../extras/ctLink';
import '../tools.css';

type Slice = { index: number; y: number; level: string } & Record<string, string | number>;
interface Ct { region: string; width: number; height: number; windows: Record<string, { label: string }>; slices: Slice[]; source?: string; license?: string; xMin: number; xMax: number; zMin: number; zMax: number; yMin: number; yMax: number }
const SETS = [
  { id: 'thorax', file: 'ct/thorax-axial.json', nl: 'Borstkas (T1\u2013T12)', en: 'Thorax (T1\u2013T12)', yMin: 1.135, yMax: 1.455 },
  { id: 'abdomen', file: 'ct/abdomen-axial.json', nl: 'Buik (L1\u2013L5)', en: 'Abdomen (L1\u2013L5)', yMin: 0.965, yMax: 1.135 },
];
const WIN_NL: Record<string, string> = { soft: 'Weke delen', lung: 'Long', bone: 'Bot' };
const WIN_EN: Record<string, string> = { soft: 'Soft tissue', lung: 'Lung', bone: 'Bone' };

/** The credit of each series: the dataset by name, its licence, and that Anatomy Studio prepared the slices (the full licence texts are in the Credits page). */
function SetCredit({ id, en }: { id: string; en: boolean }) {
  const a = (href: string, text: string) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
  if (id === 'thorax') {
    return en
      ? <>Chest CT: windowed WebP slices prepared by Anatomy Studio from the {a('https://github.com/Slicer/SlicerTestingData/releases/download/SHA256/4507b664690840abb6cb9af2d919377ffc4ef75b167cb6fd0f747befdb12e38e', '3D Slicer CTChest sample')}, used under the {a('https://slicer.org/LICENSE', '3D Slicer License, Part B')} (obtained under license from The Brigham and Women\u2019s Hospital, Inc.). Full text: Credits.</>
      : <>CT borstkas: bewerkte WebP-doorsneden met een venster, door Anatomy Studio gemaakt van het {a('https://github.com/Slicer/SlicerTestingData/releases/download/SHA256/4507b664690840abb6cb9af2d919377ffc4ef75b167cb6fd0f747befdb12e38e', '3D Slicer CTChest-voorbeeld')}, gebruikt onder de {a('https://slicer.org/LICENSE', '3D Slicer-licentie, Deel B')} (verkregen onder licentie van The Brigham and Women\u2019s Hospital, Inc.). Volledige tekst: Bronnen.</>;
  }
  return en
    ? <>Abdominal CT: {a('https://huggingface.co/datasets/YongchengYAO/TotalSegmentator-CT-Lite', 'TotalSegmentator CT Lite')}, case s1045 (Jakob Wasserthal and collaborators, University Hospital Basel; combined labels and CT volumes by YongchengYAO), {a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Slices prepared by Anatomy Studio.</>
    : <>CT buik: {a('https://huggingface.co/datasets/YongchengYAO/TotalSegmentator-CT-Lite', 'TotalSegmentator CT Lite')}, casus s1045 (Jakob Wasserthal en medewerkers, University Hospital Basel; gecombineerde labels en CT-volumes door YongchengYAO), {a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Doorsneden gemaakt door Anatomy Studio.</>;
}

export function CtTab({ onClose }: { onClose: () => void }) {
  const en = document.documentElement.lang === 'en';
  const [setId, setSetId] = useState('thorax');
  const [data, setData] = useState<Ct | null | 'error'>(null);
  const [i, setI] = useState(0);
  const [win, setWin] = useState('soft');
  const [link, setLink] = useState(true);
  const [cut, setCut] = useState(false);
  const [outside, setOutside] = useState(false);
  const pendingY = useRef<number | null>(null);
  const flown = useRef('');

  useEffect(() => {
    setData(null);
    const file = SETS.find((s) => s.id === setId)!.file;
    void fetch(file).then((r) => (r.ok ? (r.json() as Promise<Ct>) : Promise.reject(new Error('missing')))).then((d) => {
      const slices = [...d.slices].sort((a, b) => b.y - a.y);
      setData({ ...d, slices });
      const want = pendingY.current;
      pendingY.current = null;
      if (want !== null) {
        let best = 0;
        slices.forEach((s, k) => { if (Math.abs(s.y - want) < Math.abs(slices[best].y - want)) best = k; });
        setI(best);
      } else setI(Math.floor(slices.length / 2));
      setWin('soft');
    }).catch(() => setData('error'));
  }, [setId]);

  const keys = useMemo(() => (data && data !== 'error' ? Object.keys(data.slices[0] ?? {}).filter((k) => typeof data.slices[0][k] === 'string' && String(data.slices[0][k]).endsWith('.webp')) : []), [data]);
  const levels = useMemo(() => (data && data !== 'error' ? [...new Set(data.slices.map((s) => s.level))] : []), [data]);
  const slice = data && data !== 'error' ? data.slices[i] : undefined;
  const winName = (k: string): string => (en ? WIN_EN[k] : WIN_NL[k]) ?? (data && data !== 'error' ? data.windows[k]?.label : undefined) ?? k;

  // 3D: the plane at the height of this slice (the camera goes to that level when the link is switched on or the series changes), and the cut
  useEffect(() => {
    if (!link || !data || data === 'error' || !slice) { ctHidePlane(); return; }
    const key = setId + '|' + String(cut);
    const fly = flown.current !== key ? (cut ? 'top' : 'level') : false;
    flown.current = key;
    ctShowPlane(data, slice.y, fly);
    ctCut(cut, slice.y);
  }, [link, cut, data, i, setId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { ctHidePlane(); }, []);

  // the other way: select a structure in 3D and the CT jumps to the slice at its height
  useEffect(() => {
    if (!link) return;
    let last = '';
    const t = window.setInterval(() => {
      const s = ctSelectionHeight();
      if (!s || s.id === last) return;
      last = s.id;
      const target = SETS.find((x) => s.y >= x.yMin - 0.01 && s.y <= x.yMax + 0.01);
      if (!target) { setOutside(true); return; }
      setOutside(false);
      if (target.id !== setId) { pendingY.current = s.y; setSetId(target.id); return; }
      if (data && data !== 'error') {
        let best = 0;
        data.slices.forEach((sl, k) => { if (Math.abs(sl.y - s.y) < Math.abs(data.slices[best].y - s.y)) best = k; });
        setI(best);
      }
    }, 500);
    return () => window.clearInterval(t);
  }, [link, setId, data]);

  return (
    <div className="tl-sheet">
      <header className="tl-top">
        <h1>{en ? 'CT slices' : 'CT-doorsneden'}</h1>
        <button className="atlas-x" onClick={onClose} aria-label={en ? 'Close' : 'Sluiten'}><Icon name="close" size={18} /></button>
      </header>
      <div className="tl-scroll">
        <div className="tl-chips">{SETS.map((s) => <button key={s.id} className={'chip' + (setId === s.id ? ' on' : '')} onClick={() => setSetId(s.id)}>{en ? s.en : s.nl}</button>)}</div>
        {data === null && <div className="atlas-empty"><span className="spinner" /></div>}
        {data === 'error' && <div className="atlas-empty">{en ? 'The CT images are not in the app yet. Run the \u201cCourse import\u201d workflow in the private repository and build the app again.' : 'De CT-beelden zijn nog niet in de app gezet. Start de workflow \u201cCourse import\u201d in de private repository en bouw de app opnieuw.'}</div>}
        {slice && data !== 'error' && data && (
          <>
            <div className="tl-image" style={{ aspectRatio: `${data.width} / ${data.height}` }}>
              {keys.map((k) => <img key={k} src={String(slice[k])} alt={`CT ${slice.level}`} className={k === win ? 'on' : ''} draggable={false} />)}
              <span className="tl-r">R</span><span className="tl-l">L</span>
              <span className="tl-level">{slice.level}</span>
            </div>
            <div className="tl-chips">{keys.map((k) => <button key={k} className={'chip' + (k === win ? ' on' : '')} onClick={() => setWin(k)}>{winName(k)}</button>)}</div>
            <div className="tl-slider">
              <span>{en ? 'Head' : 'Kop'}</span>
              <input type="range" min={0} max={data.slices.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label={en ? 'Level' : 'Niveau'} />
              <span>{en ? 'Feet' : 'Voeten'}</span>
            </div>
            <div className="tl-chips">{levels.map((l) => <button key={l} className={'chip' + (l === slice.level ? ' on' : '')} onClick={() => setI(data.slices.findIndex((s) => s.level === l) + Math.floor(data.slices.filter((s) => s.level === l).length / 2))}>{l}</button>)}</div>
            <div className="tl-chips">
              <button className={'chip' + (link ? ' on' : '')} onClick={() => { setLink((v) => !v); if (link) setCut(false); }}>{en ? 'Link to 3D' : 'Koppel aan 3D'}</button>
              {link && <button className={'chip' + (cut ? ' on' : '')} onClick={() => setCut((v) => !v)}>{en ? 'Cut in 3D' : 'Doorsnede in 3D'}</button>}
            </div>
            <p className="tl-note">{link
              ? (en ? 'A plane in the 3D model shows the height of this slice. Select a structure in 3D and the CT jumps to its level.' : 'Een vlak in het 3D-model toont de hoogte van deze doorsnede. Selecteer een structuur in 3D en de CT springt naar dat niveau.')
              : (en ? 'Not linked to the 3D model.' : 'Niet gekoppeld aan het 3D-model.')}{outside ? (en ? ' The selected structure lies outside the thorax and abdomen series.' : ' De gekozen structuur ligt buiten de reeksen van borstkas en buik.') : ''}</p>
            <p className="tl-note">{en ? 'Radiological view: the right side of the patient is on the left of the image. This is a different person than the 3D model; the levels match the vertebrae. For orientation only, not for judging anything.' : 'Radiologische weergave: de rechterkant van de pati\u00ebnt staat links op het beeld. Dit is een andere persoon dan het 3D-model; de niveaus komen overeen met de wervels. Alleen om te ori\u00ebnteren, niet om iets te beoordelen.'}</p>
            <p className="tl-credit">{en ? 'Source' : 'Bron'}: {data.source ?? 'Anatomy Studio'} \u00b7 {data.license ?? (en ? 'see credits' : 'zie bronvermelding')}</p>
            <p className="tl-credit"><SetCredit id={setId} en={en} /></p>
          </>
        )}
      </div>
    </div>
  );
}
