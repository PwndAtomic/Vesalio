// The redesigned interface is the default on touch layouts. ?m2=0 is an
// explicit recovery option; existing anatomy progress is not moved or erased.
const KEY='osteo.m2';
export function mobileOn(): boolean {
  try {
    const q=new URLSearchParams(location.search).get('m2');
    if(q==='0'||q==='1')localStorage.setItem(KEY,q);
    return q==='0'?false:q==='1'?true:localStorage.getItem(KEY)!=='0';
  }catch{return true;}
}
export function setMobile(on:boolean):void {
  try{localStorage.setItem(KEY,on?'1':'0');}catch{/* storage unavailable */}
  const url=new URL(location.href);url.searchParams.delete('m2');location.replace(url.href);
}
