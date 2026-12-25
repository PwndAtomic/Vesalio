// Oor: the middle and inner ear (Z-Anatomy meshes as packed by Anatomy Studio, CC BY-SA 4.0), in a small viewer of its own. Parts: eardrum, malleus, incus, stapes, vestibule with canals, cochlea.
// Texts are in Dutch or English, following the language of the page (html lang attribute).
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Icon } from './States';
import '../tools.css';

interface EarPart { id: string; name: string; positions: number; indices: number; vertexCount: number; indexCount: number }
interface EarFile { parts: EarPart[] }
// id, Dutch name, Latin name, Dutch text, colour, English name, English text
const VIEWS: [string, string, string, string, string, string, string][] = [
  ['tympanic-membrane', 'Trommelvlies', 'Membrana tympanica', 'Geluidsgolven laten het trommelvlies bewegen. Zoek de plek waar de binnenkant het handvat van de hamer raakt.', '#d9a79a', 'Eardrum', 'Sound waves make the eardrum move. Find the spot where its inner side meets the handle of the malleus.'],
  ['malleus', 'Hamer', 'Malleus', 'Het handvat beweegt mee met het trommelvlies. Volg de kop naar zijn gewricht met het aambeeld.', '#efe2c4', 'Hammer', 'The handle moves with the eardrum. Follow the head to its joint with the incus.'],
  ['incus', 'Aambeeld', 'Incus', 'Het aambeeld verbindt de hamer met de stijgbeugel. Volg de lange poot naar de kop van de stijgbeugel.', '#e6d6b0', 'Anvil', 'The incus links the malleus to the stapes. Follow the long limb to the head of the stapes.'],
  ['stapes', 'Stijgbeugel', 'Stapes', 'De voetplaat beweegt in het ovale venster. Haar beweging brengt de trilling over op de vloeistof in het binnenoor.', '#f4ead2', 'Stirrup', 'The footplate moves in the oval window. Its movement passes the vibration on to the fluid of the inner ear.'],
  ['cochlea', 'Slakkenhuis', 'Cochlea', 'Het spiraalvormige slakkenhuis bevat het zintuigorgaan voor het gehoor. Beweging erin buigt de haarcelbundels en start een zenuwsignaal.', '#e8b04a', 'Cochlea', 'The spiral cochlea holds the sense organ for hearing. Movement inside it bends the hair-cell bundles and starts a nerve signal.'],
  ['vestibule', 'Vestibulum en halfcirkelvormige kanalen', 'Vestibulum, canales semicirculares', 'Het vestibulum bevat organen die hoofdkanteling en rechtlijnige versnelling waarnemen. De halfcirkelvormige kanalen registreren draaiversnelling.', '#7fb6d9', 'Vestibule and semicircular canals', 'The vestibule contains organs that sense head tilt and straight-line acceleration. The semicircular canals register rotational acceleration.'],
];

