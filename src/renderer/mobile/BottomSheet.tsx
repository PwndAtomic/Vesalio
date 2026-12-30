import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buzz } from './haptics';
const snaps=[.32,.56,.84];
const viewport=()=>window.visualViewport?.height??window.innerHeight;
const px=(i:number)=>Math.round(viewport()*snaps[Math.max(0,Math.min(2,i))]);
interface Props{title:string;full?:boolean;snap:number;onSnap:(i:number)=>void;onClose:()=>void;onHeight?:(h:number)=>void;children:ReactNode;language?:'nl'|'en'}
export function BottomSheet({title,snap,onSnap,onClose,onHeight,children,language='nl',full=false}:Props){
 const [height,setHeight]=useState(()=>px(snap)),[drag,setDrag]=useState(false);
 const start=useRef<{y:number;height:number}|null>(null),root=useRef<HTMLElement>(null),cb=useRef(onHeight);cb.current=onHeight;
 useEffect(()=>{const update=()=>{if(!start.current)setHeight(px(snap));};update();window.visualViewport?.addEventListener('resize',update);window.addEventListener('resize',update);return()=>{window.visualViewport?.removeEventListener('resize',update);window.removeEventListener('resize',update);};},[snap]);
 useEffect(()=>{const el=root.current;if(!el)return;const ro=new ResizeObserver(()=>cb.current?.(el.getBoundingClientRect().height));ro.observe(el);return()=>ro.disconnect();},[]);
 const end=(dy:number)=>{const a=start.current;start.current=null;setDrag(false);if(!a)return;if(dy>95&&snap===0&&!full){onClose();return;}const target=a.height-dy;let best=snap;if(Math.abs(dy)>18)snaps.forEach((_,i)=>{if(Math.abs(px(i)-target)<Math.abs(px(best)-target))best=i;});setHeight(px(best));onSnap(best);buzz('snap');};
 const nl=language==='nl';
 return <section ref={root} className={'m2-sheet'+(full?' m2-sheet-full':'')} style={{height,transition:drag?'none':undefined}} aria-label={title}>
 <header className="m2-sheet-head">
  <button className="m2-size" aria-label={nl?'Wijzig paneelhoogte':'Change panel height'} onClick={()=>onSnap((snap+1)%3)}>{snap===2?'−':'+'}</button>
  <div className="m2-handle" role="button" tabIndex={0} aria-label={nl?'Sleep of gebruik pijltjestoetsen om paneelhoogte te wijzigen':'Drag or use arrow keys to resize panel'} onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();onSnap(Math.max(0,Math.min(2,snap+(e.key==='ArrowUp'?1:-1))));}}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);start.current={y:e.clientY,height};setDrag(true);}} onPointerMove={e=>{if(start.current)setHeight(Math.max(100,Math.min(px(2),start.current.height+start.current.y-e.clientY)));}} onPointerUp={e=>end(e.clientY-(start.current?.y??e.clientY))} onPointerCancel={()=>{start.current=null;setDrag(false);setHeight(px(snap));}}><span className="m2-grab"/><h2>{title}</h2></div>
  <button className="m2-x" onClick={onClose} aria-label={nl?'Sluiten':'Close'}>×</button>
 </header><div className="m2-sheet-body">{children}</div></section>;
}
