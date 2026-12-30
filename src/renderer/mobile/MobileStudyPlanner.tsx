import { useState } from 'react';
import type { Lang } from '../i18n';
const KEY='osteo.m2.examDate';
function readDate():string{try{return localStorage.getItem(KEY)??'';}catch{return '';}}
function today():string{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
export function MobileStudyPlanner({lang,onPractice,onQuiz,onProgress}:{lang:Lang;onPractice:()=>void;onQuiz:()=>void;onProgress:()=>void}){
 const nl=lang==='nl',T=(a:string,b:string)=>nl?a:b;
 const [date,setDate]=useState(readDate);
 const days=date?Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000):null;
 return <section className="m2-planner">
 <h3>{T('Studieplanning','Study planner')}</h3>
 <label className="m2-field">{T('Examendatum','Exam date')}<input type="date" value={date} onChange={e=>{setDate(e.target.value);try{localStorage.setItem(KEY,e.target.value);}catch{/* storage unavailable */}}}/></label>
 {days!==null&&Number.isFinite(days)&&<p className="m2-countdown" role="status">{days>=0?<><strong>{days}</strong> {T('dagen tot je examen','days until your exam')}</>:T('Je examendatum is voorbij.','Your exam date has passed.')}</p>}
 <div className="m2-grid"><button onClick={onPractice}>{T('Herhaal kaarten','Review cards')}</button><button onClick={onQuiz}>{T('Oefen toets','Practise quiz')}</button><button className="m2-wide" onClick={onProgress}>{T('Voortgang, zwakke punten en dagdoel','Progress, weak spots and daily goal')}</button></div>
 </section>;
}