async function gunzip(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const sig = new Uint8Array(buf, 0, 2);
  if (sig[0] !== 0x1f || sig[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export function EarTab({ onClose }: { onClose: () => void }) {
  const en = document.documentElement.lang === 'en';
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ setSide: (s: string) => void; show: (key: string, isolate: boolean) => void } | null>(null);
  const [side, setSide] = useState('l');
  const [sel, setSel] = useState(0);
  const [isolate, setIsolate] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const selRef = useRef({ side: 'l', sel: 0, isolate: false });
  selRef.current = { side, sel, isolate };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dead = false;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.002, 3);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(0.3, 0.6, 1); scene.add(key);
    const rim = new THREE.DirectionalLight(0xaaccff, 0.8); rim.position.set(-0.5, -0.2, -1); scene.add(rim);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.minDistance = 0.012; controls.maxDistance = 0.4;
    const meshes = new Map<string, THREE.Mesh>();
    const ray = new THREE.Raycaster();
    const box = (side: string): THREE.Box3 => { const b = new THREE.Box3(); for (const [id, m] of meshes) if (id.endsWith('-' + side)) b.union(new THREE.Box3().setFromObject(m)); return b; };
    const frame = (side: string): void => {
      const b = box(side); if (b.isEmpty()) return;
      const c = b.getCenter(new THREE.Vector3()); const r = b.getSize(new THREE.Vector3()).length() / 2;
      controls.target.copy(c);
      camera.position.copy(c).add(new THREE.Vector3(side === 'l' ? 0.6 : -0.6, 0.25, 1).normalize().multiplyScalar(Math.max(r * 2.6, 0.03)));
      controls.update();
    };
    const apply = (side: string, selKey: string, iso: boolean): void => {
      for (const [id, m] of meshes) {
        const mine = id.endsWith('-' + side);
        const isSel = id === `ZA:ear-${selKey}-${side}`;
        m.visible = mine && (!iso || isSel);
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.emissive.set(isSel ? 0x2255aa : 0x000000);
        mat.emissiveIntensity = isSel ? 0.55 : 0;
      }
    };
    api.current = {
      setSide: (s) => { apply(s, VIEWS[selRef.current.sel][0], selRef.current.isolate); frame(s); },
      show: (k, iso) => apply(selRef.current.side, k, iso),
    };
    const size = (): void => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); };
    const ro = new ResizeObserver(size); ro.observe(el); size();
    let raf = 0;
    const loop = (): void => { raf = requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); };
    loop();
    const onTap = (ev: PointerEvent): void => {
      const rect = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1), camera);
      const hit = ray.intersectObjects([...meshes.values()].filter((m) => m.visible), false)[0];
      if (!hit) return;
      const idx = VIEWS.findIndex(([k]) => hit.object.name === `ZA:ear-${k}-${selRef.current.side}`);
      if (idx >= 0) setSel(idx);
    };
    let down = { x: 0, y: 0 };
    const pd = (e: PointerEvent): void => { down = { x: e.clientX, y: e.clientY }; };
    const pu = (e: PointerEvent): void => { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) onTap(e); };
    renderer.domElement.addEventListener('pointerdown', pd); renderer.domElement.addEventListener('pointerup', pu);

    void (async () => {
      try {
        const meta = (await (await fetch('ear/male-ear.json')).json()) as EarFile;
        const raw = await (await fetch('ear/zanatomy-ear-male.bin.gz')).arrayBuffer();
        const buf = await gunzip(raw);
        if (dead) return;
        for (const p of meta.parts) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf.slice(p.positions, p.positions + p.vertexCount * 12)), 3));
          g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.slice(p.indices, p.indices + p.indexCount * 4)), 1));
          g.computeVertexNormals();
          const view = VIEWS.find(([k]) => p.id.includes('-' + k + '-'));
          const mat = new THREE.MeshStandardMaterial({ color: view?.[4] ?? '#cccccc', roughness: 0.55, metalness: 0.02, side: THREE.DoubleSide, transparent: view?.[0] === 'tympanic-membrane', opacity: view?.[0] === 'tympanic-membrane' ? 0.85 : 1 });
          const m = new THREE.Mesh(g, mat); m.name = p.id; meshes.set(p.id, m); scene.add(m);
        }
        apply(selRef.current.side, VIEWS[selRef.current.sel][0], selRef.current.isolate);
        frame(selRef.current.side);
        setState('ready');
      } catch { if (!dead) setState('error'); }
    })();

    return () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); api.current = null;
      renderer.domElement.removeEventListener('pointerdown', pd); renderer.domElement.removeEventListener('pointerup', pu);
      for (const m of meshes.values()) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
      controls.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, []);

  useEffect(() => { api.current?.setSide(side); }, [side]);
  useEffect(() => { api.current?.show(VIEWS[sel][0], isolate); }, [sel, isolate]);
  const v = VIEWS[sel];
  const name = en ? v[5] : v[1];
  const text = en ? v[6] : v[3];

  return (
    <div className="tl-sheet">
      <header className="tl-top">
        <h1>{en ? 'Ear: middle and inner ear' : 'Oor: midden- en binnenoor'}</h1>
        <button className="atlas-x" onClick={onClose} aria-label={en ? 'Close' : 'Sluiten'}><Icon name="close" size={18} /></button>
      </header>
      <div className="tl-ear" ref={host}>
        {state === 'loading' && <div className="tl-ear-msg"><span className="spinner" /></div>}
        {state === 'error' && <div className="tl-ear-msg">{en ? 'The ear model is not in the app yet. Run the \u201cCourse import\u201d workflow in the private repository and build the app again.' : 'Het oormodel is nog niet in de app gezet. Start de workflow \u201cCourse import\u201d in de private repository en bouw de app opnieuw.'}</div>}
      </div>
      <div className="tl-panel">
        <div className="tl-chips">
          {['l', 'r'].map((s) => <button key={s} className={'chip' + (side === s ? ' on' : '')} onClick={() => setSide(s)}>{s === 'l' ? (en ? 'Left' : 'Links') : (en ? 'Right' : 'Rechts')}</button>)}
          <button className={'chip' + (isolate ? ' on' : '')} onClick={() => setIsolate((x) => !x)}>{isolate ? (en ? 'Show all' : 'Toon alles') : (en ? 'This part only' : 'Alleen dit deel')}</button>
        </div>
        <div className="tl-chips">{VIEWS.map((x, i) => <button key={x[0]} className={'chip' + (sel === i ? ' on' : '')} onClick={() => setSel(i)}>{(en ? x[5] : x[1]).split(en ? ' and ' : ' en ')[0]}</button>)}</div>
        <h2 className="tl-name">{name} <em lang="la">{v[2]}</em></h2>
        <p className="tl-text">{text}</p>
        <p className="tl-credit">{en ? 'Separate Z-Anatomy meshes (CC BY-SA 4.0), packed by Anatomy Studio. The reference skull has no ear cavities, so the ear is shown apart from the body.' : 'Losse Z-Anatomy-meshes (CC BY-SA 4.0), verpakt door Anatomy Studio. Het referentieschedel mist de oorholten, dus het oor staat los van het lichaam.'}</p>
      </div>
    </div>
  );
}
