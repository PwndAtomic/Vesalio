// CT- en MRI-doorsneden (CT-tab): axial slices of open datasets (see the credits per series). One body, different from the 3D model: for orientation only.
// Texts follow the language of the page (html lang attribute): English or Dutch.
// - The list of series comes from ct/sets.json (made by scripts/ct-mri-build.py); without it the two first CT series are used.
// - Names: when a series has a label picture per slice (lab), tapping or hovering the image names the structure under the finger or pointer, which is also coloured. Practice: the app asks for a structure and you tap it.
// - Side by side: the CT and MRI slice at the same height (series that have a height y, in the frame of the 3D model).
// - Same rules as the Course: the tab is a panel over the lower part of the window (the model stays visible above it, or to the left on the computer), the left panels close, and a button at the top left shows them again (ui/courseLayout.tsx).
// - Linked to the 3D model (extras/ctLink.ts): a plane in 3D shows the height of the slice, the camera goes to that level, the cut hides everything above it,
//   and selecting a structure in 3D jumps to the slice at its height.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './States';
import { ctCut, ctHidePlane, ctSelectionHeight, ctShowPlane } from '../extras/ctLink';
import { CourseDockButton, useCourseLayout } from './courseLayout';
import '../tools.css';
import '../course.css';
import '../ctlabels.css';

type Slice = { index: number; level?: string; y?: number; lab?: string } & Record<string, string | number | undefined>;
interface Ct { kind?: string; region: string; width: number; height: number; windows: Record<string, { label: string }>; slices: Slice[]; legend?: Record<string, string>; colors?: Record<string, string>; source?: string; license?: string; xMin?: number; xMax?: number; zMin?: number; zMax?: number; yMin?: number; yMax?: number }
interface SetInfo { id: string; file: string; nl: string; en: string; kind?: string; yMin?: number | null; yMax?: number | null; hidden?: boolean; labels?: boolean }

const FALLBACK: SetInfo[] = [
  { id: 'thorax', file: 'ct/thorax-axial.json', nl: 'Borstkas (T1–T12)', en: 'Thorax (T1–T12)', kind: 'ct', yMin: 1.135, yMax: 1.455 },
  { id: 'abdomen', file: 'ct/abdomen-axial.json', nl: 'Buik (L1–L5)', en: 'Abdomen (L1–L5)', kind: 'ct', yMin: 0.965, yMax: 1.135 },
];
const PARTNER: Record<string, string[]> = { 'ct-abdomen': ['mri-abdomen'], abdomen: ['mri-abdomen'], 'mri-abdomen': ['ct-abdomen', 'abdomen'] };
const WIN_NL: Record<string, string> = { soft: 'Weke delen', lung: 'Long', bone: 'Bot', mri: 'MRI' };
const WIN_EN: Record<string, string> = { soft: 'Soft tissue', lung: 'Lung', bone: 'Bone', mri: 'MRI' };

