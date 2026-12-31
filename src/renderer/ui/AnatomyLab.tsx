import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ARButton } from 'three/examples/jsm/webxr/ARButton.js';
import type { Bootstrap, LayerId } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { activeModelSet } from '../extras/modelSet';
import './anatomyLab.css';
import { VisualStudy } from './VisualStudy';
import type { VisualCategory } from './anatomyVisualData';

const PracticeRoom=lazy(()=>import('./PracticeRoom'));
type Lab = 'stations'|'workspace'|'roots' | 'motion' | 'reference' | 'pathology' | 'export' | 'peel' | VisualCategory;
type Joint = 'elbow'|'knee'|'shoulder'|'hip'|'ankle'|'forearm'|'wrist';
const jointNames:Record<Joint,Bi>={elbow:['Elleboog','Elbow'],knee:['Knie','Knee'],shoulder:['Schouder','Shoulder'],hip:['Heup','Hip'],ankle:['Enkel','Ankle'],forearm:['Onderarmrotatie','Forearm rotation'],wrist:['Pols','Wrist']};
const jointMuscles:Record<Joint,string[]> = {
  elbow:['musculus biceps brachii','musculus brachialis','musculus triceps brachii'],
  knee:['musculus rectus femoris','musculus vastus medialis','musculus biceps femoris'],
  shoulder:['musculus deltoideus','musculus supraspinatus'],
  hip:['musculus iliacus','musculus psoas major','musculus gluteus maximus'],
  ankle:['musculus gastrocnemius','musculus soleus','musculus tibialis anterior'],
  forearm:['musculus pronator teres','musculus pronator quadratus','musculus supinator'],
  wrist:['musculus flexor carpi radialis','musculus flexor carpi ulnaris','musculus extensor carpi radialis longus'],
};
const jointLimit:Record<Joint,number>={elbow:110,knee:110,shoulder:85,hip:90,ankle:30,forearm:70,wrist:45};
const aliases:Record<string,string[]>={femur:['femur','os femoris'],talus:['talus','os tali']};
const PEEL_ORDER:LayerId[]=['bodyregions','skin','muscles','vessels','nerves','organs','ligaments','joints','skeleton'];
type Bi = [string, string];
type Root = { root: string; point: Bi; action?: Bi; bone?: string };
const ROOTS: Root[] = [
  {root:'C2',point:['Achter het oor','Behind the ear']},
  {root:'C3',point:['Boven het sleutelbeen','Above the clavicle'],bone:'clavicula'},
  {root:'C4',point:['AC-gewricht','AC joint'],bone:'clavicula'},
  {root:'C5',point:['Buitenzijde elleboogplooi','Outer elbow crease'],action:['Elleboog buigen','Elbow flexion'],bone:'humerus'},
  {root:'C6',point:['Rugzijde duim','Back of thumb'],action:['Pols strekken','Wrist extension'],bone:'radius'},
  {root:'C7',point:['Rugzijde middelvinger','Back of middle finger'],action:['Elleboog strekken','Elbow extension'],bone:'ulna'},
  {root:'C8',point:['Rugzijde pink','Back of little finger'],action:['Vingers buigen','Finger flexion']},
  {root:'T1',point:['Binnenzijde elleboogplooi','Inner elbow crease'],action:['Pink spreiden','Little-finger abduction'],bone:'humerus'},
  {root:'T2',point:['Top van de oksel','Upper axilla']},
  {root:'T4',point:['Vierde intercostale ruimte','Fourth intercostal space']},
  {root:'T6',point:['Hoogte processus xiphoideus','Level of xiphoid']},
  {root:'T10',point:['Hoogte navel','Level of umbilicus']},
  {root:'T12',point:['Midden liesband','Midpoint of inguinal ligament']},
  {root:'L2',point:['Voor-binnenzijde bovenbeen','Anteromedial thigh'],action:['Heup buigen','Hip flexion'],bone:'femur'},
  {root:'L3',point:['Mediale femurcondyl','Medial femoral condyle'],action:['Knie strekken','Knee extension'],bone:'femur'},
  {root:'L4',point:['Mediale enkelknobbel','Medial ankle'],action:['Voet optrekken','Ankle dorsiflexion'],bone:'tibia'},
  {root:'L5',point:['Voetrug bij derde teengewricht','Dorsal third toe joint'],action:['Grote teen strekken','Great-toe extension']},
  {root:'S1',point:['Buitenzijde hiel','Outer heel'],action:['Voet naar beneden buigen','Ankle plantarflexion'],bone:'calcaneus'},
  {root:'S2',point:['Midden knieholte','Middle of knee hollow']},
  {root:'S3',point:['Zitbeenregio','Ischial region']},
  {root:'S4–5',point:['Perianale huid','Perianal skin']},
];
const HRA = 'https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.10/assets/3d-vh-f-united.glb';
const HRA_SOURCE = 'https://humanatlas.io/3d-reference-library';
const ASIA = 'https://asia-spinalinjury.org/wp-content/uploads/2016/02/Key_Sensory_Points.pdf';
const FRACTURE = 'https://3d.nih.gov/entries/344';
const clean = (s: string) => s.toLowerCase().replace(/\b(dexter|dextra|dextrum|sinister|sinistra|sinistrum|dext|sin|left|right)\b/g, '').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
const loader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function dispose(obj: THREE.Object3D) {
  const geo = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  obj.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.geometry) geo.add(o.geometry);
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
      mats.add(mat);
      for (const val of Object.values(mat)) if (val instanceof THREE.Texture) textures.add(val);
    }
  });
  geo.forEach(g=>g.dispose()); mats.forEach(m=>m.dispose()); textures.forEach(t=>t.dispose());
}
interface PreviewData { obj: THREE.Object3D; hinge?: THREE.Group; direction?: number; axis?: 'x'|'y'|'z'; limit?: number; context?: string; }
function Preview({data,angle,playing,onError,nl}: {data:PreviewData;angle:number;playing:boolean;onError:(s:string)=>void;nl:boolean}) {
  const host=useRef<HTMLDivElement>(null); const inputs=useRef({angle,playing}); inputs.current={angle,playing};
  const err=useRef(onError); err.current=onError;
  useEffect(()=>{
    const el=host.current; if(!el)return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}catch{err.current(nl?'3D-voorbeeld niet beschikbaar op dit toestel.':'3D preview unavailable on this device.');return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,matchMedia('(pointer:coarse)').matches?1.25:1.5)); renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.domElement.style.touchAction='none'; renderer.domElement.setAttribute('aria-label',nl?'Interactief 3D-voorbeeld':'Interactive 3D preview'); el.appendChild(renderer.domElement);
    const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(36,1,.001,100);
    const holder=new THREE.Group(), fitted=new THREE.Group(); scene.add(holder); holder.add(fitted); fitted.add(data.obj);
    const box=new THREE.Box3().setFromObject(data.obj); const sphere=box.getBoundingSphere(new THREE.Sphere());
    const radius=Math.max(sphere.radius,.001); fitted.scale.setScalar(1/radius); fitted.position.copy(sphere.center).multiplyScalar(-1/radius);
    camera.position.set(1.35,.8,4.0); const controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.minDistance=.5; controls.maxDistance=12; controls.update();
    scene.add(new THREE.HemisphereLight(0xffffff,0x697586,2.1)); const light=new THREE.DirectionalLight(0xffffff,2.2); light.position.set(3,5,4); scene.add(light);
    let initial=true;const resize=()=>{const w=Math.max(1,el.clientWidth),h=Math.max(1,el.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(initial&&w>1&&h>1){const half=THREE.MathUtils.degToRad(camera.fov/2);const dist=1.12/Math.sin(Math.min(half,Math.atan(Math.tan(half)*camera.aspect)));camera.position.setLength(Math.min(12,dist));controls.update();initial=false;}};
    const ro=new ResizeObserver(resize); ro.observe(el); resize();
    let alive=true, ar:HTMLElement|null=null; renderer.xr.enabled=true; renderer.xr.setReferenceSpaceType('local');
    const start=()=>{holder.scale.setScalar(.32);holder.position.set(0,0,-1.2);controls.enabled=false;};
    const end=()=>{holder.scale.setScalar(1);holder.position.set(0,0,0);controls.enabled=true;};
    renderer.xr.addEventListener('sessionstart',start); renderer.xr.addEventListener('sessionend',end);
    // ARButton handles browser session negotiation; unsupported devices retain the normal preview.
    if('xr' in navigator) {
      const xr=(navigator as unknown as {xr?:{isSessionSupported:(mode:string)=>Promise<boolean>}}).xr;
      void xr?.isSessionSupported('immersive-ar').then(supported=>{if(alive&&supported){ar=ARButton.createButton(renderer,{optionalFeatures:['dom-overlay'],domOverlay:{root:el}});el.appendChild(ar);}}).catch(()=>{});
    }
    let visible=true;const io=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;});io.observe(el);
    let phase=0, last=performance.now();
    renderer.setAnimationLoop((time)=>{
      const step=Math.min(.05,Math.max(0,(time-last)/1000));last=time;
      if((document.hidden||!visible)&&!renderer.xr.isPresenting)return;
      if(data.hinge){const v=inputs.current; if(v.playing)phase+=step*1.6;else phase=0; const half=(data.limit??110)/2;const degrees=v.playing?half-half*Math.cos(phase):v.angle; data.hinge.rotation[data.axis??'x']=THREE.MathUtils.degToRad(degrees)*(data.direction??1);}
      controls.update();renderer.render(scene,camera);
    });
    return()=>{alive=false;renderer.setAnimationLoop(null);const s=renderer.xr.getSession();if(s)void s.end().catch(()=>{});ro.disconnect();io.disconnect();controls.dispose();renderer.xr.removeEventListener('sessionstart',start);renderer.xr.removeEventListener('sessionend',end);fitted.remove(data.obj);renderer.dispose();renderer.domElement.remove();ar?.remove();};
  },[data,nl]);
  return <div ref={host} className="lab-preview"/>;
}

