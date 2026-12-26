// CT-doorsneden: paired axial CT slices of the Anatomy Studio fork (thorax T1-T12 from the 3D Slicer sample CT, abdomen L1-L5 from TotalSegmentator CT Lite). One body, different from the 3D model: for orientation only.
// Texts follow the language of the page (html lang attribute): English or Dutch.
import { useEffect, useMemo, useState } from 'react';
import { Icon } from './States';
import '../tools.css';

type Slice = { index: number; y: number; level: string } & Record<string, string | number>;
interface Ct { region: string; width: number; height: number; windows: Record<string, { label: string }>; slices: Slice[]; source?: string; license?: string }
const SETS = [
  { id: 'thorax', file: 'ct/thorax-axial.json', nl: 'Borstkas (T1–T12)', en: 'Thorax (T1–T12)' },
  { id: 'abdomen', file: 'ct/abdomen-axial.json', nl: 'Buik (L1–L5)', en: 'Abdomen (L1–L5)' },
];
const WIN_NL: Record<string, string> = { soft: 'Weke delen', lung: 'Long', bone: 'Bot' };
const WIN_EN: Record<string, string> = { soft: 'Soft tissue', lung: 'Lung', bone: 'Bone' };

/** The credit of each series: the dataset by name, its licence, and that Anatomy Studio prepared the slices (the full licence texts are in the Credits page). */
function SetCredit({ id, en }: { id: string; en: boolean }) {
  const a = (href: string, text: string) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
  if (id === 'thorax') {
    return en
      ? <>Chest CT: windowed WebP slices prepared by Anatomy Studio from the {a('https://github.com/Slicer/SlicerTestingData/releases/download/SHA256/4507b664690840abb6cb9af2d919377ffc4ef75b167cb6fd0f747befdb12e38e', '3D Slicer CTChest sample')}, used under the {a('https://slicer.org/LICENSE', '3D Slicer License, Part B')} (obtained under license from The Brigham and Women’s Hospital, Inc.). Full text: Credits.</>
      : <>CT borstkas: bewerkte WebP-doorsneden met een venster, door Anatomy Studio gemaakt van het {a('https://github.com/Slicer/SlicerTestingData/releases/download/SHA256/4507b664690840abb6cb9af2d919377ffc4ef75b167cb6fd0f747befdb12e38e', '3D Slicer CTChest-voorbeeld')}, gebruikt onder de {a('https://slicer.org/LICENSE', '3D Slicer-licentie, Deel B')} (verkregen onder licentie van The Brigham and Women’s Hospital, Inc.). Volledige tekst: Bronnen.</>;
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

  useEffect(() => {
    setData(null);
    const file = SETS.find((s) => s.id === setId)!.file;
    void fetch(file).then((r) => (r.ok ? (r.json() as Promise<Ct>) : Promise.reject(new Error('missing')))).then((d) => {
      const slices = [...d.slices].sort((a, b) => b.y - a.y);
      setData({ ...d, slices });
      setI(Math.floor(slices.length / 2));
      setWin('soft');
    }).catch(() => setData('error'));
  }, [setId]);

  const keys = useMemo(() => (data && data !== 'error' ? Object.keys(data.slices[0] ?? {}).filter((k) => typeof data.slices[0][k] === 'string' && String(data.slices[0][k]).endsWith('.webp')) : []), [data]);
  const levels = useMemo(() => (data && data !== 'error' ? [...new Set(data.slices.map((s) => s.level))] : []), [data]);
  const slice = data && data !== 'error' ? data.slices[i] : undefined;
  const winName = (k: string): string => (en ? WIN_EN[k] : WIN_NL[k]) ?? (data && data !== 'error' ? data.windows[k]?.label : undefined) ?? k;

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
            <p className="tl-note">{en ? 'Radiological view: the right side of the patient is on the left of the image. This is a different person than the 3D model; the levels match the vertebrae. For orientation only, not for judging anything.' : 'Radiologische weergave: de rechterkant van de pati\u00ebnt staat links op het beeld. Dit is een andere persoon dan het 3D-model; de niveaus komen overeen met de wervels. Alleen om te ori\u00ebnteren, niet om iets te beoordelen.'}</p>
            <p className="tl-credit">{en ? 'Source' : 'Bron'}: {data.source ?? 'Anatomy Studio'} · {data.license ?? (en ? 'see credits' : 'zie bronvermelding')}</p>
            <p className="tl-credit"><SetCredit id={setId} en={en} /></p>
          </>
        )}
      </div>
    </div>
  );
}