// Dutch names of the structures of the datasets (English names from the dataset itself are shown when a name is not in this list)
const NL_NAMES: Record<string, string> = {
  spleen: 'milt', kidney: 'nier', gallbladder: 'galblaas', liver: 'lever', stomach: 'maag', pancreas: 'alvleesklier', adrenal_gland: 'bijnier', esophagus: 'slokdarm', trachea: 'luchtpijp',
  thyroid_gland: 'schildklier', small_bowel: 'dunne darm', duodenum: 'twaalfvingerige darm', colon: 'dikke darm', urinary_bladder: 'urineblaas', prostate: 'prostaat', sacrum: 'heiligbeen',
  heart: 'hart', aorta: 'aorta', inferior_vena_cava: 'onderste holle ader', portal_vein_and_splenic_vein: 'poortader en miltader', iliac_artery: 'iliacale slagader', iliac_vena: 'iliacale ader',
  humerus: 'opperarmbeen', scapula: 'schouderblad', clavicula: 'sleutelbeen', femur: 'dijbeen', hip: 'heupbeen', spinal_cord: 'ruggenmerg', gluteus_maximus: 'grote bilspier', gluteus_medius: 'middelste bilspier',
  gluteus_minimus: 'kleine bilspier', autochthon: 'autochtone rugspier', iliopsoas: 'iliopsoas', brain: 'hersenen', skull: 'schedel', sternum: 'borstbeen', intervertebral_discs: 'tussenwervelschijven',
  lung: 'long', lung_upper_lobe: 'bovenkwab long', lung_lower_lobe: 'onderkwab long', lung_middle_lobe: 'middenkwab long', costal_cartilages: 'ribkraakbeen', subcutaneous_fat: 'onderhuids vet',
};
function labelName(raw: string, en: boolean): string {
  const side = /_(left|right)$/.exec(raw);
  const base = side ? raw.slice(0, -side[0].length) : raw;
  let nm: string;
  const v = /^vertebrae_([A-Z]\d+)$/.exec(raw);
  const rib = /^rib_(left|right)_(\d+)$/.exec(raw);
  if (v) return (en ? 'Vertebra ' : 'Wervel ') + v[1];
  if (rib) return en ? `Rib ${rib[2]} (${rib[1]})` : `Rib ${rib[2]} ${rib[1] === 'left' ? 'links' : 'rechts'}`;
  const pretty = base.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
  nm = en ? pretty : (NL_NAMES[base] ?? pretty).replace(/^./, (c) => c.toUpperCase());
  if (side) nm += en ? ` (${side[1]})` : side[1] === 'left' ? ' links' : ' rechts';
  return nm;
}