/** Visibility controls reflect the actual imported hierarchy, rather than inventing anatomical layers. */
function ReferenceLayers({obj,nl}:{obj:THREE.Object3D;nl:boolean}) {
  const groups=useMemo(()=>{
    let root=obj;while(root.children.length===1&&!(root.children[0] instanceof THREE.Mesh))root=root.children[0]!;
    return root.children.filter(c=>c.children.length||c instanceof THREE.Mesh).slice(0,120);
  },[obj]);
  const [hidden,setHidden]=useState<Set<string>>(new Set());
  useEffect(()=>{setHidden(new Set());},[obj]);
  const toggle=(g:THREE.Object3D)=>{g.visible=!g.visible;setHidden(prev=>{const next=new Set(prev);if(g.visible)next.delete(g.uuid);else next.add(g.uuid);return next;});};
  if(groups.length<2)return null;
  return <details className="lab-card"><summary>{nl?'Modelgroepen & zichtbaarheid':'Model groups & visibility'} ({groups.length})</summary><button onClick={()=>{groups.forEach(g=>{g.visible=true;});setHidden(new Set());}}>{nl?'Toon alle groepen':'Show all groups'}</button><div className="lab-model-groups">{groups.map((g,i)=><button key={g.uuid} aria-pressed={!hidden.has(g.uuid)} onClick={()=>toggle(g)}>{hidden.has(g.uuid)?'○':'✓'} {g.name||((nl?'Groep ':'Group ')+(i+1))}</button>)}</div></details>;
}

