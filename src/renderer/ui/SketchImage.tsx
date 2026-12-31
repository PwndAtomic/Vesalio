import {useRef,useState} from 'react';
export default function SketchImage({image,nl,index}:{image:string;nl:boolean;index:number}){
 const ref=useRef<HTMLCanvasElement>(null);
 const [draw,setDraw]=useState(false);
 const pointer=useRef<number|null>(null);
 return <>
  <div className="vs-room-photo" style={{position:'relative',width:'min(100%,384px)',marginInline:'auto'}}>
    <img src={image} alt={nl?'Benoem de gekleurde structuur':'Name the coloured structure'} style={{width:'100%'}}/>
    <canvas ref={ref} width={768} height={768} aria-label={nl?'Tekenlaag':'Sketch overlay'} style={{position:'absolute',inset:0,width:'100%',height:'100%',touchAction:draw?'none':'auto',pointerEvents:draw?'auto':'none'}}
     onPointerDown={e=>{if(pointer.current!==null)return;const c=e.currentTarget,g=c.getContext('2d');if(!g)return;pointer.current=e.pointerId;c.setPointerCapture(e.pointerId);const r=c.getBoundingClientRect();g.strokeStyle='#ffbd47';g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo((e.clientX-r.left)*768/r.width,(e.clientY-r.top)*768/r.height);}}
     onPointerMove={e=>{if(pointer.current!==e.pointerId)return;const c=e.currentTarget,g=c.getContext('2d');if(!g)return;const r=c.getBoundingClientRect();g.lineWidth=e.pointerType==='pen'?2+9*e.pressure:5;g.lineTo((e.clientX-r.left)*768/r.width,(e.clientY-r.top)*768/r.height);g.stroke();}}
     onLostPointerCapture={()=>{pointer.current=null;}}/>
    <b style={{pointerEvents:'none'}}>{index}</b>
  </div>
  <div className="vs-room-row"><button aria-pressed={draw} onClick={()=>setDraw(!draw)}>{nl?'Tekenen':'Draw'}</button><button onClick={()=>ref.current?.getContext('2d')?.clearRect(0,0,768,768)}>{nl?'Wis tekening':'Clear drawing'}</button></div>
 </>;
}