function SetCredit({ id, en }: { id: string; en: boolean }) {
  const a = (href: string, text: string) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
  if (id === 'thorax') {
    return en
      ? <>Chest CT: windowed WebP slices prepared by Anatomy Studio from the {a('https://github.com/Slicer/SlicerTestingData/releases/download/SHA256/4507b664690840abb6cb9af2d919377ffc4ef75b167cb6fd0f747befdb12e38e', '3D Slicer CTChest sample')}, used under the {a('https://slicer.org/LICENSE', '3D Slicer License, Part B')} (obtained under license from The Brigham and Women’s Hospital, Inc.). Full text: Credits.</>
      : <>CT borstkas: bewerkte WebP-doorsneden met een venster, door Anatomy Studio gemaakt van het {a('https://github.com/Slicer/SlicerTestingData/releases/download/SHA256/4507b664690840abb6cb9af2d919377ffc4ef75b167cb6fd0f747befdb12e38e', '3D Slicer CTChest-voorbeeld')}, gebruikt onder de {a('https://slicer.org/LICENSE', '3D Slicer-licentie, Deel B')} (verkregen onder licentie van The Brigham and Women’s Hospital, Inc.). Volledige tekst: Bronnen.</>;
  }
  if (id.startsWith('mri-')) {
    return en
      ? <>MRI: {a('https://doi.org/10.5281/zenodo.22688334', 'TotalSegmentator MRI dataset v3.0.0')} (Wasserthal J, Akinci D’Antonoli T, et al., University Hospital Basel), {a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Changes: one scan per region, slices selected, cropped, windowed and resized; the structure masks were merged into one label picture per slice.</>
      : <>MRI: {a('https://doi.org/10.5281/zenodo.22688334', 'TotalSegmentator MRI dataset v3.0.0')} (Wasserthal J, Akinci D’Antonoli T e.a., University Hospital Basel), {a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Wijzigingen: één scan per regio, doorsneden gekozen, bijgesneden, met een venster en verkleind; de maskers van de structuren zijn samengevoegd tot één labelplaatje per doorsnede.</>;
  }
  return en
    ? <>Abdominal CT: {a('https://huggingface.co/datasets/YongchengYAO/TotalSegmentator-CT-Lite', 'TotalSegmentator CT Lite')}, case s1045 (Jakob Wasserthal and collaborators, University Hospital Basel; combined labels and CT volumes by YongchengYAO), {a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Slices prepared by Anatomy Studio{id === 'ct-abdomen' ? '; the labelled series was cut again from the same case' : ''}.</>
    : <>CT buik: {a('https://huggingface.co/datasets/YongchengYAO/TotalSegmentator-CT-Lite', 'TotalSegmentator CT Lite')}, casus s1045 (Jakob Wasserthal en medewerkers, University Hospital Basel; gecombineerde labels en CT-volumes door YongchengYAO), {a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Doorsneden gemaakt door Anatomy Studio{id === 'ct-abdomen' ? '; de reeks met namen is opnieuw gesneden uit dezelfde casus' : ''}.</>;
}

interface LabPic { w: number; h: number; ids: Uint8Array }
const hexRgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export function CtTab({ onClose }: { onClose: () => void }) {
  const en = document.documentElement.lang === 'en';
  const [sets, setSets] = useState<SetInfo[]>(FALLBACK);
  const [setId, setSetId] = useState('thorax');
  const [data, setData] = useState<Ct | null | 'error'>(null);
  const [i, setI] = useState(0);
  const [win, setWin] = useState('soft');
  const [link, setLink] = useState(true);
  const [cut, setCut] = useState(false);
  const [outside, setOutside] = useState(false);
  const [names, setNames] = useState(true);
  const [pair, setPair] = useState(false);
  const [partner, setPartner] = useState<Ct | null>(null);
  const [labVer, setLabVer] = useState(0);
  const [hover, setHover] = useState<number>(0);
  const [picked, setPicked] = useState<number>(0);
  const [quiz, setQuiz] = useState<{ target: number; state: 'ask' | 'right' | 'wrong'; tries: number } | null>(null);
  const pendingY = useRef<number | null>(null);
  const flown = useRef('');
  const lab = useRef<LabPic | null>(null);
  const ov = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  const engine = (window as unknown as { __vesalioEngine?: { setViewInsets?: (top: number, bottom: number) => void } }).__vesalioEngine;
  const [dock, setDock] = useCourseLayout(engine, false);
  useEffect(() => {
    engine?.setViewInsets?.(70, open ? Math.round(window.innerHeight * 0.56) : 150);
    return () => { engine?.setViewInsets?.(0, 0); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void fetch('ct/sets.json').then((r) => (r.ok ? r.json() : null)).then((d: { sets?: SetInfo[] } | null) => {
      if (d?.sets?.length) {
        const list = d.sets.filter((s) => !s.hidden);
        setSets(list);
        setSetId((cur) => (list.some((s) => s.id === cur) ? cur : list[0].id));
      }
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    setData(null); setQuiz(null); setPicked(0); setHover(0);
    const info = sets.find((s) => s.id === setId);
    if (!info) return;
    void fetch(info.file).then((r) => (r.ok ? (r.json() as Promise<Ct>) : Promise.reject(new Error('missing')))).then((d) => {
      const hasY = d.slices.every((s) => typeof s.y === 'number');
      const slices = [...d.slices].sort((a, b) => (hasY ? (b.y as number) - (a.y as number) : b.index - a.index));
      setData({ ...d, slices });
      const want = pendingY.current;
      pendingY.current = null;
      if (want !== null && hasY) {
        let best = 0;
        slices.forEach((s, k) => { if (Math.abs((s.y as number) - want) < Math.abs((slices[best].y as number) - want)) best = k; });
        setI(best);
      } else setI(Math.floor(slices.length / 2));
      setWin(Object.keys(d.windows)[0] ?? 'soft');
    }).catch(() => setData('error'));
  }, [setId, sets]);

  const keys = useMemo(() => (data && data !== 'error' ? Object.keys(data.windows) : []), [data]);
  const levels = useMemo(() => (data && data !== 'error' ? [...new Set(data.slices.map((s) => s.level).filter((l): l is string => !!l))] : []), [data]);
  const slice = data && data !== 'error' ? data.slices[i] : undefined;
  const winName = (k: string): string => (en ? WIN_EN[k] : WIN_NL[k]) ?? (data && data !== 'error' ? data.windows[k]?.label : undefined) ?? k;
  const hasY = !!slice && typeof slice.y === 'number';
  const hasLab = !!slice?.lab && !!data && data !== 'error' && !!data.legend;

  // the label picture of this slice
  useEffect(() => {
    lab.current = null;
    setLabVer((n) => n + 1);
    if (!slice?.lab) return;
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true });
      if (!x) return;
      x.drawImage(img, 0, 0);
      const px = x.getImageData(0, 0, c.width, c.height).data;
      const ids = new Uint8Array(c.width * c.height);
      for (let n = 0; n < ids.length; n++) ids[n] = px[n * 4];
      lab.current = { w: c.width, h: c.height, ids };
      setLabVer((n) => n + 1);
    };
    img.src = String(slice.lab);
    return () => { alive = false; };
  }, [slice?.lab]);

  // colour the structure that is hovered, tapped or asked for
  useEffect(() => {
    const cv = ov.current, L = lab.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    if (!L || !data || data === 'error') { ctx.clearRect(0, 0, cv.width, cv.height); return; }
    cv.width = L.w; cv.height = L.h;
    ctx.clearRect(0, 0, L.w, L.h);
    const show = quiz ? (quiz.state === 'ask' ? 0 : quiz.target) : (picked || hover);
    if (!show || !names) return;
    const col = hexRgb(data.colors?.[String(show)] ?? '#59d2e0');
    const im = ctx.createImageData(L.w, L.h);
    for (let n = 0; n < L.ids.length; n++) if (L.ids[n] === show) { im.data[n * 4] = col[0]; im.data[n * 4 + 1] = col[1]; im.data[n * 4 + 2] = col[2]; im.data[n * 4 + 3] = 150; }
    ctx.putImageData(im, 0, 0);
  }, [labVer, hover, picked, quiz, names, data]);

  const idAt = (e: { clientX: number; clientY: number }): number => {
    const L = lab.current, el = box.current;
    if (!L || !el) return 0;
    const r = el.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * L.w), y = Math.floor(((e.clientY - r.top) / r.height) * L.h);
    if (x < 0 || y < 0 || x >= L.w || y >= L.h) return 0;
    return L.ids[y * L.w + x];
  };
  const nameOfId = (id: number): string => (id && data && data !== 'error' && data.legend?.[String(id)] ? labelName(data.legend[String(id)], en) : '');

  const startQuiz = (): void => {
    const L = lab.current;
    if (!L) return;
    const count = new Map<number, number>();
    for (let n = 0; n < L.ids.length; n++) if (L.ids[n]) count.set(L.ids[n], (count.get(L.ids[n]) ?? 0) + 1);
    const pool = [...count.entries()].filter(([, c]) => c >= 250).map(([id]) => id);
    if (pool.length === 0) return;
    setPicked(0);
    setQuiz({ target: pool[Math.floor(Math.random() * pool.length)], state: 'ask', tries: 0 });
  };
  const onTap = (e: React.PointerEvent): void => {
    if (!hasLab || !names) return;
    const id = idAt(e);
    if (quiz && quiz.state === 'ask') {
      if (id === quiz.target) setQuiz({ ...quiz, state: 'right' });
      else setQuiz({ ...quiz, tries: quiz.tries + 1, state: quiz.tries + 1 >= 2 ? 'wrong' : 'ask' });
      return;
    }
    setPicked(id === picked ? 0 : id);
  };

  // the other series at the same height
  useEffect(() => {
    setPartner(null);
    if (!pair) return;
    const opts = (PARTNER[setId] ?? []).map((id) => sets.find((s) => s.id === id)).filter((s): s is SetInfo => !!s);
    if (opts.length === 0) return;
    let alive = true;
    void fetch(opts[0].file).then((r) => (r.ok ? (r.json() as Promise<Ct>) : null)).then((d) => { if (alive && d) setPartner(d); }).catch(() => undefined);
    return () => { alive = false; };
  }, [pair, setId, sets]);
  const canPair = (PARTNER[setId] ?? []).some((id) => sets.some((s) => s.id === id));
  const partnerSlice = useMemo(() => {
    if (!partner || !slice || typeof slice.y !== 'number') return undefined;
    const heights=partner.slices.map(s=>s.y).filter((y):y is number=>typeof y==='number'&&Number.isFinite(y));
    if(!heights.length||slice.y<Math.min(...heights)||slice.y>Math.max(...heights))return undefined;
    let best: Slice | undefined;
    for (const s of partner.slices) if (typeof s.y === 'number' && (!best || Math.abs(s.y - (slice.y as number)) < Math.abs((best.y as number) - (slice.y as number)))) best = s;
    return best;
  }, [partner, slice]);
  const partnerKey = partner ? Object.keys(partner.windows)[0] : '';

  // 3D: the plane at the height of this slice (the camera goes to that level when the link is switched on or the series changes), and the cut
  useEffect(() => {
    if (!link || !data || data === 'error' || !slice || typeof slice.y !== 'number' || data.xMin === undefined) { ctHidePlane(); flown.current=''; return; }
    const key = setId + '|' + String(cut);
    const fly = flown.current !== key ? (cut ? 'top' : 'level') : false;
    flown.current = key;
    ctShowPlane({ xMin: data.xMin, xMax: data.xMax as number, zMin: data.zMin as number, zMax: data.zMax as number }, slice.y, fly);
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
      const target = sets.find((x) => typeof x.yMin === 'number' && typeof x.yMax === 'number' && x.kind === 'ct' && s.y >= (x.yMin as number) - 0.01 && s.y <= (x.yMax as number) + 0.01);
      if (!target) { setOutside(true); return; }
      setOutside(false);
      const cur = sets.find((x) => x.id === setId);
      const stay = cur && typeof cur.yMin === 'number' && s.y >= (cur.yMin as number) - 0.01 && s.y <= (cur.yMax as number) + 0.01;
      if (!stay && target.id !== setId) { pendingY.current = s.y; setSetId(target.id); return; }
      if (data && data !== 'error' && data.slices.every((sl) => typeof sl.y === 'number')) {
        let best = 0;
        data.slices.forEach((sl, k) => { if (Math.abs((sl.y as number) - s.y) < Math.abs((data.slices[best].y as number) - s.y)) best = k; });
        setI(best);
      }
    }, 500);
    return () => window.clearInterval(t);
  }, [link, setId, data, sets]);

  const nameShown = quiz ? '' : nameOfId(picked || hover);
  return (
    <>
    <CourseDockButton dock={dock} onToggle={() => setDock((v) => !v)} en={en} />
    <div className={'crs-sheet ct-sheet' + (open ? '' : ' small')}>
      <header className="crs-top">
        <span className="crs-gap" />
        <h1>{en ? 'CT and MRI slices' : 'CT- en MRI-doorsneden'}</h1>
        <button className="crs-fold" onClick={() => setOpen((v) => !v)} aria-label={open ? (en ? 'Collapse' : 'Inklappen') : (en ? 'Expand' : 'Uitklappen')}>{open ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>}</button>
        <button className="atlas-x" onClick={onClose} aria-label={en ? 'Close' : 'Sluiten'}><Icon name="close" size={18} /></button>
      </header>
      <div className="crs-scroll">
        <div className="tl-chips">{sets.map((s) => <button key={s.id} className={'chip' + (setId === s.id ? ' on' : '')} onClick={() => setSetId(s.id)}>{en ? s.en : s.nl}</button>)}</div>
        {data === null && <div className="atlas-empty"><span className="spinner" /></div>}
        {data === 'error' && <div className="atlas-empty">{en ? 'These images are not in the app yet. Run the “Course import” workflow (CT) or “CT and MRI build” in the private repository and build the app again.' : 'Deze beelden zijn nog niet in de app gezet. Start de workflow “Course import” (CT) of “CT and MRI build” in de private repository en bouw de app opnieuw.'}</div>}
        {slice && data !== 'error' && data && (
          <>
            <div className={pair && partnerSlice ? 'tl-pair' : ''}>
              <div>
                <div ref={box} className={'tl-image' + (hasLab && names ? ' pick' : '')} style={{ aspectRatio: `${data.width} / ${data.height}` }}
                  onPointerMove={(e) => { if (hasLab && names && e.pointerType === 'mouse') setHover(idAt(e)); }} onPointerLeave={() => setHover(0)} onPointerUp={onTap}>
                  {keys.map((k) => <img key={k} src={String(slice[k])} alt={`${data.kind === 'mri' ? 'MRI' : 'CT'} ${slice.level ?? ''}`} className={k === win ? 'on' : ''} draggable={false} />)}
                  {hasLab && <canvas ref={ov} className="tl-ov" />}
                  <span className="tl-r">R</span><span className="tl-l">L</span>
                  {slice.level && <span className="tl-level">{slice.level}</span>}
                </div>
                {pair && partnerSlice && <p className="tl-cap">{data.kind === 'mri' ? 'MRI' : 'CT'}</p>}
              </div>
              {pair && partnerSlice && partner && (
                <div>
                  <div className="tl-image" style={{ aspectRatio: `${partner.width} / ${partner.height}` }}>
                    <img src={String(partnerSlice[partnerKey])} alt="" className="on" draggable={false} />
                    <span className="tl-r">R</span><span className="tl-l">L</span>
                    {partnerSlice.level && <span className="tl-level">{partnerSlice.level}</span>}
                  </div>
                  <p className="tl-cap">{partner.kind === 'mri' ? 'MRI' : 'CT'}</p>
                </div>
              )}
            </div>
            {hasLab && names && !quiz && <p className="tl-name">{nameShown || (en ? 'Tap or point at a structure to see its name.' : 'Tik of wijs een structuur aan voor de naam.')}</p>}
            {quiz && (
              <div className="tl-name tl-quiz">
                {quiz.state === 'ask' && <span>{en ? 'Tap on: ' : 'Tik op: '}<strong>{nameOfId(quiz.target)}</strong>{quiz.tries > 0 ? (en ? ' · not that one, try again' : ' · niet die, probeer nog eens') : ''}</span>}
                {quiz.state === 'right' && <span><strong>{en ? 'Correct!' : 'Goed!'}</strong> {nameOfId(quiz.target)}</span>}
                {quiz.state === 'wrong' && <span>{en ? 'It is the coloured structure: ' : 'Het is de gekleurde structuur: '}<strong>{nameOfId(quiz.target)}</strong></span>}
                <span className="tl-quiz-btns">
                  {quiz.state === 'ask' && <button className="chip" onClick={() => setQuiz({ ...quiz, state: 'wrong' })}>{en ? 'Show' : 'Toon'}</button>}
                  {quiz.state !== 'ask' && <button className="chip on" onClick={startQuiz}>{en ? 'Next' : 'Volgende'}</button>}
                  <button className="chip" onClick={() => setQuiz(null)}>{en ? 'Stop' : 'Stop'}</button>
                </span>
              </div>
            )}
            <div className="tl-chips">{keys.length > 1 && keys.map((k) => <button key={k} className={'chip' + (k === win ? ' on' : '')} onClick={() => setWin(k)}>{winName(k)}</button>)}
              {hasLab && <button className={'chip' + (names ? ' on' : '')} onClick={() => { setNames((v) => !v); setQuiz(null); setPicked(0); }}>{en ? 'Names' : 'Namen'}</button>}
              {hasLab && names && !quiz && <button className="chip" onClick={startQuiz}>{en ? 'Practice' : 'Oefenen'}</button>}
              {canPair && hasY && <button className={'chip' + (pair ? ' on' : '')} onClick={() => setPair((v) => !v)}>{en ? 'CT + MRI side by side' : 'CT + MRI naast elkaar'}</button>}
            </div>
            <div className="tl-chips">
              <button className="chip" disabled={i===0} onClick={()=>{setI(i-1);setPicked(0);setQuiz(null);}}>{en?'Previous slice':'Vorige snede'}</button>
              <output aria-live="polite">{i+1} / {data.slices.length}</output>
              <button className="chip" disabled={i>=data.slices.length-1} onClick={()=>{setI(i+1);setPicked(0);setQuiz(null);}}>{en?'Next slice':'Volgende snede'}</button>
            </div>
            {pair&&partner&&!partnerSlice&&<p role="status">{en?'No matching slice at this height.':'Geen bijpassende snede op deze hoogte.'}</p>}
            <div className="tl-slider">
              <span>{en ? 'Head' : 'Kop'}</span>
              <input type="range" min={0} max={data.slices.length - 1} value={i} onChange={(e) => { setI(Number(e.target.value)); setPicked(0); setQuiz(null); }} aria-label={en ? 'Level' : 'Niveau'} />
              <span>{en ? 'Feet' : 'Voeten'}</span>
            </div>
            {levels.length > 0 && <div className="tl-chips">{levels.map((l) => <button key={l} className={'chip' + (l === slice.level ? ' on' : '')} onClick={() => setI(data.slices.findIndex((s) => s.level === l) + Math.floor(data.slices.filter((s) => s.level === l).length / 2))}>{l}</button>)}</div>}
            {hasY && (
              <div className="tl-chips">
                <button aria-pressed={link} className={'chip' + (link ? ' on' : '')} onClick={() => { setLink((v) => !v); if (link) setCut(false); }}>{en ? 'Link to 3D' : 'Koppel aan 3D'}</button>
                {link && <button aria-pressed={cut} className={'chip' + (cut ? ' on' : '')} onClick={() => setCut((v) => !v)}>{en ? 'Cut in 3D' : 'Doorsnede in 3D'}</button>}
              </div>
            )}
            {hasY && <p className="tl-note">{link
              ? (en ? 'A plane in the 3D model shows the height of this slice. Select a structure in 3D and the CT jumps to its level.' : 'Een vlak in het 3D-model toont de hoogte van deze doorsnede. Selecteer een structuur in 3D en de CT springt naar dat niveau.')
              : (en ? 'Not linked to the 3D model.' : 'Niet gekoppeld aan het 3D-model.')}{outside ? (en ? ' The selected structure lies outside the CT series.' : ' De gekozen structuur ligt buiten de CT-reeksen.') : ''}</p>}
            {!hasY && <p className="tl-note">{en ? 'This series has no height in the 3D model, so there is no link to it.' : 'Deze reeks heeft geen hoogte in het 3D-model, dus er is geen koppeling mee.'}</p>}
            <p className="tl-note">{en ? 'Radiological view: the right side of the patient is on the left of the image. This is a different person than the 3D model; the levels match the vertebrae. Names come from the dataset’s automatic and reviewed segmentations. For orientation only, not for judging anything.' : 'Radiologische weergave: de rechterkant van de patiënt staat links op het beeld. Dit is een andere persoon dan het 3D-model; de niveaus komen overeen met de wervels. Namen komen uit de segmentaties van de dataset. Alleen om te oriënteren, niet om iets te beoordelen.'}</p>
            <p className="tl-credit">{en ? 'Source' : 'Bron'}: {data.source ?? 'Anatomy Studio'} · {data.license ?? (en ? 'see credits' : 'zie bronvermelding')}</p>
            <p className="tl-credit"><SetCredit id={setId} en={en} /></p>
          </>
        )}
      </div>
    </div>
    </>
  );
}