export function AnatomyLab(p:{lang:Lang;boot:Bootstrap;engine:ViewerEngine;onClose:()=>void;onShow3D:(id:string)=>void;switcher?:ReactNode}) {
  const nl=p.lang==='nl', T=(a:string,b:string)=>nl?a:b, L=(s:Bi)=>s[nl?0:1];
  const [lab,setLab]=useState<Lab>(()=>{try{const saved=localStorage.getItem('osteo.lab.active');return (['stations','workspace','roots','motion','reference','pathology','export','radiology','sections','dissection','neuro','peel'] as string[]).includes(saved??'')?saved as Lab:'roots';}catch{return 'roots';}}),[root,setRoot]=useState('C5'),[quiz,setQuiz]=useState(false),[revealed,setRevealed]=useState(false);
  const [side,setSide]=useState<'dexter'|'sinister'>('dexter'),[joint,setJoint]=useState<Joint>('elbow');
  const [angle,setAngle]=useState(0),[playing,setPlaying]=useState(false),[data,setData]=useState<PreviewData|null>(null);
  const [peelRegion,setPeelRegion]=useState(''),[peelLayers,setPeelLayers]=useState<LayerId[]>(['skeleton','muscles']),[peelStep,setPeelStep]=useState(0);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[region,setRegion]=useState(''),[layer,setLayer]=useState<LayerId>('skeleton');
  const request=useRef(0); const current=useRef<PreviewData|null>(null);
  const z=activeModelSet()==='z-anatomy';
  const all=useMemo(()=>p.boot.layers.flatMap(l=>l.structures),[p.boot]);
  const bones=useMemo(()=>all.filter(s=>s.layer==='skeleton'&&!s.members?.length),[all]);
  const findBone=(name:string,sideValue=side)=>{const names=aliases[name]??[name];return bones.find(s=>s.side===sideValue&&names.includes(clean(s.latin)))??bones.find(s=>s.side===sideValue&&names.includes(clean(s.meshName)));};
  const replace=(d:PreviewData|null)=>{const prior=current.current;current.current=d;setData(d);if(prior&&prior!==d)dispose(prior.obj);};
  useEffect(()=>()=>{request.current++;if(current.current)dispose(current.current.obj);},[]);
  const change=(next:Lab)=>{request.current++;replace(null);setBusy(false);setMessage('');setPlaying(false);setLab(next);try{localStorage.setItem('osteo.lab.active',next);}catch{/* storage unavailable */}};
  const action=async(task:(ticket:number)=>Promise<void>)=>{const ticket=++request.current;setBusy(true);setMessage('');try{await task(ticket);}catch(e){if(ticket===request.current)setMessage(T('Niet beschikbaar: ','Unavailable: ')+(e instanceof Error?e.message:String(e)));}finally{if(ticket===request.current)setBusy(false);}};
  const showData=(ticket:number,d:PreviewData)=>{if(ticket!==request.current)dispose(d.obj);else replace(d);};
  const selected=ROOTS.find(r=>r.root===root)??ROOTS[0]!;
  const rootBone=selected.bone?findBone(selected.bone):undefined;
  const movementMuscles=all.filter(m=>m.layer==='muscles'&&m.side===side&&jointMuscles[joint].some(n=>clean(m.latin)===n));
  const motion=()=>void action(async ticket=>{
    if(!z)throw new Error(T('Kies Z-Anatomy in Instellingen.','Choose Z-Anatomy in Settings.'));
    const config:Record<Joint,{fixed:string[];moving:string[];axis:'x'|'y'|'z';dir:number}> = {
      elbow:{fixed:['humerus'],moving:['radius','ulna'],axis:'x',dir:-1},
      knee:{fixed:['femur'],moving:['tibia','fibula'],axis:'x',dir:1},
      shoulder:{fixed:['scapula'],moving:['humerus'],axis:'z',dir:side==='dexter'?-1:1},
      hip:{fixed:['os coxae'],moving:['femur'],axis:'x',dir:-1},
      ankle:{fixed:['tibia','fibula'],moving:['talus','calcaneus'],axis:'x',dir:1},
      forearm:{fixed:['ulna'],moving:['radius'],axis:'y',dir:side==='dexter'?-1:1},
      wrist:{fixed:['radius','ulna'],moving:['os scaphoideum','os lunatum','os triquetrum'],axis:'x',dir:-1},
    };
    const cfg=config[joint], fixedIds=cfg.fixed.map(n=>findBone(n)?.id), movingIds=cfg.moving.map(n=>findBone(n)?.id);
    if([...fixedIds,...movingIds].some(id=>!id))throw new Error(T('Niet alle botten zijn beschikbaar.','Some bones are unavailable.'));
    await p.engine.ensureLayer('skeleton');if(ticket!==request.current)return;
    const fixed=p.engine.cloneStudyMeshes(fixedIds as string[]), moving=p.engine.cloneStudyMeshes(movingIds as string[]);
    if(fixed.children.length<fixedIds.length||moving.children.length<movingIds.length){dispose(fixed);dispose(moving);throw new Error(T('De botmodellen zijn niet geladen.','Bone meshes not loaded.'));}
    const a=new THREE.Box3().setFromObject(fixed),b=new THREE.Box3().setFromObject(moving);
    const pivot=a.getCenter(new THREE.Vector3()).add(b.getCenter(new THREE.Vector3())).multiplyScalar(.5);
    if(joint==='shoulder'||joint==='hip'){pivot.copy(b.getCenter(new THREE.Vector3()));pivot.y=b.max.y-(b.max.y-b.min.y)*.055;}
    else if(joint==='forearm'){pivot.copy(a.getCenter(new THREE.Vector3()));}
    else {pivot.y=(a.min.y+b.max.y)/2;}
    const hinge=new THREE.Group();hinge.position.copy(pivot);moving.position.copy(pivot).negate();hinge.add(moving);
    const obj=new THREE.Group();obj.add(fixed,hinge);setAngle(0);setPlaying(false);showData(ticket,{obj,hinge,direction:cfg.dir,axis:cfg.axis,limit:jointLimit[joint]});
  });
  const peelRegions=useMemo(()=>[...new Set(all.map(s=>s.bodyPart).filter((x):x is string=>!!x))].sort(),[all]);
  const peelChoice=peelRegions.includes(peelRegion)?peelRegion:peelRegions[0]??'';
  const peelCount=all.filter(s=>s.bodyPart===peelChoice&&peelLayers.includes(s.layer)&&!s.members?.length).length;
  const peel=()=>void action(async ticket=>{
    if(!z||!peelChoice||!peelLayers.length)return;
    if(peelCount>600)throw new Error(T('Kies minder lagen om het mobiele geheugen te sparen.','Choose fewer layers to conserve mobile memory.'));
    const obj=new THREE.Group();
    try {
      for(const lid of PEEL_ORDER.filter(l=>peelLayers.includes(l))){
        if(ticket!==request.current){dispose(obj);return;}
        const ids=all.filter(s=>s.bodyPart===peelChoice&&s.layer===lid&&!s.members?.length).map(s=>s.id);
        if(!ids.length)continue;
        await p.engine.ensureLayer(lid);if(ticket!==request.current){dispose(obj);return;}
        const group=p.engine.cloneStudyMeshes(ids);if(group.children.length){group.name=p.boot.layers.find(l=>l.id===lid)?.[nl?'dutch':'english']??lid;group.userData={layer:lid};obj.add(group);}
      }
      if(!obj.children.length)throw new Error(T('Geen meshes beschikbaar voor deze combinatie.','No meshes available for this combination.'));
      setPeelStep(0);showData(ticket,{obj});
    }catch(e){dispose(obj);throw e;}
  });
  const applyPeel=(step:number)=>{if(!data)return;const next=Math.max(0,Math.min(data.obj.children.length-1,step));data.obj.children.forEach((g,i)=>{g.visible=i>=next;});setPeelStep(next);};
  const reference=()=>void action(async ticket=>{const gltf=await loader().loadAsync(HRA);showData(ticket,{obj:gltf.scene});});
  const local=(file:File)=>void action(async ticket=>{
    if(file.size>150*1024*1024)throw new Error(T('Maximaal 150 MB.','Maximum 150 MB.'));
    const extension=file.name.toLowerCase().split('.').pop();
    const buf=await file.arrayBuffer();if(ticket!==request.current)return;
    if(extension==='stl'){
      const geo=new STLLoader().parse(buf);geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xd9cbb6,roughness:.8,side:THREE.DoubleSide}));mesh.name=file.name;showData(ticket,{obj:mesh});return;
    }
    if(extension==='obj'){
      const obj=new OBJLoader().parse(new TextDecoder().decode(buf));showData(ticket,{obj});return;
    }
    if(buf.byteLength<12||new DataView(buf).getUint32(0,true)!==0x46546c67)throw new Error(T('Selecteer een geldig GLB-, STL- of OBJ-bestand.','Select a valid GLB, STL or OBJ file.'));
    const gltf=await loader().parseAsync(buf,'');showData(ticket,{obj:gltf.scene});
  });
  const regions=useMemo(()=>[...new Set(all.filter(s=>s.layer===layer&&!s.members?.length).map(s=>s.bodyPart||s.region).filter(Boolean))].sort(),[all,layer]);
  const chosen=region&&regions.includes(region)?region:regions[0]??'';
  const regionLabel=(key:string)=>{const r=p.boot.regions.find(x=>x.id===key);return r?(nl?r.dutch:r.english):key.replace(/-/g,' ');};
  const subset=useMemo(()=>all.filter(s=>s.layer===layer&&(s.bodyPart||s.region)===chosen&&!s.members?.length&&!/auris interna|cochlea|ren(?:es)?\b|kidney|inner ear/i.test(s.latin)),[all,layer,chosen]);
  const pack=()=>void action(async ticket=>{
    if(!z||!subset.length)throw new Error(T('Geen Z-Anatomy-structuren beschikbaar.','No Z-Anatomy structures available.'));
    if(subset.length>350)throw new Error(T('Selecteer een kleinere laag of regio.','Select a smaller layer or region.'));
    await p.engine.ensureLayer(layer);if(ticket!==request.current)return;
    const obj=p.engine.cloneStudyMeshes(subset.map(s=>s.id));if(!obj.children.length){dispose(obj);throw new Error(T('Geen geladen meshes.','No loaded meshes.'));}
    obj.name='Vesalio region '+chosen;obj.userData={source:'Z-Anatomy – Lluis Vinent Juanico and contributors; based on BodyParts3D / DBCLS',sourceUrl:'https://www.z-anatomy.com/',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',changes:'Selected regional meshes, world transforms baked, simplified display materials; Vesalio export',region:chosen,layer};
    try{const buffer=await new GLTFExporter().parseAsync(obj,{binary:true,onlyVisible:false});if(ticket!==request.current)return;if(!(buffer instanceof ArrayBuffer))throw new Error('GLB export failed');const url=URL.createObjectURL(new Blob([buffer],{type:'model/gltf-binary'}));const link=document.createElement('a');link.href=url;link.download='vesalio-'+chosen.replace(/[^a-z0-9-]/gi,'-')+'-'+layer+'.glb';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),60_000);setMessage(T('GLB gemaakt: ','GLB created: ')+obj.children.length+' / '+subset.length+' '+T('structuren','structures'));}finally{dispose(obj);}
  });
  const normal=()=>void action(async ticket=>{const s=findBone('femur');if(!s)throw new Error(T('Femur niet gevonden.','Femur not found.'));await p.engine.ensureLayer('skeleton');if(ticket!==request.current)return;const obj=p.engine.cloneStudyMeshes([s.id]);if(!obj.children.length){dispose(obj);throw new Error(T('Model niet geladen.','Model not loaded.'));}showData(ticket,{obj});});
  const names:Record<Lab,Bi>={stations:['Beeldstations','Image stations'],workspace:['Werkruimtes','Workspaces'],roots:['Zenuwwortels','Spinal roots'],motion:['Beweging','Motion'],reference:['Referentie','Reference'],pathology:['Pathologie','Pathology'],export:['Regiobestanden','Region files'],radiology:['Radiologie','Radiology'],sections:['Doorsneden','Sections'],dissection:['Dissectiefoto’s','Dissection photos'],neuro:['Neuroanatomie','Neuroanatomy'],peel:['3D-dissectie','3D dissection']};
  const fileInput=<label className="lab-file">{T('Open lokaal GLB-, STL- of OBJ-bestand','Open local GLB, STL or OBJ file')}<input type="file" accept=".glb,.stl,.obj,model/gltf-binary" disabled={busy} onChange={e=>{const f=e.currentTarget.files?.[0];if(f)local(f);e.currentTarget.value='';}}/></label>;
  return <div className="atlas lab-atlas"><div className="atlas-top"><h1>{T('Anatomielab','Anatomy lab')}</h1><button className="atlas-x" aria-label={T('Sluiten','Close')} onClick={p.onClose}>×</button></div>{p.switcher}
    <nav className="lab-tabs" aria-label={T('Labs','Labs')}>{(Object.keys(names) as Lab[]).map(k=><button key={k} aria-pressed={lab===k} onClick={()=>change(k)}>{L(names[k])}</button>)}</nav>
    <div className="lab-body" key={lab}>
    {(lab==='stations'||lab==='workspace')&&<Suspense fallback={<p role="status">…</p>}><PracticeRoom key={lab} workspace={lab==='workspace'} {...p}/></Suspense>}
    {(['radiology','sections','dissection','neuro'] as Lab[]).includes(lab)&&<VisualStudy key={lab} category={lab as VisualCategory} lang={p.lang} boot={p.boot} onShow3D={p.onShow3D}/>}
    {lab==='peel'&&<><h2>{T('Ontleed per regio en weefsellaag','Dissect by region and tissue layer')}</h2><p>{T('Bouw een onafhankelijk Z-Anatomy-model uit gekozen lagen. Verberg systemen één voor één. Dit is een leerprogressie per weefseltype, geen exacte oppervlakkigheidsvolgorde.','Build an independent Z-Anatomy model from selected layers. Peel systems one at a time. This is a tissue-system learning sequence, not exact anatomical depth.')}</p><label className="visual-field">{T('Lichaamsdeel','Body part')}<select value={peelChoice} disabled={busy} onChange={e=>{setPeelRegion(e.target.value);replace(null);}}>{peelRegions.map(r=><option key={r} value={r}>{regionLabel(r)}</option>)}</select></label><div className="lab-root-list">{PEEL_ORDER.filter(l=>p.boot.layers.some(x=>x.id===l&&x.structures.some(s=>s.bodyPart===peelChoice))).map(l=><button key={l} disabled={busy} aria-pressed={peelLayers.includes(l)} onClick={()=>{replace(null);setPeelLayers(prev=>prev.includes(l)?prev.filter(v=>v!==l):[...prev,l]);}}>{p.boot.layers.find(x=>x.id===l)?.[nl?'dutch':'english']??l}</button>)}</div><p>{peelCount} {T('structuren; maximaal 600 per voorbeeld','structures; maximum 600 per preview')}</p><button disabled={busy||!z||peelCount===0||peelCount>600} onClick={peel}>{T('Maak dissectiemodel','Build dissection model')}</button>{data&&<div className="lab-card"><h3>{T('Zichtbare laag','Visible layer')}: {data.obj.children[peelStep]?.name}</h3><div className="visual-controls"><button disabled={peelStep<=0} onClick={()=>applyPeel(peelStep-1)}>{T('Laag terug','Restore layer')}</button><button disabled={peelStep>=data.obj.children.length-1} onClick={()=>applyPeel(peelStep+1)}>{T('Volgende laag','Peel layer')}</button><button onClick={()=>applyPeel(0)}>{T('Alles terug','Restore all')}</button></div><p>{peelStep+1} / {data.obj.children.length}</p></div>}</>}
    {lab==='roots'&&<><h2>{T('Dermatomen & myotomen','Dermatomes & myotomes')}</h2><p>{T('Leer herkenningspunten en belangrijke testbewegingen per wortel; geen volledige huidgrenzen. Overlap en individuele verschillen zijn normaal.','Learn sensory landmarks and key movements by root; these are not full skin territories. Overlap and individual variation are normal.')}</p><div className="lab-root-list">{ROOTS.map(r=><button key={r.root} aria-pressed={root===r.root} onClick={()=>{setRoot(r.root);setRevealed(false);}}>{r.root}</button>)}</div><div className="lab-card"><h3>{selected.root}</h3><button aria-pressed={quiz} onClick={()=>{setQuiz(!quiz);setRevealed(false);}}>{quiz?T('Stop overhoren','Stop recall'):T('Overhoor mij','Recall practice')}</button>{(!quiz||revealed)?<><dl><dt>{T('Sensibel herkenningspunt','Sensory landmark')}</dt><dd>{L(selected.point)}</dd>{selected.action&&<><dt>{T('Kenmerkende beweging','Key movement')}</dt><dd>{L(selected.action)}</dd></>}</dl>{rootBone&&<button onClick={()=>p.onShow3D(rootBone.id)}>{T('Bekijk anatomische context','View anatomical context')}: {rootBone.latin}</button>}</>:<button onClick={()=>setRevealed(true)}>{T('Toon antwoord','Reveal answer')}</button>}{quiz&&<button onClick={()=>{setRoot(ROOTS[(ROOTS.indexOf(selected)+1)%ROOTS.length].root);setRevealed(false);}}>{T('Volgende wortel','Next root')}</button>}</div><p className="lab-source"><a href={ASIA} target="_blank" rel="noreferrer">ASIA / ISNCSCI – {T('sensibele punten','sensory points')}</a> · <a href="https://asia-spinalinjury.org/international-standards-neurological-classification-sci-isncsci-worksheet/" target="_blank" rel="noreferrer">{T('Motorische niveaus','Motor levels')}</a> · {T('Educatief, geen neurologisch onderzoek.','Educational, not a neurological examination.')}</p></>}
    {lab==='motion'&&<><h2>{T('Gewrichtsbeweging','Joint motion')}</h2><p>{T('Bekijk de beweging van echte Z-Anatomy-botten als vereenvoudigd scharnier. Geen patiëntspecifieke kinematica of zachte weefsels.','Explore real Z-Anatomy bones as a simplified hinge. Not patient-specific kinematics or soft-tissue simulation.')}</p><div className="lab-fields"><label>{T('Gewricht','Joint')}<select value={joint} disabled={busy} onChange={e=>{setJoint(e.target.value as Joint);replace(null);}}>{(Object.keys(jointNames) as Joint[]).map(j=><option key={j} value={j}>{L(jointNames[j])}</option>)}</select></label><label>{T('Zijde','Side')}<select value={side} disabled={busy} onChange={e=>{setSide(e.target.value as 'dexter'|'sinister');replace(null);}}><option value="dexter">{T('Rechts','Right')}</option><option value="sinister">{T('Links','Left')}</option></select></label></div><button disabled={busy||!z} onClick={motion}>{T('Laad beweging','Load motion')}</button>{data?.hinge&&<div className="lab-card"><label>{T('Hoek','Angle')} <output>{angle}°</output><input type="range" min="0" max={jointLimit[joint]} step="1" value={angle} onChange={e=>{setPlaying(false);setAngle(Number(e.target.value));}}/></label><button aria-pressed={playing} onClick={()=>setPlaying(!playing)}>{playing?T('Pauze','Pause'):T('Afspelen','Play')}</button></div>}{movementMuscles.length>0&&<div className="lab-card"><h3>{T('Spieren rond deze beweging','Muscles involved in this movement')}</h3><p>{T('Open de echte spier in Z-Anatomy voor de aanwezige aanhechtingen en functies. De spier wordt niet vervormd in de schematische animatie.','Open the actual muscle in Z-Anatomy to study available attachments and functions. Muscle deformation is not simulated in this schematic animation.')}</p>{movementMuscles.map(m=><button key={m.id} onClick={()=>p.onShow3D(m.id)}>{m.latin}</button>)}</div>}</>}
    {lab==='reference'&&<><h2>{T('Vrouwelijke referentieanatomie','Female reference anatomy')}</h2><p>{T('Aanvullende referentie van het Human Reference Atlas-project. Bevat geselecteerde organen en lichaamsoppervlak, geen volledig skelet of spieratlas. Download alleen op verzoek.','Additional Human Reference Atlas model. Selected organs and body surface, not a complete skeleton or muscle atlas. Loaded only on request.')}</p><button disabled={busy} onClick={reference}>{T('Laad referentiemodel','Load reference model')}</button><div className="lab-links"><a href={HRA} target="_blank" rel="noreferrer">{T('Origineel GLB','Original GLB')}</a><a href={HRA_SOURCE} target="_blank" rel="noreferrer">{T('Bronbibliotheek','Source library')}</a></div><p className="lab-source">Kristen Browne & Heidi Schlehlein / HuBMAP, v1.10 (2026), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. DOI 10.48539/HBM637.DWBM.744.</p><details className="lab-card"><summary>{T('Meer gedetailleerde 3D-bronnen','More detailed 3D sources')}</summary><a href="https://3d.nih.gov/entries/3DPX-020959" target="_blank" rel="noreferrer">HRA · Brain, Female v1.3 · CC BY 4.0</a><a href="https://3d.nih.gov/collections/40" target="_blank" rel="noreferrer">{T('HRA organenbibliotheek','HRA organ library')}</a><a href="https://zenodo.org/records/1473724" target="_blank" rel="noreferrer">OpenEar · {T('acht slaapbeenmodellen','eight temporal bone models')} · CC BY 4.0</a><p>{T('Download een GLB, STL of OBJ van de bron en open het hieronder. De datasets blijven bij de oorspronkelijke aanbieder; controleer de licentie van elk bestand.','Download a GLB, STL or OBJ from its source and open it below. Datasets remain with their publishers; check each file’s license.')}</p></details>{fileInput}<p>{T('Op toestellen met WebXR verschijnt een AR-knop bij het model.','On devices with WebXR an AR button appears in the preview.')}</p></>}
    {lab==='pathology'&&<><h2>{T('Normaal versus afwijkend','Normal vs pathological')}</h2><div className="lab-card"><h3>{T('Femurkopfractuur','Femoral head fracture')}</h3><p>{T('Vergelijk de normale femurkop en het heupgewricht met een extern 3D-fractuurvoorbeeld. Let op de gewrichtsoppervlakken.','Compare the normal femoral head and hip articulation with an external 3D fracture example. Identify the joint surfaces.')}</p><button disabled={busy} onClick={normal}>{T('Bekijk normaal femur','View normal femur')}</button><a href={FRACTURE} target="_blank" rel="noreferrer">{T('Open 3D-fractuur op NIH 3D','Open fracture model on NIH 3D')}</a><p className="lab-source">NIH 3D · bgobbato · 3DPX-000344. {T('Extern model; niet inbegrepen bij Z-Anatomy.','External model; not bundled with Z-Anatomy.')}</p></div></>}
    {lab==='export'&&<><h2>{T('Download een regio','Download a region')}</h2><p>{T('Maak een zelfstandig GLB-bestand uit de meshes in één regio en laag. Open het later lokaal, ook offline. Het originele laagbestand kan eerst gedownload moeten worden.','Create a standalone GLB from meshes in one region and layer. Open it locally later, including offline. The original layer may need to download first.')}</p><div className="lab-fields"><label>{T('Laag','Layer')}<select value={layer} onChange={e=>setLayer(e.target.value as LayerId)} disabled={busy}>{p.boot.layers.filter(l=>['skeleton','joints','ligaments','muscles'].includes(l.id)&&l.structures.length).map(l=><option key={l.id} value={l.id}>{nl?l.dutch:l.english}</option>)}</select></label><label>{T('Regio','Region')}<select value={chosen} onChange={e=>setRegion(e.target.value)} disabled={busy}>{regions.map(r=><option key={r} value={r}>{regionLabel(r)}</option>)}</select></label></div><p>{subset.length} {T('beschikbare structuren (max. 350 per bestand)','available structures (max. 350 per file)')}</p><button disabled={!z||busy||!subset.length||subset.length>350} onClick={pack}>{T('Download regionaal GLB','Download regional GLB')}</button><p className="lab-source">Z-Anatomy / BodyParts3D · CC BY-SA 4.0 · {T('Bronvermelding in bestand.','Attribution embedded.')}</p>{fileInput}</>}
    {!z&&(lab==='motion'||lab==='export'||lab==='peel')&&<p role="status">{T('Wissel naar Z-Anatomy in Instellingen.','Switch to Z-Anatomy in Settings.')}</p>}
    {busy&&<p role="status">{T('Bezig met laden/verwerken…','Loading/processing…')}</p>}{message&&<p className="lab-status" role="status">{message}</p>}
    {data&&<div className="lab-result">{(lab==='reference'||lab==='export')&&<ReferenceLayers key={data.obj.uuid} obj={data.obj} nl={nl}/>}<Preview data={data} angle={angle} playing={playing} onError={setMessage} nl={nl}/><button onClick={()=>{replace(null);setPlaying(false);}}>{T('Sluit 3D-voorbeeld','Close 3D preview')}</button></div>}
    </div></div>;
}
